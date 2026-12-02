import { useSiteStore } from "@/store/useSiteStore";
import { playTabLeave, playTabReturn } from "./audio";
import { isTheme, themes } from "./themes";

const frameInterval = 100;
const lost = "⚠ SIGNAL LOST";
const restored = "👁 SIGNAL RESTORED";
const background = "#050607";

type EyeMode = "open" | "wide" | "narrow" | "slit" | "closed" | "crossed";

const shapes = {
  open: [4, 7, 10, 12, 12, 12, 12, 10, 7, 4],
  wide: [4, 7, 9, 11, 12, 12, 12, 12, 11, 9, 7, 4],
  narrow: [5, 8, 12, 12, 8, 5],
  slit: [7, 12, 12, 7],
} as const;

function drawEye(
  context: CanvasRenderingContext2D,
  mode: EyeMode,
  accent: string,
  x: number,
  y: number,
) {
  context.fillStyle = background;
  context.fillRect(0, 0, 16, 16);
  context.fillStyle = accent;

  if (mode === "closed") {
    context.fillRect(3, 8, 10, 1);
    context.fillRect(2, 7, 1, 1);
    context.fillRect(13, 7, 1, 1);
    return;
  }

  const rows = shapes[mode === "crossed" ? "open" : mode];
  const top = (16 - rows.length) / 2;
  for (const [row, width] of rows.entries()) {
    context.fillRect(Math.floor((16 - width) / 2), top + row, width, 1);
  }

  context.fillStyle = background;
  if (mode === "crossed") {
    for (let step = 0; step < 5; step++) {
      context.fillRect(5 + step, 5 + step, 2, 1);
      context.fillRect(9 - step, 5 + step, 2, 1);
    }
  } else {
    const height = mode === "slit" ? 2 : mode === "narrow" ? 3 : 4;
    const pupilTop = 8 - Math.ceil(height / 2) + (height === 4 ? y : 0);
    context.fillRect(6 + x, pupilTop, 4, height);
    if (height === 4) {
      context.fillStyle = "#f5feff";
      context.fillRect(8 + x, pupilTop, 1, 1);
    }
  }
}

function faviconSurface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.scale(size / 16, size / 16);
  const link = document.createElement("link");
  link.rel = "icon";
  link.type = "image/png";
  link.sizes.add(`${size}x${size}`);
  return { canvas, context, link };
}

type DestructEye = "warning" | "crossed";

export function setDestructEye(mode?: DestructEye) {
  if (mode) document.documentElement.dataset.destructEye = mode;
  else delete document.documentElement.dataset.destructEye;
}

const awayLines = ["where did you go.", "again?", "fine. leave."] as const;
const restoreDuration = 2000;

export function startEyeFavicon(showLine: (text: string) => void) {
  const small = faviconSurface(32);
  const large = faviconSurface(64);
  if (!small || !large) return;
  const surfaces = [small, large];
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => motion.matches || root.hasAttribute("data-no-flash");
  let title = document.title;
  let titleOverride: string | undefined;
  let restoreTitle: number | undefined;
  let hiddenAt: number | undefined;
  let leaveEligible = false;
  let returns = 0;
  try {
    const saved = Number(sessionStorage.getItem("signal-tab-returns"));
    if (Number.isInteger(saved) && saved >= 0) returns = Math.min(saved, 3);
  } catch {}
  let restoreEye: number | undefined;
  let blinkTimer: number | undefined;
  let paintTimer: number | undefined;
  let blink: EyeMode = "open";
  let returnWide = false;
  let lastPaint = -Infinity;
  let previous = "";
  let x = 0;
  let y = 0;

  function paint() {
    paintTimer = undefined;
    const phase = root.dataset.destructEye;
    const currentTheme = root.dataset.theme ?? null;
    const accent = phase
      ? themes.blood.phosphor
      : themes[isTheme(currentTheme) ? currentTheme : "ice"].phosphor;
    const mode: EyeMode = document.hidden
      ? "closed"
      : phase === "crossed"
        ? "crossed"
        : phase === "warning" || returnWide
          ? "wide"
          : blink;
    const tracksPointer = !calm() && !phase && mode !== "closed" && !returnWide;
    const pupilX = tracksPointer ? x : 0;
    const pupilY =
      tracksPointer && (mode === "open" || mode === "wide") ? y : 0;
    const key = [mode, accent, pupilX, pupilY].join("/");
    if (key === previous) return;
    for (const { canvas, context, link } of surfaces) {
      drawEye(context, mode, accent, pupilX, pupilY);
      link.href = canvas.toDataURL("image/png");
      if (!link.isConnected) document.head.append(link);
    }
    previous = key;
    lastPaint = performance.now();
  }

  function requestPaint() {
    if (paintTimer !== undefined) return;
    const wait = lastPaint + frameInterval - performance.now();
    if (wait <= 0) paint();
    else paintTimer = window.setTimeout(paint, Math.ceil(wait));
  }

  function scheduleBlink() {
    clearTimeout(blinkTimer);
    blink = "open";
    if (document.hidden || calm()) return;
    const frames: EyeMode[] = [
      "narrow",
      "slit",
      "closed",
      "slit",
      "narrow",
      "open",
    ];
    let frame = 0;
    function advance() {
      blink = frames[frame++];
      requestPaint();
      if (frame < frames.length)
        blinkTimer = window.setTimeout(advance, frameInterval + 4);
      else scheduleBlink();
    }
    blinkTimer = window.setTimeout(advance, 3000 + Math.random() * 3000);
  }

  function point(event: PointerEvent) {
    if (document.hidden || calm() || event.pointerType === "touch") return;
    const nextX = Math.max(
      -1,
      Math.min(1, Math.round((event.clientX / innerWidth - 0.5) * 3)),
    );
    const nextY = Math.max(
      -1,
      Math.min(1, Math.round((event.clientY / innerHeight - 0.5) * 3)),
    );
    if (nextX === x && nextY === y) return;
    x = nextX;
    y = nextY;
    requestPaint();
  }

  function clearTitleOverride() {
    if (titleOverride && document.title === titleOverride)
      document.title = title;
    titleOverride = undefined;
  }

  function changeTitle(next: string) {
    if (!titleOverride || document.title !== titleOverride)
      title = document.title;
    titleOverride = next;
    document.title = next;
  }

  function canReact() {
    return (
      useSiteStore.getState().introState === "live" &&
      !root.hasAttribute("data-destruct-eye")
    );
  }

  function canPlayReaction() {
    return (
      !calm() &&
      Boolean(
        document.querySelector('[data-gpu-tier="high"], [data-gpu-tier="mid"]'),
      )
    );
  }

  function visibility() {
    if (document.hidden === (hiddenAt !== undefined)) return;
    clearTimeout(restoreTitle);
    clearTimeout(restoreEye);
    returnWide = !document.hidden;
    if (document.hidden) {
      hiddenAt = performance.now();
      leaveEligible = canReact();
      showLine("");
      changeTitle(lost);
      if (leaveEligible && canPlayReaction()) playTabLeave();
    } else {
      const eligible =
        leaveEligible &&
        performance.now() - (hiddenAt ?? Infinity) > 5000 &&
        canReact();
      hiddenAt = undefined;
      changeTitle(restored);
      if (eligible && canPlayReaction()) playTabReturn("tab-return");
      restoreEye = window.setTimeout(() => {
        returnWide = false;
        requestPaint();
      }, 1000);
      restoreTitle = window.setTimeout(() => {
        if (!eligible || !leaveEligible || !canReact()) {
          clearTitleOverride();
          return;
        }
        let pressed = false;
        try {
          pressed = Number(sessionStorage.getItem("signal-dnp")) > 0;
        } catch {}
        if (pressed) {
          showLine("I told you not to press it.");
          if (canPlayReaction()) playTabReturn("vo-told-you");
        } else {
          returns = Math.min(returns + 1, awayLines.length);
          try {
            sessionStorage.setItem("signal-tab-returns", String(returns));
          } catch {}
          showLine(awayLines[returns - 1]);
          if (canPlayReaction()) playTabReturn(`vo-where-${returns}`);
        }
        changeTitle("come back.");
        restoreTitle = window.setTimeout(() => {
          showLine("");
          clearTitleOverride();
        }, restoreDuration);
      }, restoreDuration);
    }
    scheduleBlink();
    requestPaint();
  }

  const attributes = new MutationObserver((changes) => {
    if (changes.some(({ attributeName }) => attributeName === "data-no-flash"))
      scheduleBlink();
    if (!canReact()) {
      leaveEligible = false;
      showLine("");
      if (titleOverride === "come back.") {
        clearTimeout(restoreTitle);
        clearTitleOverride();
      }
    }
    if (!document.hidden) requestPaint();
  });
  attributes.observe(root, {
    attributeFilter: ["data-theme", "data-destruct-eye", "data-no-flash"],
  });
  // App Router can replace the title during client-side navigation.
  const titles = new MutationObserver(() => {
    if (document.title && document.title !== titleOverride) {
      title = document.title;
      if (titleOverride) document.title = titleOverride;
    }
  });
  titles.observe(document.head, {
    childList: true,
    characterData: true,
    subtree: true,
  });

  function changeMotion() {
    scheduleBlink();
    if (!document.hidden) requestPaint();
  }

  window.addEventListener("pointermove", point, { passive: true });
  document.addEventListener("visibilitychange", visibility);
  motion.addEventListener("change", changeMotion);
  if (document.hidden) visibility();
  else {
    requestPaint();
    scheduleBlink();
  }

  return () => {
    attributes.disconnect();
    titles.disconnect();
    clearTimeout(restoreTitle);
    clearTimeout(restoreEye);
    clearTimeout(blinkTimer);
    clearTimeout(paintTimer);
    clearTitleOverride();
    for (const { link } of surfaces) link.remove();
    window.removeEventListener("pointermove", point);
    document.removeEventListener("visibilitychange", visibility);
    motion.removeEventListener("change", changeMotion);
  };
}
