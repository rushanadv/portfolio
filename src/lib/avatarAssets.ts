export type AvatarAsset =
  | { kind: "glb"; url: string }
  | {
      kind: "portrait";
      image: string;
      depth?: string;
      /** Contrast-boosted grayscale face map tuned for glyph rendering. */
      detail?: string;
    };
