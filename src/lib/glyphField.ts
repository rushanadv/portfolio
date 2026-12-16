type Home = { x: number; y: number };

export type GlyphShape = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  cell: number,
) => Home[];

type GlyphFieldOptions = {
  canvas: HTMLCanvasElement;
  sampleShape: GlyphShape;
  glyphs: string;
  color: string | (() => string);
  cell: number | ((width: number) => number);
  onSettle?: () => void;
  assembly?: { duration: number; stagger: number } | false;
  restOpacity?: number;
};

type Particle = Home & {
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  opacity: number;
  targetOpacity: number;
  glyph: number;
  originX?: number;
  originY?: number;
};

const frameMs = 1000 / 60;
const maxSimulatingFields = 3;
const fields = new Map<Element, (visible: boolean) => void>();
const activeFields = new Set<(steps: number) => void>();
let observer: IntersectionObserver | undefined;
let frame = 0;
let lastFrame = 0;
let elapsed = 0;

function tick(now: number) {
  frame = 0;
  // Step at 60 Hz on high-refresh displays, with bounded catch-up after a stall.
  elapsed += lastFrame ? Math.min(now - lastFrame, frameMs * 3) : frameMs;
  lastFrame = now;
  const steps = Math.floor((elapsed + 0.05) / frameMs);
  if (steps > 0) {
    elapsed -= steps * frameMs;
    let count = 0;
    for (const step of activeFields) {
      step(steps);
      if (++count === maxSimulatingFields) break;
    }
  }
  schedule();
}

function schedule() {
  if (activeFields.size) {
    if (!frame) frame = requestAnimationFrame(tick);
  } else {
    if (frame) cancelAnimationFrame(frame);
    frame = lastFrame = elapsed = 0;
  }
}

function observe(
  canvas: HTMLCanvasElement,
  update: (visible: boolean) => void,
) {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries)
      fields.get(entry.target)?.(entry.isIntersecting);
  });
  fields.set(canvas, update);
  observer.observe(canvas);
  return () => {
    observer?.unobserve(canvas);
    fields.delete(canvas);
    if (!fields.size) {
      observer?.disconnect();
      observer = undefined;
    }
  };
}

export function samplePixels(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  cell: number,
  includes: (data: Uint8ClampedArray, offset: number) => boolean,
): Home[] {
  const { data } = context.getImageData(0, 0, width, height);
  const homes: Home[] = [];
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      if (includes(data, (y * width + x) * 4)) homes.push({ x, y });
    }
  }
  return homes;
}

export function sampleText(text: string, fontVar: string): GlyphShape {
  return (context, width, height, cell) => {
    const family =
      getComputedStyle(document.documentElement)
        .getPropertyValue(fontVar)
        .trim() || "sans-serif";
    let size = height * 0.78;
    context.font = `900 ${size}px ${family}`;
    const measured = context.measureText(text).width;
    if (measured > width * 0.94) size *= (width * 0.94) / measured;
    context.font = `900 ${size}px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fff";
    context.fillText(text, width / 2, height / 2);
    return samplePixels(
      context,
      width,
      height,
      cell,
      (data, i) => data[i + 3] > 128,
    );
  };
}

/** Contain the image. Threshold is 0–1, applied to alpha or alpha-weighted luminance. */
export function sampleImage(
  image: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  threshold = 0.5,
  channel: "alpha" | "luminance" = "luminance",
): GlyphShape {
  return (context, width, height, cell) => {
    const iw = "naturalWidth" in image ? image.naturalWidth : image.width;
    const ih = "naturalHeight" in image ? image.naturalHeight : image.height;
    if (!iw || !ih) return [];
    const scale = Math.min(width / iw, height / ih);
    const w = iw * scale;
    const h = ih * scale;
    context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    return samplePixels(context, width, height, cell, (data, i) => {
      const alpha = data[i + 3] / 255;
      const luminance =
        (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      return alpha * (channel === "alpha" ? 1 : luminance) > threshold;
    });
  };
}

export function createGlyphField(options: GlyphFieldOptions) {
  const {
    canvas,
    color,
    cell,
    onSettle,
    assembly,
    restOpacity = 0.55,
  } = options;
  const context = canvas.getContext("2d");
  const mask = document.createElement("canvas");
  const maskContext = mask.getContext("2d", { willReadFrequently: true });
  const alphabet = Array.from(options.glyphs || "#");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let sampler = options.sampleShape;
  let particles: Particle[] = [];
  let width = 0;
  let height = 0;
  let ratio = 0;
  let spacing = 8;
  let radius = 110;
  let ink = "";
  let assemblyTime = 0;
  let assemblyLeft = 0;
  let assemblySpan = 1;
  let assembling = false;
  let visible = false;
  let unsettled = false;
  let destroyed = false;
  const twitchGlyphs = new Map<Particle, string>();
  let twitchTimer = 0;
  let stopObserving: (() => void) | undefined;
  let tapId = -1;
  let tapX = 0;
  let tapY = 0;
  const pointer = { x: 0, y: 0, time: 0, speed: 0, hover: false, pulse: 0 };

  function draw() {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    for (const p of particles) {
      if (p.opacity <= 0) continue;
      const drift = Math.min(1, Math.hypot(p.x - p.hx, p.y - p.hy) / 60);
      const split = drift > 0.3;
      const glyph = twitchGlyphs.get(p) ?? (split ? alphabet[p.glyph] : "#");
      if (split) {
        context.globalAlpha = p.opacity * 0.16;
        context.fillStyle = "#ff284e";
        context.fillText(glyph, p.x - 1, p.y);
        context.fillStyle = "#6cf6ff";
        context.fillText(glyph, p.x + 1, p.y);
      }
      context.globalAlpha =
        p.opacity * (restOpacity + drift * (1 - restOpacity));
      context.fillStyle = ink;
      context.fillText(glyph, p.x, p.y);
    }
    context.globalAlpha = 1;
  }

  function clearTwitch() {
    window.clearTimeout(twitchTimer);
    if (!twitchGlyphs.size) return;
    twitchGlyphs.clear();
    if (visible && !destroyed) draw();
  }

  function twitch(count: number) {
    clearTwitch();
    if (
      !visible ||
      unsettled ||
      destroyed ||
      document.hidden ||
      motion.matches ||
      !fine.matches ||
      !particles.length
    )
      return;
    const start = Math.floor(Math.random() * particles.length);
    for (let i = 0; i < Math.min(count, 3, particles.length); i++) {
      const index =
        (start + Math.floor((i * particles.length) / Math.min(count, 3))) %
        particles.length;
      const glyph = alphabet[Math.floor(Math.random() * alphabet.length)];
      twitchGlyphs.set(particles[index], glyph === "#" ? "+" : glyph);
    }
    if (!twitchGlyphs.size) return;
    draw();
    twitchTimer = window.setTimeout(clearTwitch, 145);
  }

  function refreshColor() {
    ink = typeof color === "function" ? color() : color;
    draw();
  }

  function updateActivity() {
    if (visible && unsettled && !motion.matches) activeFields.add(step);
    else activeFields.delete(step);
    schedule();
  }

  function wake() {
    unsettled = true;
    updateActivity();
  }

  function settle() {
    unsettled = false;
    onSettle?.();
    if (!unsettled) activeFields.delete(step);
  }

  function advance() {
    pointer.speed *= 0.86;
    const stir = pointer.hover ? 0.55 + pointer.speed * 4.2 : pointer.pulse * 4;
    if (pointer.pulse > 0) pointer.pulse = Math.max(0, pointer.pulse - 0.085);
    const radiusSq = radius * radius;
    let moving = false;
    let remaining = 0;
    for (const p of particles) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distanceSq = dx * dx + dy * dy;
      if (stir > 0 && distanceSq > 0 && distanceSq < radiusSq) {
        const distance = Math.sqrt(distanceSq);
        const force = ((1 - distance / radius) * stir) / distance;
        p.vx += (-dy + 0.22 * dx) * force;
        p.vy += (dx + 0.22 * dy) * force;
      }
      p.vx = (p.vx + (p.hx - p.x) * 0.06) * 0.82;
      p.vy = (p.vy + (p.hy - p.y) * 0.06) * 0.82;
      p.x += p.vx;
      p.y += p.vy;
      p.opacity += (p.targetOpacity - p.opacity) * 0.14;
      if (Math.abs(p.opacity - p.targetOpacity) < 0.01)
        p.opacity = p.targetOpacity;
      if (p.opacity === 0 && p.targetOpacity === 0) continue;
      particles[remaining++] = p;
      if (
        Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy) < 0.25 &&
        Math.abs(p.vx) + Math.abs(p.vy) < 0.08
      ) {
        p.x = p.hx;
        p.y = p.hy;
        p.vx = p.vy = 0;
      } else moving = true;
      if (p.opacity !== p.targetOpacity) moving = true;
    }
    particles.length = remaining;
    return moving || pointer.hover || pointer.pulse > 0;
  }

  function step(steps: number) {
    if (assembling && assembly) {
      assemblyTime += steps * frameMs;
      const { duration, stagger } = assembly;
      for (const p of particles) {
        const delay = ((p.hx - assemblyLeft) / assemblySpan) * stagger;
        const progress = Math.max(
          0,
          Math.min(1, (assemblyTime - delay) / (duration - stagger)),
        );
        const remaining = (1 - progress) ** 3;
        p.x = p.hx + (p.originX ?? 0) * remaining;
        p.y = p.hy + (p.originY ?? 0) * remaining;
        p.opacity = Math.min(1, progress * 5);
      }
      assembling = assemblyTime < duration;
      draw();
      if (!assembling && !pointer.hover && !pointer.pulse) settle();
      return;
    }

    let moving = true;
    for (let i = 0; i < steps && moving; i++) moving = advance();
    draw();
    if (!moving) settle();
  }

  function rebuild() {
    if (!context || !maskContext || !width || !height || destroyed) return;
    mask.width = width;
    mask.height = height;
    const homes = sampler(maskContext, width, height, spacing);
    const calm = motion.matches;
    const hadParticles = particles.length > 0;
    if (calm || !hadParticles || assembling) {
      const staticShape = calm || assembly === false;
      assembling = !staticShape && Boolean(assembly) && homes.length > 0;
      if (assembling) {
        let min = width;
        let max = 0;
        for (const home of homes) {
          min = Math.min(min, home.x);
          max = Math.max(max, home.x);
        }
        assemblyLeft = min;
        assemblySpan = Math.max(1, max - min);
      }
      particles = homes.map(({ x, y }) => ({
        originX: assembling
          ? (Math.random() - 0.5) * Math.min(270, width * 0.6)
          : undefined,
        originY: assembling ? (Math.random() - 0.5) * height * 1.6 : undefined,
        hx: x,
        hy: y,
        x:
          staticShape || assembling
            ? x
            : x + (Math.random() - 0.5) * width * 0.6,
        y:
          staticShape || assembling
            ? y
            : y + (Math.random() - 0.5) * height * 2,
        vx: 0,
        vy: 0,
        opacity: assembling ? 0 : 1,
        targetOpacity: 1,
        glyph: Math.floor(Math.random() * alphabet.length),
      }));
    } else {
      // Match in coarse spatial order, distributing additions and removals across the shape.
      const band = spacing * 6;
      homes.sort(
        (a, b) =>
          Math.floor(a.y / band) - Math.floor(b.y / band) ||
          a.x - b.x ||
          a.y - b.y,
      );
      const previous = particles.sort(
        (a, b) =>
          Math.floor(a.hy / band) - Math.floor(b.hy / band) ||
          a.hx - b.hx ||
          a.hy - b.hy,
      );
      particles =
        homes.length >= previous.length
          ? homes.map((home, i) => {
              const index = Math.floor((i * previous.length) / homes.length);
              const source = previous[index];
              const assigned =
                i === Math.ceil((index * homes.length) / previous.length);
              return assigned
                ? Object.assign(source, {
                    hx: home.x,
                    hy: home.y,
                    targetOpacity: 1,
                  })
                : {
                    ...source,
                    hx: home.x,
                    hy: home.y,
                    opacity: 0,
                    targetOpacity: 1,
                    glyph: Math.floor(Math.random() * alphabet.length),
                  };
            })
          : previous.map((p, i) => {
              if (!homes.length) {
                p.targetOpacity = 0;
                return p;
              }
              const index = Math.floor((i * homes.length) / previous.length);
              const home = homes[index];
              p.hx = home.x;
              p.hy = home.y;
              p.targetOpacity =
                i === Math.ceil((index * previous.length) / homes.length)
                  ? 1
                  : 0;
              return p;
            });
    }
    draw();
    if (!calm && particles.length && (assembly !== false || hadParticles))
      wake();
    else if (unsettled) settle();
  }

  function resize() {
    if (!context || destroyed) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === width && h === height && dpr === ratio) return;
    if (width && height && w && h) {
      const sx = w / width;
      const sy = h / height;
      for (const p of particles) {
        p.x *= sx;
        p.hx *= sx;
        p.y *= sy;
        p.hy *= sy;
      }
    }
    const sizeChanged = w !== width || h !== height;
    width = w;
    height = h;
    ratio = dpr;
    spacing = Math.max(
      1,
      Math.round(typeof cell === "function" ? cell(width) : cell),
    );
    radius = 110 * Math.max(0.65, Math.min(1.25, Math.sqrt(width / 950)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.font = `${spacing * 1.25}px monospace`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    if (sizeChanged) rebuild();
    else draw();
  }

  /** Coordinates are in canvas CSS pixels. */
  function setPointer(x: number, y: number) {
    if (!context || destroyed || motion.matches) return;
    const now = performance.now();
    if (pointer.hover) {
      const speed =
        Math.hypot(x - pointer.x, y - pointer.y) /
        Math.max(8, now - pointer.time);
      pointer.speed = Math.min(2.7, Math.max(pointer.speed * 0.65, speed));
    }
    Object.assign(pointer, { x, y, time: now, hover: true, pulse: 0 });
    wake();
  }

  function clearPointer() {
    pointer.hover = false;
    pointer.pulse = pointer.speed = 0;
  }

  function move(event: PointerEvent) {
    if (!fine.matches || event.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    setPointer(event.clientX - rect.left, event.clientY - rect.top);
  }

  function leave(event: PointerEvent) {
    if (event.pointerType !== "touch") clearPointer();
  }

  function startTap(event: PointerEvent) {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    tapId = event.pointerId;
    tapX = event.clientX;
    tapY = event.clientY;
  }

  function finishTap(event: PointerEvent) {
    if (event.pointerId !== tapId) return;
    tapId = -1;
    if (Math.hypot(event.clientX - tapX, event.clientY - tapY) > 12) return;
    const rect = canvas.getBoundingClientRect();
    Object.assign(pointer, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      hover: false,
      pulse: 1,
    });
    wake();
  }

  function cancelTap() {
    tapId = -1;
  }

  function disconnectMotion() {
    stopObserving?.();
    stopObserving = undefined;
    activeFields.delete(step);
    schedule();
    clearPointer();
    cancelTap();
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("pointerdown", startTap);
    canvas.removeEventListener("pointerup", finishTap);
    canvas.removeEventListener("pointercancel", cancelTap);
  }

  function syncMotion() {
    if (motion.matches || !context || !maskContext) {
      disconnectMotion();
      rebuild();
      return;
    }
    stopObserving = observe(canvas, (inView) => {
      visible = inView;
      if (!visible) {
        clearPointer();
        clearTwitch();
      } else if (!unsettled) draw();
      updateActivity();
    });
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointerdown", startTap, { passive: true });
    canvas.addEventListener("pointerup", finishTap, { passive: true });
    canvas.addEventListener("pointercancel", cancelTap);
  }

  const sizeObserver = new ResizeObserver(resize);
  const themeObserver = new MutationObserver(refreshColor);
  if (context && maskContext) {
    refreshColor();
    resize();
    if (!motion.matches) syncMotion();
    sizeObserver.observe(canvas);
    if (typeof color === "function") {
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    }
    motion.addEventListener("change", syncMotion);
    fine.addEventListener("change", clearPointer);
  }

  return {
    setPointer,
    clearPointer,
    resize,
    twitch,
    setShape(sample: GlyphShape) {
      sampler = sample;
      rebuild();
    },
    destroy() {
      destroyed = true;
      clearTwitch();
      disconnectMotion();
      sizeObserver.disconnect();
      themeObserver.disconnect();
      motion.removeEventListener("change", syncMotion);
      fine.removeEventListener("change", clearPointer);
      particles = [];
    },
  };
}
