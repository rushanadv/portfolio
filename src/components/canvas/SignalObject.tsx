import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  MathUtils,
  Plane,
  Raycaster,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Points,
} from "three";
import type { AsciiControls } from "@/lib/asciiControls";
import { createSignalPointer } from "@/lib/signalPointer";
import { scrollSignal } from "@/lib/lenis";
import { portraitTransition } from "@/lib/portraitTransition";
import { signalRandom, signalShapes } from "@/lib/signalShapes";
import { workSignal } from "@/lib/workSignal";
import { useSiteStore, type Section } from "@/store/useSiteStore";
import {
  signalObjectFragment,
  signalObjectVertex,
} from "@/shaders/signalObject";

const shapeFor = { about: 0, work: 1, experience: 2, contact: 3 } as const;
type AnchorSection = keyof typeof shapeFor;
const sections = Object.keys(shapeFor) as AnchorSection[];

function hasShape(section: Section): section is AnchorSection {
  return Object.hasOwn(shapeFor, section);
}

export function SignalObject({
  light,
  reduced,
  controls,
  opacity,
}: {
  light: boolean;
  reduced: { current: boolean };
  controls: AsciiControls;
  opacity: { current: number };
}) {
  const points = useRef<Points>(null);
  const get = useThree((state) => state.get);
  const pointer = useMemo(createSignalPointer, []);
  const debug = useRef<HTMLOutputElement | null>(null);
  const debugAt = useRef(0);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (new URLSearchParams(location.search).get("signal") !== "debug") return;
    const style = document.createElement("style");
    style.textContent = `[data-signal-anchor] { outline: 1px dashed var(--phosphor); outline-offset: -1px; }
      [data-signal-debug] { position: fixed; right: 1rem; bottom: 5rem; z-index: 80;
        background: #050607; color: var(--phosphor); padding: 0.55rem; font: 12px monospace; pointer-events: none; }`;
    const output = document.createElement("output");
    output.dataset.signalDebug = "";
    document.head.append(style);
    document.body.append(output);
    debug.current = output;
    return () => {
      style.remove();
      output.remove();
      debug.current = null;
    };
  }, []);
  const count = light ? 11000 : 22000;
  const resources = useMemo(() => {
    const geometry = new BufferGeometry();
    const random = signalRandom(0x51a1);
    // Keep every even point in the front half so the reduced draw range stays spatially uniform.
    const attribute = (original: Float32Array) => {
      const ordered = new Float32Array(original.length);
      for (let i = 0; i < count; i++) {
        const from = ((i * 2) % count) + Number(i >= count / 2);
        ordered[i * 3] = original[from * 3];
        ordered[i * 3 + 1] = original[from * 3 + 1];
        ordered[i * 3 + 2] = original[from * 3 + 2];
      }
      return new BufferAttribute(ordered, 3);
    };
    signalShapes.forEach((make, index) =>
      geometry.setAttribute(`aShape${index}`, attribute(make(count))),
    );
    geometry.setAttribute("position", geometry.getAttribute("aShape0"));
    geometry.setAttribute(
      "aSeed",
      new BufferAttribute(Float32Array.from({ length: count }, random), 1),
    );
    const uniforms = {
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPointSize: { value: 3.2 },
      uBounds: { value: new Vector4() },
      uTrailCount: { value: 0 },
      uTrailRadius: { value: 0 },
      uTrailSamples: { value: pointer.packed },
      uTrailVelocity: { value: pointer.velocities },
    };
    const material = new ShaderMaterial({
      uniforms,
      vertexShader: signalObjectVertex,
      fragmentShader: signalObjectFragment,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    return { geometry, material, uniforms };
  }, [count, pointer]);
  const placement = useMemo(
    () => ({
      anchors: new Map<AnchorSection, HTMLElement>(),
      screen: new Vector2(),
      center: new Vector3(),
      edge: new Vector3(),
      ray: new Raycaster(),
      plane: new Plane(new Vector3(0, 0, 1), 0),
      section: null as AnchorSection | null,
      scale: 0,
      drawCount: 0,
    }),
    [],
  );

  useEffect(() => {
    const refresh = () => {
      placement.anchors.clear();
      for (const section of sections) {
        const anchor = document.querySelector<HTMLElement>(
          `#${section} [data-signal-anchor]`,
        );
        if (anchor) placement.anchors.set(section, anchor);
      }
    };
    // The scene can finish loading before the server-rendered sections hydrate.
    refresh();
    window.addEventListener("resize", refresh);
    return () => window.removeEventListener("resize", refresh);
  }, [placement]);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );

  useEffect(
    () => pointer.listen(get, () => controls.curvature),
    [controls, get, pointer],
  );

  useFrame(({ camera, size, viewport }, delta) => {
    if (!points.current) return;
    const object = points.current;
    const { uniforms, geometry } = resources;
    const dt = Math.min(delta, 0.05);
    const { activeSection, introState, terrainActive } =
      useSiteStore.getState();
    const candidate = hasShape(activeSection) ? activeSection : null;
    const allowed =
      introState === "live" &&
      !terrainActive &&
      candidate &&
      (candidate !== "about" ||
        (portraitTransition.enabled
          ? portraitTransition.progress >= 1
          : scrollSignal.section >= 1.04)) &&
      workSignal.index < 0 &&
      (workSignal.tunnel === 0 || workSignal.tunnel > 0.93);

    if (
      process.env.NODE_ENV !== "production" &&
      debug.current &&
      performance.now() >= debugAt.current
    ) {
      debug.current.value = `${activeSection} · uMorph ${uniforms.uMorph.value.toFixed(2)}`;
      debugAt.current = performance.now() + 100;
    }
    if (!allowed && !object.visible) return;
    if (allowed && (!object.visible || placement.section === candidate)) {
      placement.section = candidate;
    }
    const current = placement.section;
    const rect = current
      ? placement.anchors.get(current)?.getBoundingClientRect()
      : null;
    const inView =
      rect &&
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top + rect.height / 2 > size.top + size.height * 0.16 &&
      rect.top + rect.height / 2 < size.top + size.height * 0.84;
    const showing = Boolean(allowed && current === candidate && inView);
    pointer.setActive(showing);
    uniforms.uTrailCount.value = pointer.update(delta);
    uniforms.uOpacity.value = MathUtils.damp(
      uniforms.uOpacity.value,
      Number(showing),
      10,
      dt,
    );
    opacity.current = uniforms.uOpacity.value;
    if (!showing && uniforms.uOpacity.value < 0.022) {
      object.visible = false;
      uniforms.uOpacity.value = 0;
      opacity.current = 0;
      return;
    }
    if (!rect || !current) return;

    const cx = ((rect.left - size.left + rect.width / 2) / size.width) * 2 - 1;
    const cy = 1 - ((rect.top - size.top + rect.height / 2) / size.height) * 2;
    placement.ray.setFromCamera(placement.screen.set(cx, cy), camera);
    if (!placement.ray.ray.intersectPlane(placement.plane, placement.center))
      return;
    placement.ray.setFromCamera(
      placement.screen.set(
        cx,
        cy + (2 * Math.min(rect.width, rect.height)) / size.height,
      ),
      camera,
    );
    if (!placement.ray.ray.intersectPlane(placement.plane, placement.edge))
      return;
    const scale =
      placement.edge.distanceTo(placement.center) *
      (current === "work" ? 0.52 : 0.49);
    const inset = 15;
    uniforms.uBounds.value.set(
      ((rect.left - size.left + inset) / size.width) * 2 - 1,
      1 - ((rect.bottom - size.top - inset) / size.height) * 2,
      ((rect.right - size.left - inset) / size.width) * 2 - 1,
      1 - ((rect.top - size.top + inset) / size.height) * 2,
    );
    if (!object.visible) {
      object.position.copy(placement.center);
      placement.scale = scale;
    }
    const follow = 1 - Math.exp(-18 * dt);
    object.position.lerp(placement.center, follow);
    // Limit position lag so fast scrolling cannot drag the object across adjoining text.
    const lag = placement.edge.copy(object.position).sub(placement.center);
    object.position
      .copy(placement.center)
      .add(lag.clampLength(0, scale * 0.12));
    placement.scale = MathUtils.damp(placement.scale, scale, 12, dt);
    uniforms.uTime.value += dt;
    uniforms.uMorph.value = MathUtils.damp(
      uniforms.uMorph.value,
      shapeFor[current],
      3,
      dt,
    );
    object.rotation.y += dt * 0.06;
    object.scale.setScalar(
      Math.min(placement.scale, scale * 1.07) *
        (1 + 0.015 * Math.sin((uniforms.uTime.value * Math.PI) / 3)),
    );
    uniforms.uTrailRadius.value = 0.75 * object.scale.x;
    uniforms.uPointSize.value = (reduced.current ? 5 : 3.6) * viewport.dpr;
    const drawCount = reduced.current ? count / 2 : count;
    if (placement.drawCount !== drawCount) {
      geometry.setDrawRange(0, drawCount);
      placement.drawCount = drawCount;
    }
    object.visible = true;
  });

  return (
    <points
      name="SignalObject"
      ref={points}
      geometry={resources.geometry}
      material={resources.material}
      visible={false}
      frustumCulled={false}
    />
  );
}
