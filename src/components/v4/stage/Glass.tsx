"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  Color,
  DoubleSide,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { useV4, v4Signal } from "@/lib/v4/store";
import { glassFragment, glassVertex } from "./shaders";
import {
  blockExtent,
  blockForm,
  orbitExtent,
  orbitForm,
  restForm,
  scatterForm,
  spineExtent,
  spineForm,
  type RelayForm,
} from "./forms";
import {
  cameraZ,
  elementToWorld,
  stageState,
  stationFor,
  type Station,
} from "./stageState";

/** Where the sculpture goes for each section, and how it is framed there. */
const stations: Record<
  Exclude<Station, "scatter">,
  {
    anchor: string;
    fit: (w: number, h: number) => number;
    /** Shift from the anchor's centre, as a fraction of its width. */
    drop: number;
    /** World-unit half height of the form at scale 1, to keep it on screen (sticky). */
    sticky?: number;
    orient: Quaternion;
    /** `card` is the smoothed index of the current work card. */
    spin: (t: number, card: number) => number;
  }
> = {
  orbit: {
    anchor: '[data-stage="hero"]',
    // Ring radius ≈ 0.8 × portrait width, so it circles the head and shoulders.
    fit: (w) => (w * 0.84) / orbitExtent,
    // Sits at collar height so the near side passes under the chin.
    drop: -0.15,
    orient: new Quaternion().setFromEuler(new Euler(0.36, 0, -0.08)),
    spin: (t) => t * 0.08,
  },
  block: {
    anchor: '[data-stage="about"]',
    fit: (w, h) =>
      Math.min((w * 0.86) / blockExtent.width, (h * 0.8) / blockExtent.height),
    drop: 0,
    sticky: blockExtent.height / 2,
    orient: new Quaternion().setFromEuler(new Euler(0.14, -0.42, 0.02)),
    spin: (t) => Math.sin(t * 0.22) * 0.28,
  },
  spine: {
    anchor: '[data-stage="work"]',
    fit: (w, h) =>
      Math.min((w * 0.95) / spineExtent.width, (h * 0.84) / spineExtent.height),
    drop: 0,
    orient: new Quaternion().setFromEuler(new Euler(0.12, 0, 0.03)),
    // Each card turns the tree a little over a quarter, so a new face catches the light.
    spin: (t, card) => card * 1.7 + t * 0.035,
  },
};

function writeForm(
  geometry: InstancedBufferGeometry,
  slot: "A" | "B",
  form: RelayForm,
) {
  for (const [name, data] of [
    [`aPos${slot}`, form.pos],
    [`aRot${slot}`, form.rot],
    [`aScale${slot}`, form.scale],
  ] as const) {
    const attribute = geometry.getAttribute(name) as InstancedBufferAttribute;
    (attribute.array as Float32Array).set(data);
    attribute.needsUpdate = true;
  }
}

/** Bake the shader's current A→B blend into `out` so a morph can be interrupted. */
function bakeBlend(
  geometry: InstancedBufferGeometry,
  morph: number,
  seeds: Float32Array,
  out: RelayForm,
) {
  const get = (name: string) =>
    (geometry.getAttribute(name) as InstancedBufferAttribute)
      .array as Float32Array;
  const [pa, ra, sa, pb, rb, sb] = [
    "aPosA",
    "aRotA",
    "aScaleA",
    "aPosB",
    "aRotB",
    "aScaleB",
  ].map(get);
  for (let i = 0; i < seeds.length; i++) {
    const x = MathUtils.clamp((morph - seeds[i] * 0.45) / 0.55, 0, 1);
    const t = x * x * (3 - 2 * x);
    for (let k = 0; k < 3; k++) {
      const j = i * 3 + k;
      out.pos[j] = pa[j] + (pb[j] - pa[j]) * t;
      out.scale[j] = sa[j] + (sb[j] - sa[j]) * t;
    }
    let dot = 0;
    for (let k = 0; k < 4; k++) dot += ra[i * 4 + k] * rb[i * 4 + k];
    const sign = dot < 0 ? -1 : 1;
    let length = 0;
    for (let k = 0; k < 4; k++) {
      const j = i * 4 + k;
      out.rot[j] = ra[j] + (sign * rb[j] - ra[j]) * t;
      length += out.rot[j] * out.rot[j];
    }
    length = Math.sqrt(length) || 1;
    for (let k = 0; k < 4; k++) out.rot[i * 4 + k] /= length;
  }
}

/** The sculpture: one instanced draw of smoked-glass slabs that re-forms per section. */
export function Glass({ light }: { light: boolean }) {
  const count = light ? 560 : 1100;

  const built = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = box.index;
    for (const name of ["position", "normal", "uv"])
      geometry.setAttribute(name, box.getAttribute(name));
    geometry.instanceCount = count;
    for (const slot of ["A", "B"]) {
      geometry.setAttribute(
        `aPos${slot}`,
        new InstancedBufferAttribute(new Float32Array(count * 3), 3),
      );
      geometry.setAttribute(
        `aRot${slot}`,
        new InstancedBufferAttribute(new Float32Array(count * 4), 4),
      );
      geometry.setAttribute(
        `aScale${slot}`,
        new InstancedBufferAttribute(new Float32Array(count * 3), 3),
      );
    }
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const s = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      seeds[i] = s < 0 ? s + 1 : s;
    }
    geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    geometry.boundingSphere = null;

    const display = (hex: number) => new Color(hex).convertLinearToSRGB();
    const material = new ShaderMaterial({
      vertexShader: glassVertex,
      fragmentShader: glassFragment,
      side: DoubleSide,
      transparent: false,
      uniforms: {
        uMorph: { value: 0 },
        uLift: { value: 2.4 },
        uTime: { value: 0 },
        uPointer: { value: new Vector3(999, 999, 0) },
        uPush: { value: 0 },
        uPushRadius: { value: 1.7 },
        uBone: { value: display(0xece9e2) },
        uAccent: { value: display(0xff4f1f) },
        uInk: { value: display(0x0b0b0c) },
        uOpacity: { value: 1 },
        uFog: { value: [22, 36] },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    const forms = {
      orbit: orbitForm(count),
      block: blockForm(count),
      spine: spineForm(count),
      rest: restForm(count),
    };
    return {
      geometry,
      material,
      mesh,
      forms,
      seeds,
      scratch: restForm(count),
    };
  }, [count]);

  const groups = useMemo(() => {
    const anchor = new Group();
    const orient = new Group();
    const spin = new Group();
    anchor.add(orient);
    orient.add(spin);
    return { anchor, orient, spin };
  }, []);

  const motion = useMemo(
    () => ({
      station: null as Station | null,
      last: "orbit" as Exclude<Station, "scatter">,
      flight: null as null | {
        start: number;
        duration: number;
        arriving: boolean;
      },
      scale: 0.5,
      time: 0,
      card: 0,
      push: 0,
      calm: false,
      inverse: new Quaternion(),
      world: new Quaternion(),
      pointer: new Vector3(),
    }),
    [],
  );

  // Attach in an effect (not in useMemo) so StrictMode's double memo can't orphan the mesh.
  useEffect(() => {
    const { anchor, spin } = groups;
    spin.add(built.mesh);
    motion.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return () => {
      spin.remove(built.mesh);
      built.geometry.dispose();
      built.material.dispose();
      void anchor;
    };
  }, [groups, built, motion]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const { geometry, material, forms, seeds, scratch } = built;
    const m = motion;
    const v4 = useV4.getState();
    m.time += dt;

    // Pick the station. Before entry the slabs wait scattered behind the camera.
    const wanted: Station =
      v4.intro === "live" ? stationFor(v4.section) : "scatter";
    if (m.station === null) {
      // First frame: every slab starts scattered behind the camera.
      groups.spin.getWorldQuaternion(m.world);
      m.inverse.copy(m.world).invert();
      const scatter = scatterForm(
        count,
        forms.orbit,
        m.scale,
        cameraZ,
        m.inverse,
      );
      writeForm(geometry, "A", scatter);
      writeForm(geometry, "B", scatter);
      material.uniforms.uMorph.value = 1;
      m.station = "scatter";
    }
    if (wanted !== m.station) {
      groups.spin.getWorldQuaternion(m.world);
      m.inverse.copy(m.world).invert();
      bakeBlend(geometry, material.uniforms.uMorph.value, seeds, scratch);
      writeForm(geometry, "A", scratch);
      const target =
        wanted === "scatter"
          ? scatterForm(count, forms[m.last], m.scale, cameraZ, m.inverse)
          : forms[wanted];
      writeForm(geometry, "B", target);
      material.uniforms.uMorph.value = 0;
      m.flight = {
        start: performance.now(),
        duration: m.calm ? 1 : wanted === "scatter" ? 1100 : 1800,
        arriving: wanted !== "scatter",
      };
      if (wanted !== "scatter") m.last = wanted;
      m.station = wanted;
    }
    stageState.station = m.station;

    if (m.flight) {
      const x = Math.min(
        1,
        (performance.now() - m.flight.start) / m.flight.duration,
      );
      material.uniforms.uMorph.value = m.flight.arriving
        ? 1 - Math.pow(1 - x, 3)
        : x * x;
      if (x >= 1) m.flight = null;
    }
    stageState.glassBusy = m.station !== "scatter" || m.flight !== null;
    built.mesh.visible = stageState.glassBusy;
    if (!stageState.glassBusy) return;

    // Frame the current (or last) station on its DOM anchor.
    const config = stations[m.last];
    const element = document.querySelector(config.anchor);
    if (element) {
      const box = elementToWorld(element);
      const k = 1 - Math.exp(-dt * (m.calm ? 60 : 9));
      groups.anchor.position.x += (box.x - groups.anchor.position.x) * k;
      let y = box.y + config.drop * box.width;
      if (config.sticky) {
        // Follow the slot, but never leave the screen while the section is current.
        const half = stageState.view.y / 2;
        const room = half - config.sticky * m.scale - 0.5;
        if (room > 0) y = MathUtils.clamp(y, -room, room - 0.4);
      }
      groups.anchor.position.y += (y - groups.anchor.position.y) * k;
      const scale = config.fit(box.width, box.height);
      m.scale += (scale - m.scale) * k;
      groups.anchor.scale.setScalar(m.scale);
    }
    groups.orient.quaternion.slerp(
      config.orient,
      1 - Math.exp(-dt * (m.calm ? 60 : 2.5)),
    );
    m.card +=
      (v4Signal.workCard - m.card) * (1 - Math.exp(-dt * (m.calm ? 60 : 2.2)));
    groups.spin.rotation.y = m.calm
      ? config.spin(0, v4Signal.workCard)
      : config.spin(m.time, m.card);

    // Cursor push (world space, on the z = 0 plane).
    const p = v4Signal.pointer;
    m.pointer.set(
      (p.x * stageState.view.x) / 2,
      (p.y * stageState.view.y) / 2,
      0,
    );
    m.push +=
      ((p.active && !m.calm ? 1 : 0) - m.push) * (1 - Math.exp(-dt * 3));
    material.uniforms.uPointer.value.copy(m.pointer);
    material.uniforms.uPush.value = m.push;
    material.uniforms.uTime.value = m.calm ? 0 : state.clock.elapsedTime;
  });

  return <primitive object={groups.anchor} />;
}
