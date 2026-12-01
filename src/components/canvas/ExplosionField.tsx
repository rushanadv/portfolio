"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  InstancedBufferAttribute,
  ShaderMaterial,
  Vector2,
  type InstancedMesh,
} from "three";
import { createGlyphAtlas } from "@/lib/glyphAtlas";
import { destructSignal } from "@/lib/selfDestruct";

const count = 60000;
function Glyphs() {
  const mesh = useRef<InstancedMesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          time: { value: -1 },
          atlas: { value: null },
          grid: { value: new Vector2() },
          first: { value: 0 },
          total: { value: 0 },
          aspect: { value: 1 },
        },
        vertexShader: `
      attribute vec3 seed;
      uniform float time,aspect;
      varying vec2 mark;
      varying float heat,life,code;
      void main(){
        float start=mix(3.6,6.6,step(.5,fract(seed.y*13.7)));
        float t=max(0.,time-start);
        float a=seed.x*6.2831853;
        vec2 ray=vec2(cos(a),sin(a));
        float dist=(.35+seed.y*(start>5.?2.8:1.9))*(1.-exp(-t*2.6));
        vec2 p=ray*dist;
        float ember=smoothstep(1.1,2.45,t);
        p=mix(p,p*.48+vec2(sin(seed.z*37.+t)*.08,(t-1.)*.2-.4),ember);
        heat=max(0.,1.-t*(.24+seed.y*.56));
        life=step(start,time)*mix(1.-smoothstep(.35,1.6+seed.z,t),.25*step(.94,seed.z)*max(0.,1.-t*.105),ember);
        float lengthwise=.0035+heat*.019*seed.y;
        p+=ray*position.y*lengthwise+vec2(ray.y,-ray.x)*position.x*.004;
        gl_Position=vec4(p.x/aspect,p.y,0.,1.);
        mark=uv; code=seed.z;
      }`,
        fragmentShader: `
      uniform sampler2D atlas;
      uniform vec2 grid;
      uniform float first,total;
      varying vec2 mark;
      varying float heat,life,code;
      void main(){
        float n=first+floor(code*total);
        vec2 slot=vec2(mod(n,grid.x),floor(n/grid.x));
        float ink=texture2D(atlas,(slot+vec2(mark.x,1.-mark.y))/grid).a;
        vec3 cool=mix(vec3(.85,.105,.025),vec3(1.,.64,.06),smoothstep(.18,.7,heat));
        gl_FragColor=vec4(mix(cool,vec3(1.,.98,.78),smoothstep(.72,1.,heat)),ink*life);
      }`,
      }),
    [],
  );
  useEffect(() => {
    const atlas = createGlyphAtlas("0123456789ABCDEF!@#%+*/[]");
    material.uniforms.atlas.value = atlas.texture;
    material.uniforms.grid.value.copy(atlas.grid);
    material.uniforms.first.value = atlas.rampLength;
    material.uniforms.total.value = atlas.codeLength;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++)
      seeds.set(
        [(i * 0.6180339) % 1, (i * 0.38742049) % 1, (i * 0.75487766) % 1],
        i * 3,
      );
    mesh.current?.geometry.setAttribute(
      "seed",
      new InstancedBufferAttribute(seeds, 3),
    );
    return () => {
      atlas.texture.dispose();
      material.dispose();
    };
  }, [material]);
  useFrame(({ size }) => {
    material.uniforms.time.value = destructSignal.age;
    material.uniforms.aspect.value = size.width / Math.max(1, size.height);
    if (mesh.current) mesh.current.visible = destructSignal.age >= 3.6;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, material, count]}
      visible={false}
      frustumCulled={false}
    >
      <planeGeometry args={[2, 2]} />
    </instancedMesh>
  );
}

export default function ExplosionField() {
  return (
    <Canvas dpr={1} gl={{ alpha: true, antialias: false }}>
      <Glyphs />
    </Canvas>
  );
}
