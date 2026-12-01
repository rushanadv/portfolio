import { portraitTransition } from "./portraitTransition";
import { playSound } from "./audio";

export const editSignal = { count: 0, supported: false };
export const cutAt = 0.395;

export function editProgress() {
  return editSignal.supported && portraitTransition.enabled
    ? portraitTransition.progress
    : 0;
}

export function createEditTimeline(root: HTMLElement) {
  const layer = document.createElement("div");
  layer.className = "edit-overlay";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML =
    '<span class="edit-caret">▍</span><span class="edit-status"></span><div class="edit-keys"><kbd>⌘</kbd><b>+</b><kbd></kbd></div><div class="edit-flash"></div>';
  root.append(layer);
  const status = layer.querySelector(".edit-status")!;
  const key = layer.querySelector("kbd:last-child")!;
  const format = new Intl.NumberFormat("en");
  let previous = 0;
  let lastTick = -Infinity;
  const sounds = [
    [cutAt, "face-cut"],
    [0.48, "face-vortex"],
    [0.87, "face-paste"],
  ] as const;
  return {
    update(p: number) {
      const rich = Boolean(document.querySelector('[data-gpu-tier="high"]'));
      const select = Math.max(0, Math.min(1, (p - 0.1) / 0.25));
      layer.dataset.stage =
        p <= 0.004 || p >= 0.98
          ? "idle"
          : p < 0.1
            ? "notice"
            : p < 0.35
              ? "select"
              : p < 0.45
                ? "cut"
                : p < 0.75
                  ? "vortex"
                  : "paste";
      layer.classList.toggle("edit-rich", rich);
      layer.style.setProperty(
        "--edit-press",
        String(
          p < 0.45
            ? Math.max(0, 1 - Math.abs(p - cutAt) * 28)
            : Math.max(0, 1 - Math.abs(p - 0.79) * 16),
        ),
      );
      layer.style.setProperty(
        "--edit-flash",
        String(rich ? Math.max(0, 1 - Math.abs(p - cutAt) * 185) * 0.57 : 0),
      );
      const count = format.format(
        Math.round(editSignal.count * (p < 0.35 ? select : 1)),
      );
      status.textContent =
        p < 0.1
          ? "INSERT MODE"
          : p < 0.35
            ? `${count} characters selected`
            : p < 0.75
              ? `clipboard: rushan.txt (${count} chars)`
              : "PASTING INTO ABOUT";
      key.textContent = p < 0.75 ? "X" : "V";
      if (
        p > previous &&
        p > 0.1 &&
        p < 0.35 &&
        performance.now() - lastTick > 95
      ) {
        playSound("key-tick");
        lastTick = performance.now();
      }
      for (const [at, id] of sounds)
        if (previous < at && p >= at && p - previous < 0.12) playSound(id);
      previous = p;
    },
    dispose() {
      layer.remove();
    },
  };
}
