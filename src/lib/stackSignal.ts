import type { StackCategory } from "@/content/site";

export const stackGroups: { id: StackCategory; label: string }[] = [
  { id: "frontend", label: "FRONTEND" },
  { id: "3d", label: "3D" },
  { id: "backend", label: "BACKEND" },
  { id: "tools", label: "TOOLS" },
];

export const stackSignal = {
  pointerX: 0,
  pointerY: 0,
  inside: false,
  down: false,
  category: null as StackCategory | null,
  pulseCategory: null as StackCategory | null,
  pulse: 0,
  tilt: 0,
  usesTilt: false,
};

export function selectStackGroup(category: StackCategory | null) {
  const last = stackSignal.category;
  stackSignal.category = category;
  if (category && category !== last) {
    stackSignal.pulseCategory = category;
    stackSignal.pulse += 1;
  }
}
