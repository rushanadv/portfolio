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
} from "three";
import { playWhoosh } from "@/lib/v4/sound";
import { useV4, v4Signal } from "@/lib/v4/store";
import { glassFragment, glassVertex } from "./shaders";
import {
  blockExtent,
  blockForm,
  clusterExtent,
  clusterForm,
  hangExtent,
  hangForm,
  orbitExtent,
  orbitForm,
  restForm,
  scatterForm,
  spineExtent,
  spineForm,
  type GlassForm,
} from "./forms";
import {
  cameraZ,
  elementToWorld,
  stageState,
  stationFor,
  type Station,
} from "./stageState";

/** Evaluate cubic-bezier(0.16, 1, 0.3, 1) (`--ease`) for smooth, deliberate morphs. */
function easeOut(x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 4; i++) {
    const mt = 1 - t;
    const cx = 3 * mt * mt * t * 0.16 + 3 * mt * t * t * 0.3 + t * t * t;
    const dx =
      3 * mt * mt * 0.16 + 6 * mt * t * (0.3 - 0.16) + 3 * t * t * (1 - 0.3);
    if (Math.abs(dx) < 1e-5) break;
    t = MathUtils.clamp(t - (cx - x) / dx, 0, 1);
  }
  const mt = 1 - t;
  return 3 * mt * mt * t * 1.0 + 3 * mt * t * t * 1.0 + t * t * t;
}

/** Where the sculpture goes for each section, and how it is framed there. */
const stations: Record<
  Exclude<Station, "scatter">,
  {
    anchor: string;
    fit: (w: number, h: number) => number;
    drop: number;
    sticky?: number;
    orient: Quaternion;
    spin: (t: number, card: number) => number;
  }
> = {
  orbit: {
    anchor: '[data-stage="hero"]',
    fit: (w) => (w * 0.84) / orbitExtent,
    drop: -0.17,
    orient: new Quaternion().setFromEuler(new Euler(0.35, 0, -0.06)),
    spin: (t) => t * 0.055,
  },
  block: {
    anchor: '[data-stage="about"]',
    fit: (w, h) =>
      Math.min((w * 0.86) / blockExtent.width, (h * 0.8) / blockExtent.height),
    drop: 0,
    sticky: blockExtent.height / 2,
    orient: new Quaternion().setFromEuler(new Euler(0.22, -0.52, 0.04)),
    spin: (t) => Math.sin(t * 0.2) * 0.22,
  },
  spine: {
    anchor: '[data-stage="work"]',
    fit: (w, h) =>
      Math.min((w * 0.92) / spineExtent.width, (h * 0.84) / spineExtent.height),
    drop: 0,
    orient: new Quaternion().setFromEuler(new Euler(0.08, 0, 0.02)),
    spin: (t, card) => card * 1.35 + t * 0.03,
  },
  cluster: {
    anchor: '[data-stage="capabilities"]',
    fit: (w, h) =>
      Math.min(
        (w * 0.85) / clusterExtent.width,
        (h * 0.78) / clusterExtent.height,
      ),
    drop: 0,
    orient: new Quaternion().setFromEuler(new Euler(0.16, 0.24, -0.04)),
    spin: (t) => t * 0.045,
  },
  hang: {
    anchor: '[data-stage="contact"]',
    fit: (w, h) =>
      Math.min((w * 0.92) / hangExtent.width, (h * 0.92) / hangExtent.height),
    drop: 0,
    orient: new Quaternion().setFromEuler(new Euler(0.08, 0, 0)),
    spin: (t) => Math.sin(t * 0.22) * 0.06,
  },
};

function writeForm(
  geometry: InstancedBufferGeometry,
  slot: "A" | "B",
  form: GlassForm,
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

/** Bake the shader's current A→B blend into `out` so a morph can be interrupted cleanly. */
function bakeBlend(
  geometry: InstancedBufferGeometry,
  morph: number,
  orders: Float32Array,
  out: GlassForm,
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
  for (let i = 0; i < orders.length; i++) {
    const x = MathUtils.clamp((morph - orders[i] * 0.42) / 0.58, 0, 1);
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

/** The sculpture: one instanced draw of 24–96 thick smoked-glass panes with ordered morphs. */
export function Glass({
  light,
  mobile = false,
}: {
  light: boolean;
  mobile?: boolean;
}) {
  const count = mobile ? 24 : light ? 64 : 96;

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
    const orders = new Float32Array(count);
    for (let i = 0; i < count; i++) orders[i] = i / Math.max(1, count - 1);
    geometry.setAttribute("aOrder", new InstancedBufferAttribute(orders, 1));
    geometry.boundingSphere = null;

    const display = (hex: number) => new Color(hex).convertLinearToSRGB();
    const material = new ShaderMaterial({
      vertexShader: glassVertex,
      fragmentShader: glassFragment,
      side: DoubleSide,
      transparent: false,
      uniforms: {
        uMorph: { value: 0 },
        uLift: { value: 1.4 },
        uTime: { value: 0 },
        uHang: { value: 0 },
        uNudge: { value: [0, 0] },
        uBone: { value: display(0xece9e2) },
        uInk: { value: display(0x0b0b0c) },
        uOpacity: { value: 1 },
        uTone: { value: 0 },
        uFog: { value: [22, 38] },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    const forms = {
      orbit: orbitForm(count),
      block: blockForm(count),
      spine: spineForm(count),
      cluster: clusterForm(count),
      hang: hangForm(count),
      rest: restForm(count),
    };
    return {
      geometry,
      material,
      mesh,
      forms,
      orders,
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
      tiltX: 0,
      tiltY: 0,
      tone: 0,
      hang: 0,
      nudgeX: 0,
      nudgeY: 0,
      nudgeVx: 0,
      nudgeVy: 0,
      prevPx: 0,
      prevPy: 0,
      calm: false,
      inverse: new Quaternion(),
      world: new Quaternion(),
      tiltQ: new Quaternion(),
      targetOrient: new Quaternion(),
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
    const { geometry, material, forms, orders, scratch } = built;
    const m = motion;
    const v4 = useV4.getState();
    m.time += dt;

    // Pick the station. Before entry the panes wait behind the camera.
    const wanted: Station =
      v4.intro === "live" ? stationFor(v4.section, mobile) : "scatter";
    if (m.station === null) {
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
      bakeBlend(geometry, material.uniforms.uMorph.value, orders, scratch);
      writeForm(geometry, "A", scratch);
      const target =
        wanted === "scatter"
          ? scatterForm(count, forms[m.last], m.scale, cameraZ, m.inverse)
          : forms[wanted];
      writeForm(geometry, "B", target);
      material.uniforms.uMorph.value = 0;
      m.flight = {
        start: performance.now(),
        duration: m.calm ? 1 : wanted === "scatter" ? 1050 : 1550,
        arriving: wanted !== "scatter",
      };
      if (v4.intro === "live") playWhoosh(wanted !== "scatter");
      if (wanted !== "scatter") m.last = wanted;
      m.station = wanted;
    }
    stageState.station = m.station;

    if (m.flight) {
      const x = Math.min(
        1,
        (performance.now() - m.flight.start) / m.flight.duration,
      );
      material.uniforms.uMorph.value = m.flight.arriving ? easeOut(x) : x * x;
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
      const k = 1 - Math.exp(-dt * (m.calm ? 60 : 8));
      groups.anchor.position.x += (box.x - groups.anchor.position.x) * k;
      let y = box.y + config.drop * box.width;
      if (config.sticky) {
        const half = stageState.view.y / 2;
        const room = half - config.sticky * m.scale - 0.5;
        if (room > 0) y = MathUtils.clamp(y, -room, room - 0.4);
      }
      groups.anchor.position.y += (y - groups.anchor.position.y) * k;
      const scale = config.fit(box.width, box.height);
      m.scale += (scale - m.scale) * k;
      groups.anchor.scale.setScalar(m.scale);
    }

    // Whole object tilts gently toward the cursor — nothing scatters (off on mobile).
    const p = v4Signal.pointer;
    const wantTiltX = p.active && !m.calm && !mobile ? -p.y * 0.11 : 0;
    const wantTiltY = p.active && !m.calm && !mobile ? p.x * 0.13 : 0;
    const tk = 1 - Math.exp(-dt * 4);
    m.tiltX += (wantTiltX - m.tiltX) * tk;
    m.tiltY += (wantTiltY - m.tiltY) * tk;
    m.tiltQ.setFromEuler(new Euler(m.tiltX, m.tiltY, 0));
    m.targetOrient.copy(config.orient).multiply(m.tiltQ);
    groups.orient.quaternion.slerp(
      m.targetOrient,
      1 - Math.exp(-dt * (m.calm ? 60 : 3.2)),
    );

    m.card +=
      (v4Signal.workCard - m.card) * (1 - Math.exp(-dt * (m.calm ? 60 : 2.2)));
    groups.spin.rotation.y = m.calm
      ? config.spin(0, v4Signal.workCard)
      : config.spin(m.time, m.card);

    material.uniforms.uTime.value = m.calm ? 0 : state.clock.elapsedTime;
    const wantTone = v4.section === "capabilities" ? 1 : 0;
    m.tone += (wantTone - m.tone) * (1 - Math.exp(-dt * (m.calm ? 60 : 4.5)));
    material.uniforms.uTone.value = m.tone;

    // Slow, damped physical sway and subtle cursor nudge for the `hang` station.
    const wantHang = v4.section === "contact" ? 1 : 0;
    m.hang += (wantHang - m.hang) * (1 - Math.exp(-dt * (m.calm ? 60 : 3.0)));
    material.uniforms.uHang.value = m.calm ? 0 : m.hang;

    if (!m.calm && m.hang > 0.01 && p.active) {
      const vx = MathUtils.clamp((p.x - m.prevPx) / Math.max(dt, 0.016), -4, 4);
      const vy = MathUtils.clamp((p.y - m.prevPy) / Math.max(dt, 0.016), -4, 4);
      m.nudgeVx += vx * 0.25 * dt;
      m.nudgeVy += vy * 0.25 * dt;
    }
    m.prevPx = p.x;
    m.prevPy = p.y;
    const stiffness = 12;
    const damping = 3.2;
    m.nudgeVx += (-m.nudgeX * stiffness - m.nudgeVx * damping) * dt;
    m.nudgeVy += (-m.nudgeY * stiffness - m.nudgeVy * damping) * dt;
    m.nudgeX = MathUtils.clamp(m.nudgeX + m.nudgeVx * dt, -1, 1);
    m.nudgeY = MathUtils.clamp(m.nudgeY + m.nudgeVy * dt, -1, 1);
    material.uniforms.uNudge.value = m.calm ? [0, 0] : [m.nudgeX, m.nudgeY];
  });

  return <primitive object={groups.anchor} />;
}
