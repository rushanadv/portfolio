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
import {
  setSignalObjectSection,
  signalObjectState,
  type SignalSection,
} from "@/lib/signalObjectState";
import { signalIdle } from "@/lib/signalIdle";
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
const sections = Object.keys(shapeFor) as SignalSection[];

function hasShape(section: Section): section is SignalSection {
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
      uScrollVelocity: { value: 0 },
      uStreakHeight: { value: 0 },
      uLockLight: { value: 0 },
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
      anchors: new Map<SignalSection, HTMLElement>(),
      screen: new Vector2(),
      center: new Vector3(),
      edge: new Vector3(),
      ray: new Raycaster(),
      plane: new Plane(new Vector3(0, 0, 1), 0),
      section: null as SignalSection | null,
      scale: 0,
      drawCount: 0,
      rotationSpeed: 0.06,
      scroll: 0,
      spring: 0,
      springSpeed: 0,
      activeSection: null as Section | null,
      locked: false,
      pulseAge: 1,
      phantomAt: 0,
      phantomActive: false,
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
    return () => {
      window.removeEventListener("resize", refresh);
      placement.anchors.get("about")?.removeAttribute("data-signal-lit");
    };
  }, [placement]);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );

  useEffect(() => {
    const stop = pointer.listen(get, () => controls.curvature);
    signalObjectState.pulse = (x, y) =>
      pointer.pulse(get(), x, y, controls.curvature);
    return () => {
      stop();
      signalObjectState.pulse = null;
      signalObjectState.camera = null;
      signalObjectState.anchor = null;
      signalObjectState.visible = false;
      signalObjectState.opacity = 0;
      signalObjectState.cardOpen = false;
      signalObjectState.hotspotHover = false;
      setSignalObjectSection(null);
    };
  }, [controls, get, pointer]);

  useFrame(({ camera, size, viewport }, delta) => {
    if (!points.current) return;
    const object = points.current;
    const { uniforms, geometry } = resources;
    const dt = Math.min(delta, 0.05);
    const { activeSection, introState, terrainActive, noFlash } =
      useSiteStore.getState();
    if (placement.activeSection !== activeSection) {
      placement.activeSection = activeSection;
      placement.locked = false;
      placement.pulseAge = 1;
    }
    placement.scroll = MathUtils.damp(
      placement.scroll,
      scrollSignal.velocity,
      21,
      dt,
    );
    // An underdamped return gives the trailing points a short rebound.
    const steps = Math.max(1, Math.ceil(dt * 120));
    const step = dt / steps;
    for (let i = 0; i < steps; i++) {
      placement.springSpeed +=
        ((placement.scroll - placement.spring) * 370 -
          placement.springSpeed * 24) *
        step;
      placement.spring += placement.springSpeed * step;
    }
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
    if (current === "about") {
      placement.anchors
        .get("about")
        ?.toggleAttribute("data-signal-lit", showing);
    }
    pointer.setActive(showing);
    if (signalIdle.active && showing && rect && !signalObjectState.cardOpen) {
      const now = uniforms.uTime.value;
      if (now >= placement.phantomAt) {
        const amplitude = Math.min(rect.width, rect.height) * 0.33;
        pointer.phantom(
          get(),
          rect.left + rect.width / 2 + amplitude * Math.sin(now * 0.95),
          rect.top +
            rect.height / 2 +
            amplitude * 0.76 * Math.sin(now * 1.29 + 0.4),
          controls.curvature,
        );
        placement.phantomAt = now + 0.12;
      }
      placement.phantomActive = true;
    } else if (placement.phantomActive) {
      pointer.clearPhantom();
      placement.phantomActive = false;
    }
    uniforms.uTrailCount.value = pointer.update(delta);
    uniforms.uOpacity.value = MathUtils.damp(
      uniforms.uOpacity.value,
      Number(showing),
      10,
      dt,
    );
    opacity.current = uniforms.uOpacity.value;
    signalObjectState.opacity = opacity.current;
    if (!showing && uniforms.uOpacity.value < 0.022) {
      object.visible = false;
      uniforms.uOpacity.value = 0;
      opacity.current = 0;
      signalObjectState.opacity = 0;
      signalObjectState.visible = false;
      setSignalObjectSection(null);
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
    const ready =
      showing &&
      opacity.current > 0.15 &&
      Math.abs(uniforms.uMorph.value - shapeFor[current]) < 0.045;
    if (ready && !placement.locked) {
      placement.locked = true;
      placement.pulseAge = 0;
    }
    const progress = Math.min(1, placement.pulseAge / 0.4);
    const back = MathUtils.clamp((progress - 0.19) / 0.81, 0, 1) - 1;
    const springOut =
      progress < 0.19
        ? 1 - (1 - progress / 0.19) ** 3
        : -(2.70158 * back ** 3 + 1.70158 * back ** 2);
    placement.pulseAge = Math.min(1, placement.pulseAge + dt);
    uniforms.uLockLight.value = noFlash
      ? 0
      : Math.max(0, springOut) * (1 - progress) * 0.16;
    uniforms.uScrollVelocity.value = MathUtils.clamp(placement.spring, -1, 1);
    uniforms.uStreakHeight.value =
      (0.36 * Math.min(rect.height, rect.width)) / size.height;

    const holdRotation =
      signalObjectState.cardOpen || signalObjectState.hotspotHover;
    placement.rotationSpeed = MathUtils.damp(
      placement.rotationSpeed,
      holdRotation ? 0 : 0.06,
      holdRotation ? 15 : 5,
      dt,
    );
    object.rotation.y += dt * placement.rotationSpeed;
    object.scale.setScalar(
      Math.min(placement.scale, scale * 1.07) *
        (1 +
          0.015 * Math.sin((uniforms.uTime.value * Math.PI) / 3) +
          0.08 * springOut),
    );
    uniforms.uTrailRadius.value = 0.75 * object.scale.x;
    uniforms.uPointSize.value = (reduced.current ? 5 : 3.6) * viewport.dpr;
    const drawCount = reduced.current ? count / 2 : count;
    if (placement.drawCount !== drawCount) {
      geometry.setDrawRange(0, drawCount);
      placement.drawCount = drawCount;
    }
    object.visible = true;
    object.updateMatrix();
    signalObjectState.camera = camera;
    signalObjectState.viewport = size;
    signalObjectState.anchor = rect;
    signalObjectState.curvature = controls.curvature;
    signalObjectState.matrix.copy(object.matrix);
    signalObjectState.position.copy(object.position);
    signalObjectState.scale = object.scale.x;
    signalObjectState.rotationY = object.rotation.y;
    signalObjectState.visible = object.visible;
    setSignalObjectSection(current, ready);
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
