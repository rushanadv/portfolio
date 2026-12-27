/**
 * Keeps a canvas at 60 frames a second. When frames run late it tries drawing
 * with fewer pixels, and keeps that only if it helped: browsers also cap the
 * frame rate to save battery, and then a blurry picture would gain nothing.
 */
export function keepPace(sharpen: (sharp: boolean) => void, wait = 4000) {
  let pace = 16;
  let before = 0;
  let judgeAt = performance.now() + wait;
  let settled = false;
  return (deltaMs: number) => {
    if (settled) return;
    // One long frame is something loading. Only a row of them is a slow machine.
    pace += (Math.min(deltaMs, 34) - pace) * 0.025;
    const now = performance.now();
    if (now < judgeAt) return;
    if (before) {
      settled = true;
      if (pace > before * 0.88) sharpen(true);
    } else if (pace > 19) {
      before = pace;
      judgeAt = now + 3000;
      sharpen(false);
    }
  };
}
