import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, ShaderMaterial, type Mesh } from "three";
import { portraitTransition } from "@/lib/portraitTransition";
import { workSignal } from "@/lib/workSignal";
import { scrollSignal } from "@/lib/lenis";
import { sectionFragment, sectionVertex } from "@/shaders/portfolioGlyphs";
import { useSiteStore } from "@/store/useSiteStore";

export function PortfolioGlyphField({
  signalOpacity,
}: {
  signalOpacity: { current: number };
}) {
  const mesh = useRef<Mesh>(null);
  const mobile = useThree((state) => state.size.width <= 760);
  const uniforms = useMemo(
    () => ({
      uSection: { value: 0 },
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uMobile: { value: 0 },
      uDim: { value: 0 },
    }),
    [],
  );
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms,
        vertexShader: sectionVertex,
        fragmentShader: sectionFragment,
        depthTest: false,
        depthWrite: false,
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, dt) => {
    const { introState, activeSection, terrainActive } =
      useSiteStore.getState();
    const live = introState === "live";
    uniforms.uSection.value = MathUtils.damp(
      uniforms.uSection.value,
      live ? scrollSignal.section : 0,
      6,
      dt,
    );
    uniforms.uVelocity.value = Math.abs(portraitTransition.velocity);
    uniforms.uMobile.value = Number(mobile);
    uniforms.uDim.value = MathUtils.damp(
      uniforms.uDim.value,
      signalOpacity.current * 0.35,
      8,
      dt,
    );
    uniforms.uTime.value +=
      dt * (1 + Math.abs(portraitTransition.velocity) * 3);
    if (mesh.current)
      mesh.current.visible =
        live &&
        !terrainActive &&
        activeSection !== "stack" &&
        workSignal.index < 0 &&
        (workSignal.tunnel === 0 || workSignal.tunnel > 0.93) &&
        uniforms.uSection.value > 0.62;
  });

  return (
    <mesh material={material} ref={mesh} frustumCulled={false} renderOrder={-2}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
