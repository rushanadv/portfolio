import { scenes } from "@/content/scenes";
import type { startField } from "./field";
import { music, plugged, plugSong, unplug, wearing } from "./sound";
import { frontAt, sheetUp, stage } from "./stage";

/**
 * The wire of the earphones and the jack at its end, which the visitor can grab.
 * It hangs from his chest, or from the top of the screen where he is above it.
 */

type Field = Awaited<ReturnType<typeof startField>>;
interface Spot {
  x: number;
  y: number;
}

/** Points of the rope. The first is fixed, the last is the back of the jack. */
const count = 20;
/** How far the jack must be pulled before it pops out, in pixels. */
const grip = 34;
const heavy = "W@MB#0";

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);

/** The heavy characters in one colour, side by side. */
const inked = new Map<string, HTMLCanvasElement>();
function letters(colour: string) {
  let sheet = inked.get(colour);
  if (sheet) return sheet;
  sheet = document.createElement("canvas");
  sheet.width = 32 * heavy.length;
  sheet.height = 32;
  const pen = sheet.getContext("2d")!;
  pen.fillStyle = colour;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = "800 30px ui-monospace, Menlo, Consolas, monospace";
  [...heavy].forEach((letter, i) => pen.fillText(letter, i * 32 + 16, 17));
  inked.set(colour, sheet);
  return sheet;
}

export function makeWire(
  canvas: HTMLCanvasElement,
  jack: HTMLButtonElement,
  note: HTMLElement,
) {
  const pen = canvas.getContext("2d")!;
  const nodes = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
  }));
  const end = nodes[count - 1];
  const chance = Float32Array.from({ length: 997 }, Math.random);
  const root = document.documentElement;

  let width = 0;
  let height = 0;
  let ratio = 1;
  let length = 100;
  let angle = 0;
  /** 1 once the metal tip is out of sight inside something. */
  let inside = 1;
  let alpha = 0;
  /** It has been let in, and is still on its way to the socket. */
  let flying = true;
  let glow = 0;
  let pulses: number[] = [];
  let beats = 0;
  /** The visitor already knows it can be pulled. */
  let pulled = false;
  let since = 0;
  let before = plugged();
  /** The hand holds the jack close enough to the socket to let go. */
  let home = false;
  let held: { id: number; x: number; y: number; from: Spot; moved: boolean } =
    null!;
  let dirty: [number, number, number, number] = [0, 0, 0, 0];

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  };
  resize();
  window.addEventListener("resize", resize);

  const events = new AbortController();
  const { signal } = events;
  jack.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button || !event.isPrimary) return;
      jack.setPointerCapture(event.pointerId);
      const { clientX: x, clientY: y } = event;
      held = { id: event.pointerId, x, y, from: { x, y }, moved: false };
      root.classList.add("holding");
    },
    { signal },
  );
  jack.addEventListener(
    "pointermove",
    (event) => {
      if (held?.id !== event.pointerId) return;
      held.x = event.clientX;
      held.y = event.clientY;
      if (Math.hypot(held.x - held.from.x, held.y - held.from.y) > 6)
        held.moved = true;
    },
    { signal },
  );
  const drop = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    const { moved } = held;
    held = null!;
    root.classList.remove("holding");
    // Without a move it was a press, which the click below answers.
    if (moved && !plugged() && home) {
      flying = true;
      plugSong();
    }
    home = false;
    // The click that follows a drag is part of the drag.
    if (moved) dragged = performance.now();
  };
  let dragged = -1e3;
  jack.addEventListener("pointerup", drop, { signal });
  jack.addEventListener("pointercancel", drop, { signal });
  // It may be put away while a hand is on it.
  jack.addEventListener("lostpointercapture", drop, { signal });
  jack.addEventListener(
    "click",
    () => {
      if (performance.now() - dragged < 80) return;
      if (plugged()) return unplug();
      flying = true;
      plugSong();
    },
    { signal },
  );

  const say = (text: string, action: string) => {
    if (note.textContent !== text) note.textContent = text;
    if (jack.getAttribute("aria-label") !== action)
      jack.setAttribute("aria-label", action);
  };

  /** One step of the rope: it falls, then every link gets its length back. */
  const swing = (delta: number, from: Spot, fixed: boolean) => {
    const steps = 3;
    const time = delta / steps;
    const link = length / (count - 1);
    for (let step = 0; step < steps; step++) {
      nodes.forEach((node, i) => {
        if (!i || (fixed && i === count - 1)) return;
        const { x, y } = node;
        const drag = i === count - 1 ? 0.99 : 0.984;
        node.x += (x - node.px) * drag;
        node.y += (y - node.py) * drag + 2400 * time * time;
        node.px = x;
        node.py = y;
      });
      // However it swings, the jack stays within reach.
      if (!fixed) end.x = clamp(end.x, 22, width - 22);
      nodes[0].x = from.x;
      nodes[0].y = from.y;
      for (let round = 0; round < 14; round++) {
        // The wire leaves the jack straight.
        if (fixed) {
          nodes[count - 2].x = end.x - Math.cos(angle) * link;
          nodes[count - 2].y = end.y - Math.sin(angle) * link;
        }
        for (let i = 0; i < count - 1; i++) {
          const [a, b] = [nodes[i], nodes[i + 1]];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const far = Math.hypot(dx, dy) || 1e-3;
          const off = (far - link) / far;
          // The jack is heavier than the wire.
          const share = !i ? 0 : i === count - 2 ? (fixed ? 1 : 0.85) : 0.5;
          a.x += dx * off * share;
          a.y += dy * off * share;
          if (fixed && i === count - 2) continue;
          b.x -= dx * off * (1 - share);
          b.y -= dy * off * (1 - share);
        }
      }
    }
  };

  const draw = (size: number, body: number, tip: number) => {
    const [x0, y0, x1, y1] = dirty;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(x0, y0, x1 - x0, y1 - y0);
    dirty = [width, height, 0, 0];
    if (alpha < 0.01) return void (dirty = [0, 0, 0, 0]);
    const up = sheetUp();
    const line = up ? frontAt(stage.sweep) * height : 0;
    const past = up ? stage.from : stage.mix < 0.5 ? stage.from : stage.to;
    const next = up ? stage.to : past;
    const looks = [past, next].map((index) => ({
      ink: letters(scenes[index].ink),
      under: letters(scenes[index].ground),
    }));

    const dots: [x: number, y: number, size: number, letter: number][] = [];
    const gap = size * 0.28;
    let walked = 0;
    let due = 0;
    for (let i = 0; i < count - 1; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map(
        (k) => nodes[clamp(i + k, 0, count - 1)],
      );
      const far = Math.hypot(c.x - b.x, c.y - b.y);
      for (; due < walked + far; due += gap) {
        const t = (due - walked) / far;
        const curve = (p: number, q: number, r: number, s: number) =>
          0.5 *
          (2 * q +
            (r - p) * t +
            (2 * p - 5 * q + 4 * r - s) * t * t +
            (3 * q - p - 3 * r + s) * t * t * t);
        const n = dots.length;
        const luck = chance[n % 997] - 0.5;
        // Every hit runs up the wire, away from the jack.
        let pulse = 0;
        for (const age of pulses)
          pulse += Math.exp(-(((length - due - age * 900) / 26) ** 2));
        dots.push([
          curve(a.x, b.x, c.x, d.x) + luck * size * 0.22,
          curve(a.y, b.y, c.y, d.y) + luck * size * 0.22,
          size * (1 + Math.min(1, pulse) * 0.8),
          n % heavy.length,
        ]);
      }
      walked += far;
    }
    const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
    const put = (along: number, beside: number, big: number) =>
      dots.push([
        end.x + ax * along - ay * beside,
        end.y + ay * along + ax * beside,
        big,
        dots.length % heavy.length,
      ]);
    // The soft end, the sleeve, and the metal tip with its two rings.
    for (let i = -body * 0.35; i < 0; i += size * 0.3) put(i, 0, size * 1.25);
    for (let i = 0; i <= body; i += size * 0.32)
      for (const side of [-0.42, 0, 0.42])
        put(i, side * size, size * (1.05 + glow * 0.25));
    const seen = tip * (1 - inside);
    for (let i = body + size * 0.5; i < body + seen; i += size * 0.24) {
      const part = (i - body) / tip;
      if (Math.abs(part - 0.42) < 0.045 || Math.abs(part - 0.68) < 0.045)
        continue;
      const thin = part > 0.86 ? 0.55 : 0.72;
      for (const side of [-0.16, 0.16]) put(i, side * size, size * thin);
    }

    // The colour below keeps it readable on top of an object.
    for (const layer of ["under", "ink"] as const) {
      pen.globalAlpha = alpha * (layer === "under" ? 0.6 : 1);
      for (const [x, y, big, letter] of dots) {
        const wide = layer === "under" ? big * 1.75 : big;
        const sheet = looks[up && y > line ? 1 : 0][layer];
        pen.drawImage(
          sheet,
          letter * 32,
          0,
          32,
          32,
          x - wide / 2,
          y - wide / 2,
          wide,
          wide,
        );
        dirty[0] = Math.min(dirty[0], x - 16);
        dirty[1] = Math.min(dirty[1], y - 16);
        dirty[2] = Math.max(dirty[2], x + 16);
        dirty[3] = Math.max(dirty[3], y + 16);
      }
    }
  };

  return {
    /** Every frame, after the field. */
    frame(time: number, deltaMs: number, field: Field | undefined) {
      const delta = Math.min(deltaMs / 1000, 0.04);
      const index = stage.mix < 0.5 ? stage.from : stage.to;
      const scene = scenes[index];
      const calm = stage.mix < 0.04 || stage.mix > 0.96;
      const tall = width / height < 0.9;
      const hero = scene.id === "hero";
      const chip = document.querySelector<HTMLElement>(
        hero && !stage.station ? ".hero-music .chip" : ".header-music .chip",
      );
      let where = plugged();

      // At the end of the page, and in the game, it goes back by itself.
      if (!where && calm && (scene.id === "contact" || !chip)) {
        plugSong();
        where = true;
      }
      const shown =
        !!field &&
        !!chip &&
        wearing() &&
        stage.entered &&
        !stage.station &&
        stage.fade > 0.3 &&
        scene.id !== "about" &&
        scene.id !== "contact" &&
        !root.hasAttribute("data-away") &&
        // Elsewhere it shows only until it is back in.
        (hero ? field.threaded() === 1 : !where || flying);
      if (!chip || (alpha < 0.01 && !shown)) {
        alpha = 0;
        if (!canvas.hidden) {
          draw(1, 1, 1);
          canvas.hidden = jack.hidden = note.hidden = true;
          field?.cable(false);
        }
        return;
      }

      const scale = clamp(height / 900, 0.8, 1.15) * (tall ? 0.86 : 1);
      const size = 7.6 * scale;
      const body = 21 * scale;
      const tip = 17 * scale;
      const box = chip.getBoundingClientRect();
      // Beside the button where there is room, or on top of it.
      const above = hero && tall;
      const socket = above
        ? { x: box.right - 26, y: box.top + 1, angle: Math.PI / 2 }
        : tall
          ? // Its left is full on a phone, so there it goes in from below.
            {
              x: box.left + box.width / 2,
              y: box.bottom - 1,
              angle: -Math.PI / 2,
            }
          : { x: box.left + 1, y: box.top + box.height / 2, angle: 0 };
      const from = hero
        ? field!.chest()
        : // The margin is the only free strip on a phone.
          { x: tall ? width - 22 : socket.x - 46 * scale, y: -12 };

      // On a phone it runs behind the name.
      canvas.dataset.under = String(above);
      if (canvas.hidden) {
        canvas.hidden = jack.hidden = note.hidden = false;
        flying = true;
        length = 60;
        nodes.forEach((node, i) => {
          node.x = node.px = from.x;
          node.y = node.py = from.y + i * 3;
        });
        angle = socket.angle;
      }
      alpha += ((shown ? 1 : 0) - alpha) * ease(shown ? 7 : 14, delta);

      if (where !== before) {
        if (!where) pulled = true;
        since = time;
        before = where;
      }

      // Where the jack wants to be.
      let goal: (Spot & { angle: number }) | null = null;
      const seat = (x: number, y: number, turn: number) => ({
        x: x - Math.cos(turn) * body,
        y: y - Math.sin(turn) * body,
        angle: turn,
      });
      if (where) goal = seat(socket.x, socket.y, socket.angle);
      home = false;
      if (held?.moved) {
        const turn = goal?.angle ?? angle;
        const hand = {
          x: held.x - Math.cos(turn) * body * 0.5,
          y: held.y - Math.sin(turn) * body * 0.5,
        };
        if (goal) {
          // It sits tight, then gives way all at once.
          const pull = Math.hypot(held.x - held.from.x, held.y - held.from.y);
          if (pull > grip) {
            unplug();
            where = false;
          } else {
            goal.x += (held.x - held.from.x) * 0.3;
            goal.y += (held.y - held.from.y) * 0.3;
          }
        }
        if (!where) {
          home = Math.hypot(held.x - socket.x, held.y - socket.y) < 64 * scale;
          const last = nodes[count - 4];
          goal = {
            ...hand,
            angle: Math.atan2(end.y - last.y, end.x - last.x),
          };
          if (home) {
            goal = seat(
              socket.x - Math.cos(socket.angle) * tip * 0.6,
              socket.y - Math.sin(socket.angle) * tip * 0.6,
              socket.angle,
            );
          }
        }
      }

      const far = goal ? Math.hypot(goal.x - from.x, goal.y - from.y) : 0;
      const want = !goal
        ? hero
          ? // As far down as the screen, or the buttons on a phone, allow.
            Math.max(14, (above ? box.top : height - 18) - from.y - body - tip)
          : (tall ? 0.42 : 0.5) * (height / 2)
        : far * (where ? 1.1 : 1.03) + 6;
      length += (want - length) * ease(held?.moved ? 30 : 8, delta);

      if (goal) {
        const gone = Math.hypot(goal.x - end.x, goal.y - end.y);
        if (flying && gone < 3) flying = false;
        const rate = ease(held?.moved ? 34 : flying ? 9 : 26, delta);
        end.px = end.x;
        end.py = end.y;
        end.x += (goal.x - end.x) * rate;
        end.y += (goal.y - end.y) * rate;
      }
      const last = nodes[count - 3];
      const aim = goal?.angle ?? Math.atan2(end.y - last.y, end.x - last.x);
      const turn = Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle));
      angle += turn * ease(goal ? 16 : 11, delta);
      const seated = goal && where && !flying && !held?.moved;
      inside += ((seated ? 1 : 0) - inside) * ease(seated ? 24 : 40, delta);
      swing(delta, from, !!goal);

      field!.cable(hero && shown);
      glow += ((held ? 1 : 0) - glow) * ease(12, delta);
      pulses = pulses.map((age) => age + delta).filter((age) => age < 1.6);
      if (where && music.beats !== beats) pulses.push(0);
      beats = music.beats;

      draw(size, body, tip);

      const middle = {
        x: end.x + Math.cos(angle) * body * 0.5,
        y: end.y + Math.sin(angle) * body * 0.5,
      };
      jack.style.transform = `translate(${middle.x.toFixed(1)}px, ${middle.y.toFixed(1)}px)`;
      const asked = jack.matches(":hover, :focus-visible") || !!held;
      let text = "";
      if (where) text = hero && (asked || !pulled) ? "Pull the plug" : "";
      else if (home) text = "Let go";
      else if (hero && time - since < 3.2) text = "Hey, I was listening.";
      else text = "Plug it back in";
      say(
        text,
        where
          ? "Pull the plug: unplug the earphones"
          : "Plug the earphones back in",
      );
      note.dataset.on = String(!!text && shown && !(where && flying));
      const half = note.offsetWidth / 2 + (tall ? 16 : 10);
      // Beside the button on the first screen, and under the jack elsewhere.
      const spot = above
        ? { x: width, y: box.bottom + 26 }
        : hero && where
          ? { x: box.left - half, y: middle.y - 30 * scale }
          : hero && !held
            ? { x: middle.x + half + 14, y: middle.y }
            : { x: middle.x, y: middle.y + (held ? 40 : 56) * scale };
      note.style.transform = `translate(${clamp(spot.x, half, width - half).toFixed(1)}px, ${clamp(spot.y, 20, height - 20).toFixed(1)}px) translate(-50%, -50%)`;
    },
    stop() {
      events.abort();
      plugSong(false);
      window.removeEventListener("resize", resize);
      root.classList.remove("holding");
    },
  };
}
