export const themes = {
  ice: { label: "Ice", phosphor: "#6CF6FF", glow: "#1FA9C9" },
  amber: { label: "Amber", phosphor: "#FFA62B", glow: "#FF6A00" },
  acid: { label: "Acid", phosphor: "#C6FF3D", glow: "#5BD400" },
  blood: { label: "Blood", phosphor: "#FF2E4D", glow: "#A3001B" },
} as const;

export type Theme = keyof typeof themes;

export function isTheme(value: string | null): value is Theme {
  return value !== null && Object.hasOwn(themes, value);
}
