import { cutAt, editProgress } from "@/lib/selectCutPaste";
import { portraitTransition } from "@/lib/portraitTransition";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  InstancedBufferAttribute,
  MathUtils,
  ShaderMaterial,
  Object3D,
  type Texture,
  type InstancedMesh,
} from "three";
import { createGlyphAtlas } from "@/lib/glyphAtlas";
import { workSignal } from "@/lib/workSignal";
import { tunnelFragment, tunnelVertex } from "@/shaders/tunnel";
import { useSiteStore } from "@/store/useSiteStore";

const random = (i: number) =>
  MathUtils.euclideanModulo(Math.sin(i * 127.1 + 8.345) * 43758.545, 1);
export function GlyphTunnel({ light }: { light: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const compact = useThree((state) => state.size.width <= 760);
  const count = light ? 520 : 1150;
  const uniforms = useMemo(
    () => ({
      atlas: { value: null as Texture | null },
      atlasGrid: { value: [16, 3] },
      atlasInset: { value: [0.5 / 32, 0.5 / 48] },
      totalGlyphs: { value: 0 },
      firstGlyph: { value: 0 },
      progress: { value: 0 },
      elapsed: { value: 0 },
    }),
    [],
  );
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms,
        vertexShader: tunnelVertex,
        fragmentShader: tunnelFragment,
        transparent: true,
        depthWrite: false,
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    const node = mesh.current;
    if (!node) return;
    const marker = new Object3D();
    const seeds = new Float32Array(count * 3);
    const emitterCount = Math.floor(count * 0.23);
    for (let i = 0; i < count; i++) {
      const r = random(i);
      const s = random(i + 241);
      const t = random(i + 911);
      const emitter = i < emitterCount;
      const angle = s * Math.PI * 2;
      const radius = 1.54 + t * 0.58;
      const size = 0.16 + t * 0.18;
      if (emitter) {
        marker.position.set(
          (compact ? 0 : 1.4) + Math.cos(angle) * Math.sqrt(r) * 0.7,
          (compact ? 0.6 : 0.1) + Math.sin(angle) * Math.sqrt(r) * 1.16,
          -0.2 + t * 2.3,
        );
        marker.scale.set(size * 0.58, size * 0.83, 1);
      } else {
        marker.position.set(
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          5.5 - r * 41.0,
        );
        marker.scale.set(size * 0.77, size * 1.31, 1);
      }
      marker.rotation.z = (s - 0.5) * 0.23;
      marker.updateMatrix();
      node.setMatrixAt(i, marker.matrix);
      seeds.set([r, s, Number(emitter)], i * 3);
    }
    node.geometry.setAttribute("seed", new InstancedBufferAttribute(seeds, 3));
    node.instanceMatrix.needsUpdate = true;
  }, [compact, count]);

  useLayoutEffect(() => {
    const atlas = createGlyphAtlas("0123456789ABCDEF[]{}<>/+*");
    uniforms.atlas.value = atlas.texture;
    uniforms.atlasGrid.value = atlas.grid.toArray();
    uniforms.atlasInset.value = atlas.inset.toArray();
    uniforms.totalGlyphs.value = atlas.codeLength;
    uniforms.firstGlyph.value = atlas.rampLength;
    return () => atlas.texture.dispose();
  }, [uniforms]);

  useFrame(({ camera, clock }) => {
    const progress =
      useSiteStore.getState().introState === "live" ? workSignal.tunnel : 0;
    const active = progress > 0.002 && progress < 0.96;
    if (mesh.current) mesh.current.visible = active;
    const drive = MathUtils.smoothstep(progress, 0.13, 0.85);
    const reset = 1 - MathUtils.smoothstep(progress, 0.86, 1);
    camera.position.z = 6.65 - drive * reset * 24;
    camera.position.x = Math.sin(progress * Math.PI * 2) * 0.54 * drive * reset;
    camera.rotation.z = Math.sin(progress * Math.PI * 2) * 0.12 * drive * reset;
    const shake = portraitTransition.enabled
      ? Math.max(
          0,
          1 - (performance.now() - portraitTransition.landingAt) / 270,
        )
      : 0;
    camera.position.x += Math.sin(clock.elapsedTime * 64) * shake * 0.025;
    camera.position.y = Math.cos(clock.elapsedTime * 55) * shake * 0.018;
    const edit = editProgress();
    const kick = Math.max(0, 1 - Math.abs(edit - cutAt) * 145);
    const orbit =
      MathUtils.smoothstep(edit, 0.45, 0.65) *
      (1 - MathUtils.smoothstep(edit, 0.74, 0.92));
    const rich = !light && edit > 0.001;
    if (rich) {
      camera.position.x += orbit * Math.sin(edit * 18) * 0.38 + kick * 0.07;
      camera.position.y += orbit * 0.24;
      camera.position.z -= orbit * 0.55;
      camera.rotation.z += orbit * 0.028;
    }
    camera.updateMatrixWorld();
    uniforms.progress.value = progress;
    uniforms.elapsed.value = clock.elapsedTime;
  }, -1);

  return (
    <instancedMesh
      ref={mesh}
      material={material}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  );
}
