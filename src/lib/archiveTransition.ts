import { playSound } from "./audio";
import { gsap } from "./gsap";

export function openArchive(node: Element | null) {
  playSound("archive-open");
  if (
    !node ||
    matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches ||
    !document.documentElement.hasAttribute("data-portrait-transition")
  )
    return false;
  const frame = node.getBoundingClientRect();
  const wipe = document.createElement("div");
  wipe.className = "archive-wipe";
  document.body.append(wipe);
  gsap.fromTo(
    wipe,
    {
      left: frame.left,
      top: frame.top,
      width: frame.width,
      height: frame.height,
    },
    {
      left: 0,
      top: 0,
      width: innerWidth,
      height: innerHeight,
      duration: 0.32,
      ease: "expo.inOut",
      onComplete: () => {
        gsap.to(wipe, {
          opacity: 0,
          delay: 0.2,
          duration: 0.45,
          onComplete: () => wipe.remove(),
        });
      },
    },
  );
  return true;
}
