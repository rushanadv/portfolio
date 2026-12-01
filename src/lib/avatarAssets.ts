export type AvatarAsset =
  | { kind: "glb"; url: string }
  | {
      kind: "depth";
      image: string;
      depth: string;
    };
