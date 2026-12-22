import { site } from "@/content/site";
import { portraitTransition } from "@/lib/portraitTransition";
import { editProgress } from "@/lib/selectCutPaste";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  MathUtils,
  Matrix4,
  Raycaster,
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
  uniform float displacement, shear, partAmount;
  uniform vec2 partPoint;
  varying vec2 vUv;

  void main() {
    vUv = crop.xy + uv * crop.zw;
    // Background texels sit at the silhouette's floor depth so edges never stretch into walls.
    float depth = max(texture2D(depthMap, vUv).r, ${DEPTH_FLOOR.toFixed(2)});
    vec3 displaced = position;
    displaced.z += (depth - ${DEPTH_CENTER.toFixed(2)}) * displacement;
    vec2 away = displaced.xy - partPoint;
    float push = (1.0 - smoothstep(0.0, 0.35, length(away))) * partAmount;
    displaced.xy += away * push * 0.15;
    displaced.z += push * 0.06;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    float row = floor((clip.y / clip.w * 0.5 + 0.5) * 65.0);
    clip.x += shear * (mod(row, 2.0) * 2.0 - 1.0) * (0.035 + 0.07 * fract(row * 0.618)) * clip.w;
    gl_Position = clip;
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
  uniform float handoff, selectRow, shear;
  uniform vec4 eyePhoto;
  uniform vec3 selectAccent;
  varying vec2 vUv;

  void main() {
    float depth = texture2D(depthMap, vUv).r;
    // Ordered 4×4 Bayer threshold in screen space.
    vec2 pixel = mod(floor(gl_FragCoord.xy), 4.0);
    vec2 low = mod(pixel, 2.0);
    vec2 high = floor(pixel * 0.5);
    float bayer = 4.0 * (2.0 * low.x + 3.0 * low.y - 4.0 * low.x * low.y)
      + 2.0 * high.x + 3.0 * high.y - 4.0 * high.x * high.y;
    if (smoothstep(0.07, 0.16, depth) < (bayer + 0.5) / 16.0) discard;

    float base = sqrt(dot(texture2D(photoMap, vUv).rgb, vec3(0.2126, 0.7152, 0.0722)));
    vec2 mouth = (eyePhoto.xy + eyePhoto.zw) * 0.5 - vec2(0.0, 0.20);
    float feature = 1.0 - smoothstep(0.025, 0.13, min(distance(vUv, mouth),
      min(distance(vUv, eyePhoto.xy), distance(vUv, eyePhoto.zw))));
    float detail = hasDetail > 0.5 ? mix(base, texture2D(detailMap, vUv).r, 0.56 + 0.42 * feature) : base;

    // Surface normal from the depth map, so a light that follows the cursor reshades the face.
    float dx = texture2D(depthMap, vUv + vec2(texel.x, 0.0)).r - depth;
    float dy = texture2D(depthMap, vUv + vec2(0.0, texel.y)).r - depth;
    vec3 normal = normalize(vec3(-dx * normalStrength, -dy * normalStrength, 1.0));
    vec3 light = normalize(lightDir);
    float diffuse = max(dot(normal, light), 0.0);
    float key = max(dot(normal, vec3(-0.42, 0.46, 0.78)), 0.0);
    float shade = mix(1.0, 0.29 + 0.79 * diffuse + 0.21 * key, lightAmount);

    // Rim light on the edges that face the light: makes the silhouette catch as the head turns.
    vec2 sideways = normal.xy;
    float facing = max(dot(normalize(sideways + 1e-4), normalize(light.xy + 1e-4)), 0.0);
    float rim = pow(clamp(length(sideways), 0.0, 1.0), 1.6) * facing * rimAmount;

    float value = detail * shade + rim;

    // Slow scan band sweeping down the face.
    float y = (vUv.y - crop.y) / crop.w;
    float band = 1.06 - 1.12 * clamp(time, 0.0, 1.0);
    value += exp(-pow((y - band) * 32.0, 2.0)) * scanAmount * (0.25 + detail);

    // Fade the shoulders into the glyph field.
    value *= smoothstep(0.0, 0.22, y);

    // The ASCII pass applies a square root, so square here to keep the map's contrast.
    float line = floor((1.-y)*75.)/75.;
    float selected = step(line,selectRow + sin(line*31.)*.008) * step(0.,selectRow);
    value *= mix(1.0, smoothstep(shear - 0.16, shear + 0.12, y), shear);
    vec3 source = vec3(min(0.68, value * value * gain));
    // A chroma marker preserves luminance for the ASCII pass while marking selected rows.
    gl_FragColor = vec4(mix(source,vec3(.86+source.r*.15,.01,.76+selectAccent.b*.16),selected),1.0-handoff);
  }
`;

export function PortraitMesh({
  asset,
  look,
  pointerInside,
  handoff,
}: {
  asset: PortraitAsset;
  look: Vector2;
  pointerInside: { current: boolean };
  handoff?: () => number;
}) {
  const mesh = useRef<Mesh>(null);
  const inverse = useMemo(() => new Quaternion(), []);
  const interaction = useMemo(
    () => ({
      target: new Vector3(),
      worldToLocal: new Matrix4(),
      raycaster: new Raycaster(),
      clock: 0,
      scanStart: 7 + Math.random() * 5,
    }),
    [],
  );
  const material = useMemo(() => {
    const image = asset.depth?.image as { width?: number } | undefined;
    const step = 3 / Math.max(256, image?.width ?? 1024);
    const [left, right] = site.avatar.eyeUv ?? [
      [0.42, 0.4],
      [0.59, 0.4],
    ];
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
        eyePhoto: {
          value: new Vector4(left[0], 1 - left[1], right[0], 1 - right[1]),
        },
        partPoint: { value: new Vector2() },
        partAmount: { value: 0 },
        shear: { value: 0 },
        normalStrength: { value: 19 },
        lightAmount: { value: 0.72 },
        rimAmount: { value: 0.37 },
        gain: { value: 0.81 },
        time: { value: 0 },
        handoff: { value: 0 },
        selectRow: { value: -1 },
        selectAccent: { value: new Color() },
        scanAmount: { value: 0 },
      },
      toneMapped: false,
      transparent: true,
    });
  }, [asset]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera, size }, dt) => {
    if (!mesh.current) return;
    const { lightDir, time } = material.uniforms;
    const p = editProgress();
    const state = useSiteStore.getState();
    const live = state.introState === "live" && !state.noFlash;
    const step = Math.min(dt, 0.05);
    if (live && p < 0.15) interaction.clock += step;
    const scan = interaction.clock - interaction.scanStart;
    if (scan > 0.45)
      interaction.scanStart = interaction.clock + 7 + Math.random() * 5;
    time.value = scan / 0.45;
    material.uniforms.scanAmount.value =
      live && p < 0.15 && scan >= 0 && scan <= 0.45 ? 0.16 : 0;
    material.uniforms.shear.value = live
      ? MathUtils.smoothstep(portraitTransition.progress, 0.15, 0.6)
      : 0;
    let part = 0;
    const pointer = pointerInside.current && size.width > 760 && live;
    if (pointer && p < 0.15) {
      mesh.current.updateWorldMatrix(true, false);
      interaction.worldToLocal.copy(mesh.current.matrixWorld).invert();
      interaction.raycaster.setFromCamera(look, camera);
      const ray = interaction.raycaster.ray.applyMatrix4(
        interaction.worldToLocal,
      );
      const distance = (0.12 - ray.origin.z) / ray.direction.z;
      if (Number.isFinite(distance) && distance > 0) {
        ray.at(distance, interaction.target);
        const { x, y } = interaction.target;
        if (
          Math.abs(x) < PORTRAIT_WIDTH / 2 &&
          Math.abs(y) < PORTRAIT_HEIGHT / 2
        ) {
          material.uniforms.partPoint.value.set(x, y);
          part = 1;
        }
      }
    }
    material.uniforms.partAmount.value = MathUtils.damp(
      material.uniforms.partAmount.value,
      part,
      14,
      step,
    );
    material.uniforms.selectRow.value =
      p > 0.1 ? Math.min(1, (p - 0.1) / 0.25) : -1;
    material.uniforms.selectAccent.value.set(
      themes[useSiteStore.getState().theme].phosphor,
    );
    material.uniforms.handoff.value = handoff?.() ?? 0;
    mesh.current.visible = material.uniforms.handoff.value < 0.999;
    // Light comes from where the cursor is, expressed in the mesh's own frame.
    mesh.current.getWorldQuaternion(inverse).invert();
    const orbit = (interaction.clock * Math.PI) / 6;
    interaction.target
      .set(
        pointer ? look.x * 1.3 : Math.cos(orbit) * 0.22 - 0.16,
        pointer ? look.y * 0.85 + 0.23 : Math.sin(orbit) * 0.18 + 0.32,
        1,
      )
      .normalize()
      .applyQuaternion(inverse);
    (lightDir.value as Vector3).lerp(
      interaction.target,
      1 - Math.exp(-8.3 * step),
    );
  });

  return (
    <mesh ref={mesh} material={material}>
      <planeGeometry args={[PORTRAIT_WIDTH, PORTRAIT_HEIGHT, 256, 256]} />
    </mesh>
  );
}
