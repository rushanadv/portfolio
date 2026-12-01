import {
  Box3,
  Group,
  Mesh,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { AvatarAsset } from "@/lib/avatarAssets";

export type LoadedAvatar =
  | { kind: "glb"; object: Group }
  | {
      kind: "portrait";
      image: Texture;
      depth?: Texture;
      detail?: Texture;
      /** Depth (0..1, white = near) at a photo position given from the top-left corner. */
      sampleDepth?: (u: number, v: number) => number;
    };

function createDepthSampler(texture: Texture) {
  const source = texture.image as CanvasImageSource & {
    width: number;
    height: number;
  };
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.drawImage(source, 0, 0);
  const { data, width, height } = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return (u: number, v: number) => {
    const x = Math.min(width - 1, Math.max(0, Math.round(u * (width - 1))));
    const y = Math.min(height - 1, Math.max(0, Math.round(v * (height - 1))));
    return data[(y * width + x) * 4] / 255;
  };
}

export async function loadAvatar(asset: AvatarAsset): Promise<LoadedAvatar> {
  if (asset.kind === "glb") {
    const { scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(asset.url);
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    if (!Number.isFinite(size.y) || size.y < 0.001) {
      disposeAvatar({ kind: "glb", object: scene });
      throw new Error("Avatar GLB must contain a visible mesh.");
    }
    const scale = 3.15 / size.y;
    scene.position.sub(center);
    const object = new Group();
    object.add(scene);
    object.scale.setScalar(scale);
    return { kind: "glb", object };
  }

  const loader = new TextureLoader();
  if (!asset.depth) {
    const image = await loader.loadAsync(asset.image);
    image.colorSpace = SRGBColorSpace;
    return { kind: "portrait", image };
  }
  const [image, depth] = await Promise.allSettled([
    loader.loadAsync(asset.image),
    loader.loadAsync(asset.depth),
  ]);
  if (image.status === "rejected" || depth.status === "rejected") {
    if (image.status === "fulfilled") image.value.dispose();
    if (depth.status === "fulfilled") depth.value.dispose();
    throw new Error("Avatar portrait and depth map must both load.");
  }
  image.value.colorSpace = SRGBColorSpace;
  // The detail map is optional: without it the portrait falls back to the photo's luminance.
  const detail = asset.detail
    ? await loader.loadAsync(asset.detail).catch(() => undefined)
    : undefined;
  return {
    kind: "portrait",
    image: image.value,
    depth: depth.value,
    detail,
    sampleDepth: createDepthSampler(depth.value),
  };
}

export function disposeAvatar(asset: LoadedAvatar) {
  if (asset.kind === "portrait") {
    asset.image.dispose();
    asset.depth?.dispose();
    asset.detail?.dispose();
    return;
  }
  asset.object.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of Array.isArray(node.material)
      ? node.material
      : [node.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
