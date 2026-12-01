import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  InstancedBufferAttribute,
  ShaderMaterial,
  Vector2,
  type InstancedMesh,
} from "three";
import { createGlyphAtlas } from "@/lib/glyphAtlas";
import { ignition } from "./ignitionTimeline";

export function HyperspaceGlyphs({ light }: { light: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const count = light ? 2200 : 4800;
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          travel: { value: 0 },
          atlas: { value: null },
          grid: { value: new Vector2() },
          start: { value: 0 },
          count: { value: 1 },
        },
        vertexShader: `
      attribute vec3 seed;
      uniform float travel;
      varying vec2 glyphUv;
      varying float index;
      varying float glow;
      void main() {
        float t = fract(seed.x + travel * 2.8);
        float a = seed.y * 6.283;
        vec2 ray = vec2(cos(a),sin(a)) * (.1 + seed.z * 1.3);
        vec2 p = ray * (.06 + pow(t,3.) * 1.7);
        float size = .003 + t * .02;
        vec2 radial = normalize(ray);
        p += radial * position.y * size * (1.+travel*8.) + vec2(-radial.y,radial.x) * position.x * size;
        gl_Position = vec4(p,1.-t,1.);
        glyphUv = uv;
        index = seed.z;
        glow = smoothstep(0.,.1,travel)*(1.-smoothstep(.94,1.,t))*(.2+t*1.6);
      }`,
        fragmentShader: `
      uniform sampler2D atlas;
      uniform vec2 grid;
      uniform float start, count;
      varying vec2 glyphUv;
      varying float index, glow;
      void main() {
        float id = start + floor(index*count);
        vec2 cell = vec2(mod(id,grid.x),floor(id/grid.x));
        float ink = texture2D(atlas,(cell+vec2(glyphUv.x,1.-glyphUv.y))/grid).a;
        if (ink < .18) discard;
        gl_FragColor = vec4(vec3(ink*glow),1.);
      }`,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => {
    const atlas = createGlyphAtlas("ABCDEF[]{}0123456789@");
    material.uniforms.atlas.value = atlas.texture;
    material.uniforms.grid.value.copy(atlas.grid);
    material.uniforms.start.value = atlas.rampLength;
    material.uniforms.count.value = atlas.codeLength;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++)
      seeds.set([i / count, (i * 0.6180339) % 1, (i * 0.3874204) % 1], i * 3);
    mesh.current?.geometry.setAttribute(
      "seed",
      new InstancedBufferAttribute(seeds, 3),
    );
    return () => {
      atlas.texture.dispose();
      material.dispose();
    };
  }, [count, material]);
  useFrame(() => {
    if (mesh.current)
      mesh.current.visible = ignition.active && ignition.travel > 0.001;
    material.uniforms.travel.value = ignition.travel;
  });
  return (
    <instancedMesh
      ref={mesh}
      visible={false}
      frustumCulled={false}
      args={[undefined, material, count]}
    >
      <planeGeometry args={[2, 2]} />
    </instancedMesh>
  );
}
