"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  MathUtils,
  Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import { getRelayStage, relayState } from "@/lib/relayState";
import { portraitTransition } from "@/lib/portraitTransition";
import { scrollSignal } from "@/lib/lenis";
import { themes } from "@/lib/themes";
import { sectionIds, useSiteStore } from "@/store/useSiteStore";
import { relayFragment, relayVertex } from "@/shaders/relay";
import {
  restForm,
  ringExtent,
  ringForm,
  scatterForm,
  type RelayForm,
} from "./relayForms";

const glyphSet = ".:-=+*#%@01/\\|{}<>[]";
const tilt = MathUtils.degToRad(18);
const spinSpeed = 0.06;

function buildAtlas() {
  const cell = 64;
  const canvas = document.createElement("canvas");
  canvas.width = cell * glyphSet.length;
  canvas.height = cell;
  const context = canvas.getContext("2d");
  if (context) {
    const family =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--font-jetbrains")
        .trim() || "monospace";
    context.font = `600 ${cell * 0.78}px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fff";
    [...glyphSet].forEach((char, i) =>
      context.fillText(char, i * cell + cell / 2, cell * 0.54),
    );
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function srgb(hex: string) {
  return new Color(hex).convertLinearToSRGB();
}

/** Copy a form into the A or B attribute set. */
function writeForm(
  geometry: InstancedBufferGeometry,
  slot: "A" | "B",
  form: RelayForm,
) {
  const pos = geometry.getAttribute(`aPos${slot}`) as InstancedBufferAttribute;
  const rot = geometry.getAttribute(`aRot${slot}`) as InstancedBufferAttribute;
  const scale = geometry.getAttribute(
    `aScale${slot}`,
  ) as InstancedBufferAttribute;
  (pos.array as Float32Array).set(form.pos);
  (rot.array as Float32Array).set(form.rot);
  (scale.array as Float32Array).set(form.scale);
  pos.needsUpdate = rot.needsUpdate = scale.needsUpdate = true;
}

/**
 * Bake the current blend (A→B at uMorph, with the shader's per-slab stagger)
 * into `out`, so a morph can be interrupted without a jump.
 */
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
    get("aPosA"),
    get("aRotA"),
    get("aScaleA"),
    get("aPosB"),
    get("aRotB"),
    get("aScaleB"),
  ];
  for (let i = 0; i < seeds.length; i++) {
    const start = seeds[i] * 0.45;
    const x = MathUtils.clamp((morph - start) / 0.55, 0, 1);
    const t = x * x * (3 - 2 * x);
    for (let k = 0; k < 3; k++) {
      out.pos[i * 3 + k] = pa[i * 3 + k] + (pb[i * 3 + k] - pa[i * 3 + k]) * t;
      out.scale[i * 3 + k] =
        sa[i * 3 + k] + (sb[i * 3 + k] - sa[i * 3 + k]) * t;
    }
    const sign =
      ra[i * 4] * rb[i * 4] +
        ra[i * 4 + 1] * rb[i * 4 + 1] +
        ra[i * 4 + 2] * rb[i * 4 + 2] +
        ra[i * 4 + 3] * rb[i * 4 + 3] <
      0
        ? -1
        : 1;
    let length = 0;
    for (let k = 0; k < 4; k++) {
      const v = ra[i * 4 + k] + (sign * rb[i * 4 + k] - ra[i * 4 + k]) * t;
      out.rot[i * 4 + k] = v;
      length += v * v;
    }
    length = Math.sqrt(length) || 1;
    for (let k = 0; k < 4; k++) out.rot[i * 4 + k] /= length;
  }
}

type Station = "rest" | "scatter" | "ring";

export function Relay({
  light,
  reduced,
}: {
  light: boolean;
  reduced: RefObject<boolean>;
}) {
  const count = light ? 450 : 900;
  const size = useThree((state) => state.size);
  const stage = useMemo(() => getRelayStage(), []);

  const { geometry, material, mesh, forms, seeds, scratch } = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = box.index;
    geometry.setAttribute("position", box.getAttribute("position"));
    geometry.setAttribute("normal", box.getAttribute("normal"));
    geometry.setAttribute("uv", box.getAttribute("uv"));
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
    const glyphRows = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      seeds[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      seeds[i] = seeds[i] < 0 ? seeds[i] + 1 : seeds[i];
      glyphRows[i] = i % 97;
    }
    geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    geometry.setAttribute("aGlyph", new InstancedBufferAttribute(glyphRows, 1));
    // The instances move in the shader, so the box's own bounds mean nothing.
    geometry.boundingSphere = null;

    const ring = ringForm(count);
    const forms: Record<Station, RelayForm> = {
      ring,
      rest: restForm(count),
      scatter: scatterForm(count, ring),
    };
    writeForm(geometry, "A", forms.rest);
    writeForm(geometry, "B", forms.rest);

    const material = new ShaderMaterial({
      vertexShader: relayVertex,
      fragmentShader: relayFragment,
      transparent: true,
      depthWrite: true,
      depthTest: true,
      side: DoubleSide,
      uniforms: {
        uAtlas: { value: null },
        uAtlasCount: { value: glyphSet.length },
        uInk: { value: srgb(themes.ice.phosphor) },
        uBase: { value: new Color() },
        uTime: { value: 0 },
        uSplit: { value: 0.08 },
        uOpacity: { value: 0 },
        uDensity: { value: 6 },
        uLight: { value: new Vector3(0.4, 0.8, 0.5) },
        uFog: { value: new Vector2(16, 40) },
        uMorph: { value: 0 },
        uLift: { value: 2.2 },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    const scratch: RelayForm = restForm(count);
    return { geometry, material, mesh, forms, seeds, scratch };
  }, [count]);

  const groups = useMemo(() => {
    const anchor = new Group();
    const tiltGroup = new Group();
    const spin = new Group();
    tiltGroup.rotation.x = -tilt;
    anchor.add(tiltGroup);
    tiltGroup.add(spin);
    return { anchor, spin };
  }, []);

  const motion = useRef({
    station: "rest" as Station,
    target: "rest" as Station,
    flight: null as null | {
      start: number;
      duration: number;
      arriving: boolean;
      target: Station;
    },
    morphing: false,
    pointer: { x: 0, y: 0 },
    look: { x: 0, y: 0 },
    centre: new Vector3(),
    distance: 20,
    fps: { frames: 0, at: 0, value: 0 },
    calm: false,
  });
  const debug = useRef<HTMLDivElement | null>(null);

  // Mount into the relay's own scene and build the glyph atlas once fonts are ready.
  useEffect(() => {
    // Attach here, not in useMemo: StrictMode runs memos twice and an add() in
    // a discarded memo would move the mesh into a group nobody renders.
    groups.spin.add(mesh);
    stage.scene.add(groups.anchor);
    const state = motion.current;
    let disposed = false;
    void document.fonts.ready.then(() => {
      if (disposed) return;
      material.uniforms.uAtlas.value = buildAtlas();
    });
    return () => {
      disposed = true;
      stage.scene.remove(groups.anchor);
      groups.spin.remove(mesh);
      state.flight = null;
      (material.uniforms.uAtlas.value as CanvasTexture | null)?.dispose();
      geometry.dispose();
      material.dispose();
      relayState.visible = false;
    };
  }, [geometry, groups, material, mesh, stage]);

  // Theme tint.
  useEffect(() => {
    const apply = (theme: keyof typeof themes) => {
      const ink = srgb(themes[theme].phosphor);
      material.uniforms.uInk.value.copy(ink);
      material.uniforms.uBase.value.copy(srgb("#050607")).lerp(ink, 0.06);
    };
    apply(useSiteStore.getState().theme);
    return useSiteStore.subscribe((state, previous) => {
      if (state.theme !== previous.theme) apply(state.theme);
    });
  }, [material]);

  // Reduced motion, tracked once instead of queried per frame.
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => (motion.current.calm = query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Pointer parallax (fine pointers only).
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const move = (event: PointerEvent) => {
      if (!fine.matches) return;
      motion.current.pointer.x = (event.clientX / innerWidth) * 2 - 1;
      motion.current.pointer.y = 1 - (event.clientY / innerHeight) * 2;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  // Dev-only debug line: ?relay=debug.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (new URLSearchParams(location.search).get("relay") !== "debug") return;
    const node = document.createElement("div");
    node.style.cssText =
      "position:fixed;left:12px;bottom:48px;z-index:9999;font:11px monospace;color:#6cf6ff;background:#000c;padding:4px 8px;pointer-events:none";
    document.body.append(node);
    debug.current = node;
    return () => node.remove();
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const m = motion.current;
    const store = useSiteStore.getState();
    const calm = m.calm;

    // About is the only station in this phase. It waits for the portrait hand-off.
    const portraitDone = portraitTransition.enabled
      ? portraitTransition.progress >= 1
      : scrollSignal.section >= 1.04;
    const active =
      store.introState === "live" &&
      store.activeSection === "about" &&
      portraitDone;
    const after =
      sectionIds.indexOf(store.activeSection) > sectionIds.indexOf("about");
    const holdingRing =
      m.station === "ring" || (m.morphing && m.target === "ring");
    const wanted: Station = active
      ? "ring"
      : holdingRing
        ? after
          ? "scatter"
          : "rest"
        : m.target;

    if (wanted !== m.target) {
      m.target = wanted;
      m.flight = null;
      const uniform = material.uniforms.uMorph;
      if (calm) {
        // Reduced motion: no flights. Show the form already built; fade it.
        writeForm(geometry, "A", forms[wanted === "scatter" ? "rest" : wanted]);
        writeForm(geometry, "B", forms[wanted === "scatter" ? "rest" : wanted]);
        uniform.value = 1;
        m.station = wanted === "scatter" ? "rest" : wanted;
        m.morphing = false;
      } else {
        // Start from wherever the slabs are now (also mid-flight), or from the
        // dark behind the camera when the relay was asleep.
        if (m.station === "rest" && !m.morphing && wanted === "ring") {
          writeForm(geometry, "A", forms.scatter);
        } else {
          bakeBlend(geometry, uniform.value, seeds, scratch);
          writeForm(geometry, "A", scratch);
        }
        writeForm(geometry, "B", forms[wanted]);
        uniform.value = 0;
        m.morphing = true;
        // Wall-clock timing (not the frame clock), so a janky frame never stalls a flight.
        m.flight = {
          start: performance.now(),
          duration: wanted === "ring" ? 1600 : 1100,
          arriving: wanted === "ring",
          target: wanted,
        };
      }
    }

    if (m.flight) {
      const x = Math.min(
        1,
        (performance.now() - m.flight.start) / m.flight.duration,
      );
      material.uniforms.uMorph.value = m.flight.arriving
        ? 1 - (1 - x) ** 3
        : x * x;
      if (x >= 1) {
        const landed = m.flight.target;
        m.flight = null;
        m.morphing = false;
        m.station = landed === "scatter" ? "rest" : landed;
        if (landed === "scatter") {
          writeForm(geometry, "A", forms.rest);
          writeForm(geometry, "B", forms.rest);
          m.target = "rest";
        }
      }
    }

    const showing = m.morphing || m.station !== "rest";
    const opacityTarget = showing ? 1 : 0;
    material.uniforms.uOpacity.value = calm
      ? MathUtils.damp(material.uniforms.uOpacity.value, opacityTarget, 7, dt)
      : showing
        ? 1
        : 0;
    relayState.visible = material.uniforms.uOpacity.value > 0.004;
    relayState.station = m.station;
    if (debug.current) {
      const fps = m.fps;
      fps.frames += 1;
      const now = performance.now();
      if (now - fps.at > 500) {
        fps.value = (fps.frames * 1000) / (now - fps.at);
        fps.frames = 0;
        fps.at = now;
        debug.current.textContent = `relay · ${m.station}${m.morphing ? "→" + m.target : ""} · ${geometry.instanceCount} slabs · ${fps.value.toFixed(0)} fps · ${store.activeSection} · portrait ${portraitTransition.progress.toFixed(2)}`;
      }
    }
    if (!relayState.visible) return;

    geometry.instanceCount = reduced.current ? Math.floor(count / 2) : count;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (!calm) groups.spin.rotation.z += spinSpeed * dt;

    // Fit: the ring's diameter fills ~66% of the viewport height (and fits the width),
    // so it owns the centre without running over the corner title and body.
    const camera = stage.camera;
    const aspect = size.width / Math.max(1, size.height);
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const halfTan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fitHeight = (ringExtent * 2) / (0.66 * 2 * halfTan);
    const fitWidth = (ringExtent * 2) / (0.86 * 2 * halfTan * aspect);
    m.distance = Math.max(fitHeight, fitWidth);

    // Centre on the About stage element.
    const stageNode = document.querySelector<HTMLElement>(
      '#about [data-stage="centre"]',
    );
    const rect = stageNode?.getBoundingClientRect();
    const halfH = m.distance * halfTan;
    const halfW = halfH * aspect;
    let cx = 0;
    let cy = 0;
    if (rect && rect.height > 0) {
      cx = ((rect.left + rect.width / 2) / size.width) * 2 - 1;
      cy = 1 - ((rect.top + rect.height / 2) / size.height) * 2;
    }
    // Lean slightly away from the bottom-right body copy.
    m.centre.set((cx - 0.1) * halfW, (cy + 0.02) * halfH, 0);
    groups.anchor.position.lerp(m.centre, 1 - Math.exp(-dt * 6));
    relayState.centre.x =
      ((groups.anchor.position.x / halfW + 1) / 2) * size.width;
    relayState.centre.y =
      ((1 - groups.anchor.position.y / halfH) / 2) * size.height;

    // Camera parallax.
    m.look.x = MathUtils.damp(m.look.x, calm ? 0 : m.pointer.x, 3.6, dt);
    m.look.y = MathUtils.damp(m.look.y, calm ? 0 : m.pointer.y, 3.6, dt);
    camera.position.set(m.look.x * 0.25 * 4, m.look.y * 0.25 * 4, m.distance);
    camera.lookAt(groups.anchor.position);
  });

  return null;
}
