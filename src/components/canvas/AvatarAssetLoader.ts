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
      kind: "depth";
      image: Awaited<ReturnType<TextureLoader["loadAsync"]>>;
      depth: Awaited<ReturnType<TextureLoader["loadAsync"]>>;
    };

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
  return { kind: "depth", image: image.value, depth: depth.value };
}

export function disposeAvatar(asset: LoadedAvatar) {
  if (asset.kind === "depth") {
    asset.image.dispose();
    asset.depth.dispose();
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
