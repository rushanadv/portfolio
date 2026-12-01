import { statSync } from "node:fs";
import { join } from "node:path";
import { site } from "@/content/site";
import type { AvatarAsset } from "./avatarAssets";

export function findAvatarAssets(): AvatarAsset[] {
  const { model, image, depth } = site.avatar;
  const exists = (url: string) =>
    Boolean(url) &&
    statSync(join(process.cwd(), "public", url), {
      throwIfNoEntry: false,
    })?.isFile();
  const assets: AvatarAsset[] = [];
  if (exists(model)) assets.push({ kind: "glb", url: model });
  if (exists(image) && exists(depth))
    assets.push({ kind: "depth", image, depth });
  return assets;
}
