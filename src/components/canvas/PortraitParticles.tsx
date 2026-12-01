import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  ShaderMaterial,
  Vector2,
  type Points,
} from "three";
import { createGlyphAtlas } from "@/lib/glyphAtlas";
import { portraitTransition } from "@/lib/portraitTransition";
import type { LoadedAvatar } from "./AvatarAssetLoader";
import { PORTRAIT_CROP, portraitPoint } from "./PortraitMesh";

export function PortraitParticles({
  asset,
  light,
}: {
  asset: Extract<LoadedAvatar, { kind: "portrait" }>;
  light: boolean;
}) {
  const node = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = light ? 112 : 224;
    const position = new Float32Array(count * count * 3);
    const data = new Float32Array(count * count * 4);
    const depth = asset.sampleDepth ?? (() => 0.55);
    const [left, top, right, bottom] = PORTRAIT_CROP;
    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        const i = y * count + x;
        const u = left + ((right - left) * x) / (count - 1);
        const v = top + ((bottom - top) * y) / (count - 1);
        const d = depth(u, v);
        position.set(portraitPoint(u, v, d), 3 * i);
        data.set(
          [u, 1 - v, d, (Math.imul(i + 17, 2654435761) >>> 0) / 4294967296],
          i * 4,
        );
      }
    }
    return new BufferGeometry()
      .setAttribute("position", new BufferAttribute(position, 3))
      .setAttribute("sampleInfo", new BufferAttribute(data, 4));
  }, [asset, light]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          atlas: { value: null },
          atlasGrid: { value: new Vector2() },
          glyphStart: { value: 0 },
          glyphCount: { value: 1 },
          detail: { value: asset.detail ?? asset.image },
          depthMap: { value: asset.depth ?? asset.image },
          hasDepth: { value: Number(Boolean(asset.depth)) },
          progress: { value: 0 },
          assembly: { value: 1 },
          destination: { value: new Vector2() },
          ratio: { value: 1 },
        },
        vertexShader: /* glsl */ `
      attribute vec4 sampleInfo;
      uniform float progress, assembly, ratio, hasDepth;
      uniform vec2 destination;
      uniform sampler2D detail, depthMap;
      varying float seed, light, alpha, stretch;
      void main() {
        seed = sampleInfo.w;
        vec2 uv = sampleInfo.xy;
        float d = sampleInfo.z;
        light = dot(texture2D(detail, uv).rgb, vec3(.23,.67,.10));
        float fire = smoothstep(.15,.56,progress);
        float spiral = smoothstep(.53,.83,progress);
        float land = smoothstep(.83,1.,progress);
        float enter = smoothstep(seed * .28,.93,assembly);
        float dx = texture2D(depthMap,uv+vec2(.005,0.)).r - texture2D(depthMap,uv-vec2(.005,0.)).r;
        float dy = texture2D(depthMap,uv+vec2(0.,.005)).r - texture2D(depthMap,uv-vec2(0.,.005)).r;
        vec3 normal = normalize(vec3(-dx*10.*hasDepth,-dy*10.*hasDepth,.35+d));
        vec3 p = position;
        float a = seed * 80. + fire*8.;
        p += fire * (normal * (1.1 + 6.*d) + vec3(cos(a),sin(a),cos(a*2.))*(.4+seed*2.));
        p += (1.-enter)*vec3((seed-.5)*3.,4.+seed*5.,cos(a));
        float angle = atan(p.y,p.x + .0001) + spiral*5.;
        float radius = 0.45+seed*2.;
        p = mix(p,vec3(cos(angle)*radius,sin(angle)*radius,-3.-seed*15.),spiral);
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(p,1.);
        vec2 end = destination + vec2((seed-.5)*.34, sin(seed*317.)*.037);
        gl_Position = mix(clip,vec4(end,0.,1.),land);
        gl_PointSize = ratio * mix(4.+seed*4., 13.+seed*9., spiral) * (1.-land*.68);
        stretch = spiral * (1.-land);
        float detach = smoothstep(.15,.178,progress);
        alpha = max(detach*(1.-smoothstep(.94,1.,progress)), (1.-smoothstep(.91,1.,assembly))) *
          mix(1.,smoothstep(.07,.18,d),hasDepth) * smoothstep(.035,.24,light);
      }`,
        fragmentShader: /* glsl */ `
      uniform sampler2D atlas;
      uniform vec2 atlasGrid;
      uniform float glyphStart, glyphCount;
      varying float seed, light, alpha, stretch;
      void main() {
        float index = glyphStart + floor(seed*glyphCount);
        vec2 tile = vec2(mod(index,atlasGrid.x),floor(index/atlasGrid.x));
        vec2 p = vec2((gl_PointCoord.x-.5)*(1.+2.*stretch)+.5,gl_PointCoord.y);
        if(p.x<0. || p.x>1.) discard;
        float ink = texture2D(atlas,(tile+mix(vec2(.06),vec2(.94),p))/atlasGrid).a;
        gl_FragColor = vec4(vec3(.35+light*1.9), ink*alpha);
      }`,
      }),
    [asset],
  );
  useEffect(() => {
    const atlas = createGlyphAtlas("0123456789[]{}ABCDEF/*");
    material.uniforms.atlas.value = atlas.texture;
    material.uniforms.atlasGrid.value.copy(atlas.grid);
    material.uniforms.glyphStart.value = atlas.rampLength;
    material.uniforms.glyphCount.value = atlas.codeLength;
    return () => {
      atlas.texture.dispose();
      material.dispose();
    };
  }, [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ gl }) => {
    if (!node.current) return;
    const { enabled, progress, assembly, targetX, targetY } =
      portraitTransition;
    node.current.visible =
      enabled && ((progress > 0.15 && progress < 1) || assembly < 1);
    material.uniforms.progress.value = progress;
    material.uniforms.assembly.value = assembly;
    material.uniforms.destination.value.set(targetX, targetY);
    material.uniforms.ratio.value = gl.getPixelRatio();
  });
  return (
    <points
      ref={node}
      geometry={geometry}
      material={material}
      visible={false}
      frustumCulled={false}
    />
  );
}
