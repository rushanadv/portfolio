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

/** How far the jack must be pulled before it pops out, in pixels. */
const grip = 34;

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);

/** A point that is drawn to another one by a spring, in steps small enough to stay calm. */
interface Loose extends Spot {
  vx: number;
  vy: number;
}
const loose = (): Loose => ({ x: 0, y: 0, vx: 0, vy: 0 });
function spring(
  point: Loose,
  to: Spot,
  stiff: number,
  damp: number,
  delta: number,
) {
  const steps = Math.ceil(delta * 125);
  const time = delta / steps;
  for (let i = 0; i < steps; i++) {
    point.vx += ((to.x - point.x) * stiff - point.vx * damp) * time;
    point.vy += ((to.y - point.y) * stiff - point.vy * damp) * time;
    point.x += point.vx * time;
    point.y += point.vy * time;
  }
}

export function makeWire(
  canvas: HTMLCanvasElement,
  jack: HTMLButtonElement,
  note: HTMLElement,
) {
  const pen = canvas.getContext("2d")!;
  /** The cable is one curve: from the chest, past two loose points, to the jack. */
  const bend = [loose(), loose()];
  const end = loose();
  const root = document.documentElement;

  let width = 0;
  let height = 0;
  let ratio = 1;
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
  let chip: HTMLElement | null = null;
  let chipOf = "";
  let half = 0;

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
    if (text && note.textContent !== text) {
      note.textContent = text;
      half = note.offsetWidth / 2;
    }
    if (jack.getAttribute("aria-label") !== action)
      jack.setAttribute("aria-label", action);
  };

  const draw = (from: Spot, thick: number, body: number, tip: number) => {
    const [x0, y0, x1, y1] = dirty;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(x0, y0, x1 - x0, y1 - y0);
    dirty = [0, 0, 0, 0];
    if (alpha < 0.01) return;
    const up = sheetUp();
    const line = up ? frontAt(stage.sweep) * height : height;
    const now = up || stage.mix < 0.5 ? stage.from : stage.to;

    const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
    // The cable ends in the soft sleeve behind the jack.
    const back = { x: end.x - ax * body * 0.3, y: end.y - ay * body * 0.3 };
    const [b, c] = bend;
    const cable = new Path2D();
    cable.moveTo(from.x, from.y);
    cable.bezierCurveTo(b.x, b.y, c.x, c.y, back.x, back.y);
    const at = (t: number) => {
      const u = 1 - t;
      const mix = (k: "x" | "y") =>
        u * u * u * from[k] +
        3 * u * u * t * b[k] +
        3 * u * t * t * c[k] +
        t * t * t * back[k];
      return [mix("x"), mix("y")] as const;
    };
    const across = thick * 2.3 * (1 + glow * 0.12);
    const shown = tip * (1 - inside);
    const plug = new Path2D();
    plug.roundRect(-body * 0.32, -thick * 0.8, body * 0.5, thick * 1.6, thick);
    plug.roundRect(0, -across / 2, body, across, thick * 0.8);
    const metal = new Path2D();
    // Three contacts, with a gap between each.
    for (const [start, stop, share] of [
      [0.06, 0.4, 0.44],
      [0.47, 0.66, 0.44],
      [0.73, 1, 0.32],
    ]) {
      const last = Math.min(stop * tip, shown);
      if (last > start * tip)
        metal.roundRect(
          body + start * tip,
          (-across * share) / 2,
          last - start * tip,
          across * share,
          stop === 1 ? across * 0.14 : 0,
        );
    }

    const paint = (index: number) => {
      const { ground, ink } = scenes[index];
      pen.lineCap = "round";
      // The colour below keeps it readable on top of an object.
      pen.strokeStyle = ground;
      pen.globalAlpha = alpha * 0.55;
      pen.lineWidth = thick + 3.5;
      pen.stroke(cable);
      pen.strokeStyle = pen.fillStyle = ink;
      pen.globalAlpha = alpha * 0.86;
      pen.lineWidth = thick;
      pen.stroke(cable);
      // Every hit runs up the wire as light, away from the jack.
      pen.globalAlpha = alpha;
      for (const age of pulses) {
        const middle = 1 - age * 1.7;
        if (middle < -0.1) continue;
        pen.beginPath();
        for (let t = -0.09; t <= 0.0901; t += 0.03)
          pen.lineTo(...at(clamp(middle + t, 0, 1)));
        pen.stroke();
      }
      pen.save();
      pen.translate(end.x, end.y);
      pen.rotate(angle);
      pen.lineWidth = 3;
      pen.strokeStyle = ground;
      pen.globalAlpha = alpha * 0.55;
      pen.stroke(plug);
      pen.globalAlpha = alpha;
      pen.fill(plug);
      pen.globalAlpha = alpha * 0.8;
      pen.fill(metal);
      pen.restore();
    };
    const half = (index: number, top: number, bottom: number) => {
      pen.save();
      pen.beginPath();
      pen.rect(0, top, width, bottom - top);
      pen.clip();
      paint(index);
      pen.restore();
    };
    if (up) {
      half(stage.from, 0, line);
      half(stage.to, line, height);
    } else paint(now);

    const reach = body + tip + 12;
    const xs = [from.x, b.x, c.x, end.x];
    const ys = [from.y, b.y, c.y, end.y];
    dirty = [
      Math.min(...xs) - reach,
      Math.min(...ys) - reach,
      Math.max(...xs) + reach,
      Math.max(...ys) + reach,
    ];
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
      const kind =
        hero && !stage.station ? ".hero-music .chip" : ".header-music .chip";
      if (!chip?.isConnected || chipOf !== kind)
        chip = document.querySelector((chipOf = kind));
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
          draw(end, 1, 1, 1);
          canvas.hidden = jack.hidden = note.hidden = true;
          field?.cable(false);
        }
        return;
      }

      const scale = clamp(height / 900, 0.8, 1.15) * (tall ? 0.86 : 1);
      const thick = 4 * scale;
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
        for (const point of [...bend, end])
          Object.assign(point, { ...from, vx: 0, vy: 0 });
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
          goal = {
            ...hand,
            angle: Math.atan2(end.y - bend[1].y, end.x - bend[1].x),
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

      if (goal) {
        const gone = Math.hypot(goal.x - end.x, goal.y - end.y);
        if (flying && gone < 1.5) flying = false;
        // In the hand or in its socket it goes along at once, without trailing.
        if (held?.moved || !flying) {
          const rate = ease(held?.moved ? 45 : 60, delta);
          const stuck = !held?.moved && gone < 40;
          end.vx = held?.moved ? ((goal.x - end.x) * rate) / delta : 0;
          end.vy = held?.moved ? ((goal.y - end.y) * rate) / delta : 0;
          end.x += (goal.x - end.x) * (stuck ? 1 : rate);
          end.y += (goal.y - end.y) * (stuck ? 1 : rate);
        } else spring(end, goal, 130, 22, delta);
      } else {
        // Let go, it swings out below the chest and comes to rest.
        const drop = hero
          ? // As far down as the screen, or the buttons on a phone, allow.
            Math.max(14, (above ? box.top : height - 18) - from.y - body - tip)
          : (tall ? 0.42 : 0.5) * (height / 2);
        end.vx = clamp(end.vx, -1400, 1400);
        end.vy = clamp(end.vy, -1400, 1400);
        spring(end, { x: from.x, y: from.y + drop }, 70, 7.5, delta);
        end.x = clamp(end.x, 22, width - 22);
      }
      const [dx, dy] = [end.x - from.x, end.y - from.y];
      const aim = goal?.angle ?? Math.atan2(Math.max(20, dy), dx);
      const turn = Math.atan2(Math.sin(aim - angle), Math.cos(aim - angle));
      angle += turn * ease(goal ? 16 : 12, delta);

      // Slack hangs down; the ends leave the chest and the jack straight.
      const far = Math.hypot(dx, dy);
      const slack = goal ? Math.abs(dx) * 0.24 : 0;
      const rest = [
        { x: from.x + dx * 0.12, y: from.y + far * 0.3 + slack },
        {
          x: end.x - Math.cos(angle) * far * 0.36,
          y: end.y - Math.sin(angle) * far * 0.36 + slack,
        },
      ];
      bend.forEach((point, i) => {
        rest[i].y = Math.min(rest[i].y, height + 24);
        spring(point, rest[i], 210, 19, delta);
      });
      const seated = goal && where && !flying && !held?.moved;
      inside += ((seated ? 1 : 0) - inside) * ease(seated ? 24 : 40, delta);

      field!.cable(hero && shown);
      glow += ((held ? 1 : 0) - glow) * ease(12, delta);
      pulses = pulses.map((age) => age + delta).filter((age) => age < 1.6);
      if (where && music.beats !== beats) pulses.push(0);
      beats = music.beats;

      draw(from, thick, body, tip);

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
      const room = half + (tall ? 16 : 10);
      // Beside the button on the first screen, and under the jack elsewhere.
      const spot = above
        ? { x: width, y: box.bottom + 26 }
        : hero && where
          ? { x: box.left - room, y: middle.y - 30 * scale }
          : hero && !held
            ? { x: middle.x + room + 14, y: middle.y }
            : { x: middle.x, y: middle.y + (held ? 40 : 56) * scale };
      note.style.transform = `translate(${clamp(spot.x, room, width - room).toFixed(1)}px, ${clamp(spot.y, 20, height - 20).toFixed(1)}px) translate(-50%, -50%)`;
    },
    stop() {
      events.abort();
      plugSong(false);
      window.removeEventListener("resize", resize);
      root.classList.remove("holding");
    },
  };
}
