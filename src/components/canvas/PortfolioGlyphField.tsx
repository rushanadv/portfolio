import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Mesh } from "three";
import { scrollSignal } from "@/lib/lenis";
import { sectionFragment, sectionVertex } from "@/shaders/portfolioGlyphs";
import { useSiteStore } from "@/store/useSiteStore";

export function PortfolioGlyphField() {
  const mesh = useRef<Mesh>(null);
  const mobile = useThree((state) => state.size.width <= 760);
  const uniforms = useMemo(
    () => ({
      uSection: { value: 0 },
      uTime: { value: 0 },
      uMobile: { value: 0 },
    }),
    [],
  );
  useFrame(({ clock }, dt) => {
    const live = useSiteStore.getState().introState === "live";
    uniforms.uSection.value = MathUtils.damp(
      uniforms.uSection.value,
      live ? scrollSignal.section : 0,
      6,
      dt,
    );
    uniforms.uMobile.value = Number(mobile);
    uniforms.uTime.value = clock.elapsedTime;
    if (mesh.current)
      mesh.current.visible = live && uniforms.uSection.value > 0.62;
  });

  return (
    <mesh ref={mesh} frustumCulled={false} renderOrder={-2}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        vertexShader={sectionVertex}
        fragmentShader={sectionFragment}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
