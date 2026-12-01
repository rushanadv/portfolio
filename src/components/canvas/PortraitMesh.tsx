import { contourEase, portraitTransition } from "@/lib/portraitTransition";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Quaternion,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Mesh,
} from "three";
import type { LoadedAvatar } from "./AvatarAssetLoader";

type PortraitAsset = Extract<LoadedAvatar, { kind: "portrait" }>;

/** Part of the photo that becomes the bust: [left, top, right, bottom] as fractions from the top-left. */
export const PORTRAIT_CROP = [0.12, 0.05, 0.88, 0.9] as const;
export const PORTRAIT_HEIGHT = 3.1;
export const PORTRAIT_DISPLACEMENT = 1.05;
const DEPTH_CENTER = 0.55;
const DEPTH_FLOOR = 0.12;

const cropWidth = PORTRAIT_CROP[2] - PORTRAIT_CROP[0];
const cropHeight = PORTRAIT_CROP[3] - PORTRAIT_CROP[1];
export const PORTRAIT_WIDTH = (PORTRAIT_HEIGHT * cropWidth) / cropHeight;

/** Maps a photo position (fractions from the top-left) and its depth onto the displaced bust surface. */
export function portraitPoint(
  u: number,
  v: number,
  depth: number,
): [number, number, number] {
  return [
    ((u - PORTRAIT_CROP[0]) / cropWidth - 0.5) * PORTRAIT_WIDTH,
    (0.5 - (v - PORTRAIT_CROP[1]) / cropHeight) * PORTRAIT_HEIGHT,
    (Math.max(depth, DEPTH_FLOOR) - DEPTH_CENTER) * PORTRAIT_DISPLACEMENT,
  ];
}

const vertexShader = /* glsl */ `
  uniform sampler2D depthMap;
  uniform vec4 crop;
  uniform float displacement;
  uniform float slices, spread, tilt, assembly;
  varying vec2 vUv;

  void main() {
    vUv = crop.xy + uv * crop.zw;
    // Background texels sit at the silhouette's floor depth so edges never stretch into walls.
    float depth = max(texture2D(depthMap, vUv).r, ${DEPTH_FLOOR.toFixed(2)});
    vec3 displaced = position;
    displaced.z += (depth - ${DEPTH_CENTER.toFixed(2)}) * displacement;
    displaced.z += (floor(depth * slices) - slices * .45) * spread;
    displaced.z *= mix(1.0, .35, tilt);
    float angle = tilt * 1.396;
    displaced.yz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * displaced.yz;
    displaced.y += (1.0 - assembly) * (2.3 + depth * 2.2);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D depthMap;
  uniform sampler2D detailMap;
  uniform sampler2D photoMap;
  uniform float hasDetail;
  uniform vec4 crop;
  uniform vec3 lightDir;
  uniform vec2 texel;
  uniform float normalStrength;
  uniform float lightAmount;
  uniform float rimAmount;
  uniform float gain;
  uniform float time;
  uniform float scanAmount;
  uniform float terrainFade, slices, spread, tilt, assembly;
  varying vec2 vUv;

  void main() {
    float depth = texture2D(depthMap, vUv).r;
    if (depth < 0.07) discard;

    float detail = hasDetail > 0.5
      ? texture2D(detailMap, vUv).r
      : sqrt(dot(texture2D(photoMap, vUv).rgb, vec3(0.2126, 0.7152, 0.0722)));

    // Surface normal from the depth map, so a light that follows the cursor reshades the face.
    float dx = texture2D(depthMap, vUv + vec2(texel.x, 0.0)).r - texture2D(depthMap, vUv - vec2(texel.x, 0.0)).r;
    float dy = texture2D(depthMap, vUv + vec2(0.0, texel.y)).r - texture2D(depthMap, vUv - vec2(0.0, texel.y)).r;
    vec3 normal = normalize(vec3(-dx * normalStrength, -dy * normalStrength, 1.0));
    vec3 light = normalize(lightDir);
    float diffuse = max(dot(normal, light), 0.0);
    float shade = mix(1.0, 0.22 + 1.08 * diffuse, lightAmount);

    // Rim light on the edges that face the light: makes the silhouette catch as the head turns.
    vec2 sideways = normal.xy;
    float facing = max(dot(normalize(sideways + 1e-4), normalize(light.xy + 1e-4)), 0.0);
    float rim = pow(clamp(length(sideways), 0.0, 1.0), 1.6) * facing * rimAmount;

    float edge = 1.0 - smoothstep(0.02, max(.09, fwidth(depth * slices) * 1.3), abs(fract(depth*slices + .5)-.5));
    float value = detail * shade + rim + edge * smoothstep(.001,.083,spread) * .62;

    // Slow scan band sweeping down the face.
    float y = (vUv.y - crop.y) / crop.w;
    float band = fract(-time * 0.11);
    value += exp(-pow((y - band * 1.4 + 0.2) * 16.0, 2.0)) * scanAmount * (0.25 + detail);

    // Fade the shoulders into the glyph field.
    value *= smoothstep(0.0, 0.22, y);

    // The ASCII pass applies a square root, so square here to keep the map's contrast.
    gl_FragColor = vec4(vec3(value * value * gain), terrainFade * mix(1.0,smoothstep(0.,.28,y),tilt) * smoothstep(0.,.22,assembly));
  }
`;

export function PortraitMesh({
  asset,
  look,
}: {
  asset: PortraitAsset;
  look: Vector2;
}) {
  const mesh = useRef<Mesh>(null);
  const inverse = useMemo(() => new Quaternion(), []);
  const material = useMemo(() => {
    const image = asset.depth?.image as { width?: number } | undefined;
    const step = 3 / Math.max(256, image?.width ?? 1024);
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        depthMap: { value: asset.depth ?? null },
        detailMap: { value: asset.detail ?? asset.image },
        photoMap: { value: asset.image },
        hasDetail: { value: asset.detail ? 1 : 0 },
        crop: {
          value: new Vector4(
            PORTRAIT_CROP[0],
            1 - PORTRAIT_CROP[3],
            cropWidth,
            cropHeight,
          ),
        },
        displacement: { value: PORTRAIT_DISPLACEMENT },
        lightDir: { value: new Vector3(0, 0.3, 1) },
        texel: { value: new Vector2(step, step) },
        normalStrength: { value: 9 },
        lightAmount: { value: 0.62 },
        rimAmount: { value: 0.55 },
        gain: { value: 0.62 },
        time: { value: 0 },
        terrainFade: { value: 1 },
        slices: { value: 18 },
        spread: { value: 0 },
        tilt: { value: 0 },
        assembly: { value: 1 },
        scanAmount: { value: 0.35 },
      },
      toneMapped: false,
      transparent: true,
    });
  }, [asset]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const { lightDir, time } = material.uniforms;
    const p = portraitTransition.enabled ? portraitTransition.progress : 0;
    const terrain = portraitTransition.terrain && Boolean(asset.depth);
    const turn = terrain ? contourEase(p, 0.4, 0.65) : 0;
    time.value = p > 0 && p < 1 ? p * 10 : clock.elapsedTime;
    material.uniforms.spread.value = asset.depth
      ? 0.125 * contourEase(p, 0.12, 0.4)
      : 0;
    material.uniforms.tilt.value = turn;
    material.uniforms.assembly.value = portraitTransition.assembly;
    material.uniforms.terrainFade.value =
      1 - (terrain ? contourEase(p, 0.9, 1) : contourEase(p, 0.4, 0.68));
    mesh.current.visible = material.uniforms.terrainFade.value > 0.001;
    // Light comes from where the cursor is, expressed in the mesh's own frame.
    mesh.current.getWorldQuaternion(inverse).invert();
    (lightDir.value as Vector3)
      .set(
        look.x * 1.5 * (1 - turn) + Math.cos(p * 12) * turn,
        (look.y * 1.1 + 0.25) * (1 - turn) + turn,
        1,
      )
      .normalize()
      .applyQuaternion(inverse);
  });

  return (
    <mesh ref={mesh} material={material}>
      <planeGeometry args={[PORTRAIT_WIDTH, PORTRAIT_HEIGHT, 256, 256]} />
    </mesh>
  );
}
