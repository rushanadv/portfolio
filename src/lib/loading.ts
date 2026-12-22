import { stage } from "./stage";

/** Real loading steps, and how much of the bar each one is worth. */
const weights = { app: 0.25, fonts: 0.15, engine: 0.3, face: 0.3 };
const done = new Set<keyof typeof weights>();

export function loaded(step: keyof typeof weights) {
  done.add(step);
}

export function loadProgress() {
  let total = 0;
  for (const step of done) total += weights[step];
  return total;
}

/** The curtain lifts: the characters start gathering into the face. */
export function reveal() {
  document.documentElement.classList.remove("loading");
  if (!stage.entered) stage.formTarget = 0.74;
}
