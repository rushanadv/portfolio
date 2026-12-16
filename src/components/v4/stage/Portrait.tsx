"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  NoColorSpace,
  TextureLoader,
  Vector2,
} from "three";
import { site } from "@/content/site";
import { useV4, v4Signal } from "@/lib/v4/store";
import { portraitFragment, portraitVertex } from "./shaders";
import { elementToWorld, stageState } from "./stageState";

const target = new Vector2();

/** The hero photo on a plane that exactly covers its DOM placeholder. */
export function Portrait() {
  const mesh = useRef<Mesh>(null);
  const anchor = useRef<Element | null>(null);
  const motion = useRef({
    mouse: new Vector2(0.5, 0.5),
    last: new Vector2(),
    velocity: 0,
    hover: 0,
    reveal: 0,
    ready: false,
    calm: false,
  });
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: portraitVertex,
        fragmentShader: portraitFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uMap: { value: null },
          uMouse: { value: new Vector2(0.5, 0.5) },
          uHover: { value: 0 },
          uVelocity: { value: 0 },
          uReveal: { value: 0 },
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uInk: { value: new Color(0x0b0b0c).convertLinearToSRGB() },
        },
      }),
    [],
  );
  const geometry = useMemo(() => new PlaneGeometry(1, 1, 48, 48), []);

  useEffect(() => {
    anchor.current = document.querySelector('[data-stage="hero"]');
    motion.current.calm = matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let disposed = false;
    new TextureLoader().load(site.avatar.image, (texture) => {
      if (disposed) return texture.dispose();
      // Sample the file's bytes as-is: the shader works in display space.
      texture.colorSpace = NoColorSpace;
      texture.minFilter = LinearFilter;
      texture.generateMipmaps = false;
      material.uniforms.uMap.value = texture;
      motion.current.ready = true;
    });
    return () => {
      disposed = true;
      (
        material.uniforms.uMap.value as { dispose?: () => void } | null
      )?.dispose?.();
      material.dispose();
      geometry.dispose();
      document.documentElement.removeAttribute("data-v4-gl");
    };
  }, [material, geometry]);

  useFrame((state, delta) => {
    const plane = mesh.current;
    const m = motion.current;
    if (!plane || !anchor.current || !m.ready) {
      if (plane) plane.visible = false;
      return;
    }
    const box = elementToWorld(anchor.current);
    stageState.portraitVisible = box.onScreen;
    plane.visible = box.onScreen;
    if (!box.onScreen) return;
    plane.position.set(box.x, box.y, 0);
    plane.scale.set(box.width, box.height, 1);

    // Hand the photo over from the DOM image on the first drawn frame.
    if (!document.documentElement.hasAttribute("data-v4-gl")) {
      document.documentElement.setAttribute("data-v4-gl", "");
      useV4.getState().finishTask("scene");
    }

    const dt = Math.min(delta, 0.05);
    const live = useV4.getState().intro === "live";
    if (live) m.reveal = Math.min(1, m.reveal + dt / (m.calm ? 0.4 : 1.6));

    const p = v4Signal.pointer;
    const u = ((p.x * stageState.view.x) / 2 - box.x) / box.width + 0.5;
    const v = ((p.y * stageState.view.y) / 2 - box.y) / box.height + 0.5;
    const inside = p.active && u > -0.1 && u < 1.1 && v > -0.1 && v < 1.1;
    m.hover +=
      ((inside && !m.calm ? 1 : 0) - m.hover) * (1 - Math.exp(-dt * 4));
    m.last.copy(m.mouse);
    m.mouse.lerp(target.set(u, v), 1 - Math.exp(-dt * 10));
    const speed = m.last.distanceTo(m.mouse) / Math.max(dt, 1e-3);
    m.velocity += (Math.min(speed * 0.35, 1) - m.velocity) * 0.12;

    const u_ = material.uniforms;
    u_.uMouse.value.copy(m.mouse);
    u_.uHover.value = m.hover;
    u_.uVelocity.value = m.calm ? 0 : m.velocity;
    u_.uReveal.value = 1 - Math.pow(1 - m.reveal, 3);
    u_.uTime.value = state.clock.elapsedTime;
    u_.uScroll.value = m.calm
      ? 0
      : Math.min(Math.abs(v4Signal.velocity) / 40, 1);
  });

  return <mesh ref={mesh} geometry={geometry} material={material} />;
}
