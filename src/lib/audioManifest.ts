export interface AudioAsset {
  files: [string, string];
  duration: number;
  loop: boolean;
  volume: number;
  sprite?: [number, number][];
  subtitle?: string;
}

export interface AudioManifest {
  source: "elevenlabs" | "local";
  voice_id: string | null;
  sounds: Record<string, AudioAsset>;
}

export const soundtrackId = "soundtrack-standby";
export const legacySoundtrackId = "ambient-bed";
