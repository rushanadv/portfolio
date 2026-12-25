/**
 * The moving parts of the robots. Every position here is in the pixels of a
 * 1280 wide copy of the robot's picture, with y pointing down.
 */

type Point = readonly [x: number, y: number];

/** Where a mover puts its character this frame. `size` 0 hides it. */
export interface Pen {
  x: number;
  y: number;
  size: number;
}
export type Mover = (pen: Pen) => void;

type Add = (tone: number, mover: Mover) => void;

/** What the picture shows somewhere: nothing, the machine, or a wheel (painted blue). */
export type Look = (x: number, y: number) => "" | "body" | "wheel";

export interface Machine {
  /** Lets the machine read its own picture. Called once, before anything else. */
  see?(look: Look): void;
  /** Called once per frame before the movers, with the seconds since it started. */
  tick(time: number): void;
  /** Decide what a character of the picture does: move, stay (null) or go (false). */
  adopt(x: number, y: number): Mover | null | false;
  /** Add the characters the picture does not have. `cell` is the space between two. */
  build(cell: number, add: Add, narrow: boolean): void;
  /** Moves the whole machine, in fractions of half the screen height. */
  shake?(time: number): number;
  /** A sound that runs as long as the machine does. */
  hum: { name: string; volume: number } | null;
  /** Sounds at fixed moments of a repeating cycle. */
  cues?: { period: number; at: [time: number, name: string, volume: number][] };
}

const TAU = Math.PI * 2;
const fract = (n: number) => n - Math.floor(n);

function within(x: number, y: number, polygon: Point[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside;
  }
  return inside;
}

interface Wheel {
  /** Middle, half width and half height of the side that faces us. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** From the near side to the far side. */
  deep: Point;
  /** The part of the picture where the wheel is not behind something. */
  seen?: Point[];
  /** The same, decided for each place. */
  show?: (x: number, y: number) => boolean;
  /** How far the side leans: what one half width moves down. */
  skew?: number;
  /** How heavy the tread, the grooves between and the wall of the tyre are. */
  tones?: readonly [tread: number, groove: number, wall: number];
  /** The rim and its spokes are visible. */
  hub?: boolean;
}

/** A tyre is a tube of characters: each one rolls over the front and out of sight. */
function roll(wheel: Wheel, angle: () => number) {
  const { x: cx, y: cy, rx, ry, deep, seen, hub } = wheel;
  const { skew = 0, tones = [0.62, 0.04, 0.12] } = wheel;
  const show =
    wheel.show ?? ((x: number, y: number) => !seen || within(x, y, seen));
  const face = (x: number, y: number) =>
    Math.hypot((x - cx) / rx, (y - cy) / ry);
  return {
    covers(x: number, y: number) {
      if (seen && !within(x, y, seen)) return false;
      for (let s = 0; s <= 1; s += 0.1)
        if (face(x - deep[0] * s, y - deep[1] * s) < 1.03) return true;
      return false;
    },
    build(cell: number, add: Add) {
      const across = Math.max(4, Math.round(Math.hypot(...deep) / cell));
      const around = Math.round((TAU * (rx * 0.35 + ry * 0.65)) / cell);
      for (let i = 0; i < across; i++)
        for (let j = 0; j < around; j++) {
          const s = (i + 0.5) / across;
          const start = ((j + (i % 2) * 0.5) / around) * TAU;
          const row = Math.floor(s * 3);
          const lug =
            fract((start / TAU) * 15 + row * 0.5) < 0.68 && fract(s * 3) > 0.14;
          add(tones[lug ? 0 : 1], (pen) => {
            const at = start + angle();
            const cos = Math.cos(at);
            const sin = Math.sin(at);
            pen.x = cx + deep[0] * s + cos * rx;
            pen.y = cy + deep[1] * s + sin * ry + cos * skew;
            const front =
              ((cos - (sin * skew) / ry) / rx) * deep[0] +
                (sin / ry) * deep[1] >
              0;
            pen.size =
              front && show(pen.x, pen.y)
                ? (lug ? 1 : 0.55) * (0.95 - sin * 0.25)
                : 0;
          });
        }
      if (!hub) return;
      const step = (cell * 1.1) / (rx * 0.4 + ry * 0.6);
      for (let r = step; r <= 1; r += step) {
        const count = Math.round((TAU * r) / step);
        for (let j = 0; j < count; j++) {
          const start = (j / count) * TAU;
          const spoke = Math.abs(fract((start / TAU) * 5) - 0.5) * r < 0.075;
          const rim = r > 0.66 && r < 0.76;
          const tone =
            r < 0.2 || rim ? 1 : r > 0.76 ? tones[2] : spoke ? 0.85 : -1;
          if (tone < 0) continue;
          add(tone, (pen) => {
            const at = start + angle();
            pen.x = cx + Math.cos(at) * r * rx;
            pen.y = cy + (Math.sin(at) * ry + Math.cos(at) * skew) * r;
            pen.size = show(pen.x, pen.y) ? 0.85 : 0;
          });
        }
      }
    },
  };
}

function wheels(list: Wheel[], angle: () => number) {
  const all = list.map((wheel) => roll(wheel, angle));
  return {
    adopt(x: number, y: number) {
      const wheel = all.find((one) => one.covers(x, y));
      return wheel ? (false as const) : null;
    },
    build(cell: number, add: Add) {
      all.forEach((wheel) => wheel.build(cell, add));
    },
  };
}

/**
 * Drives to the left for ever along a painted line. The picture is a render of
 * a simple model, so every number here is exact: one unit of the model is this
 * many pixels forward and to the side.
 */
function lineFollower(): Machine {
  const ahead: Point = [-292.3, 64.4];
  const aside: Point = [220.3, 85.5];
  /** The floor under the middle of the robot. */
  const middle: Point = [648.6, 585.5];
  const radius = 0.56;
  const eyes = 8;
  const gap = 0.225;
  const firstEye: Point = [77, 473];
  const eye = (index: number): Point => [
    firstEye[0] + index * gap * aside[0],
    firstEye[1] + index * gap * aside[1],
  ];
  const width = 0.34;
  let look: Look = () => "";
  let travel = 0;
  let turn = 0;
  /** The eye that is over the line, between two of them most of the time. */
  let over = 0;
  /** How far steering has carried the robot. */
  let dx = 0;
  let dy = 0;
  /** Each upright column of the track now: x, y and how thick it looks. */
  let columns = new Float32Array(0);
  let place: (column: number) => number = () => 0;
  const spin = () => turn;
  const tyre = {
    rx: 163.7,
    ry: 196,
    skew: -36.1,
    deep: [-74.9, -29.1] as Point,
    tones: [1, 0.3, 0.55] as const,
    hub: true,
  };
  const near = roll({ ...tyre, x: 1088.2, y: 432 }, spin);
  const far = roll(
    { ...tyre, x: 704.9, y: 283.3, show: (x, y) => look(x, y) === "wheel" },
    spin,
  );
  /**
   * The track comes in straight and leaves in one wide, even bend. On screen
   * it holds still. This is how far it has turned to the side.
   */
  const bend = 0.1;
  const track = (along: number) => -bend * Math.max(0, along) ** 2;
  const floor = Math.abs(ahead[0] * aside[1] - ahead[1] * aside[0]);
  /** Steering carries the whole robot to the side, toward us or away. */
  const steer =
    (part: Mover): Mover =>
    (pen) => {
      part(pen);
      pen.x += dx;
      pen.y += dy;
    };
  return {
    hum: { name: "motor", volume: 0.3 },
    see(picture) {
      look = picture;
    },
    tick(time) {
      travel = time * 1.05;
      turn = -travel / radius;
      // It never sits quite in the middle: it drifts off, sees it, and corrects.
      const drift =
        0.13 * Math.sin(travel * 1.1) + 0.05 * Math.sin(travel * 2.3);
      dx = drift * aside[0];
      dy = drift * aside[1];
      over = (track(1.37) - drift) / gap + (eyes - 1) / 2;
      for (let i = 0; i < columns.length; i += 3) {
        const x = place(i / 3);
        // How far along the track this column of the screen is.
        const a = -bend * aside[0];
        const forward = ahead[0];
        const along =
          x > middle[0]
            ? (x - middle[0]) / forward
            : (-forward - Math.sqrt(forward ** 2 - 4 * a * (middle[0] - x))) /
              (2 * a);
        const lean = 2 * bend * Math.max(0, along);
        columns[i] = x;
        columns[i + 1] = middle[1] + along * ahead[1] + track(along) * aside[1];
        columns[i + 2] =
          (width * floor * Math.hypot(1, lean)) /
          Math.abs(ahead[0] - lean * aside[0]);
      }
    },
    adopt(x, y) {
      if (look(x, y) === "wheel") return false;
      return steer((pen) => {
        pen.x = x;
        pen.y = y;
        pen.size = 1;
      });
    },
    build(cell, add, narrow) {
      const solid = (tone: number, mover: Mover) => add(tone, steer(mover));
      far.build(cell, solid);
      near.build(cell, solid);
      // Each eye fills with ink while the line is under it.
      for (let index = 0; index < eyes; index++) {
        const [cx, cy] = eye(index);
        for (let y = -26; y <= 26; y += cell * 0.8)
          for (let x = -15; x <= 15; x += cell * 0.8) {
            if (Math.hypot(x / 16, y / 26) > 1) continue;
            solid(1, (pen) => {
              pen.x = cx + x;
              pen.y = cy + y + x * 0.3;
              pen.size = Math.max(0, 1 - Math.abs(index - over) / 1.2);
            });
          }
      }
      // Upright columns, so the tape is solid and its edges are clean.
      const step = cell * 0.8;
      const across = Math.round((width * floor) / -ahead[0] / step);
      const right = middle[0] + (narrow ? 780 : 1500);
      const length = right - middle[0] + (narrow ? 1100 : 2900);
      const count = Math.round(length / step);
      // Every other row sits half a step along, so there are two sets.
      columns = new Float32Array(count * 6);
      place = (column) =>
        right -
        fract(column / 2 / count + (travel * ahead[0]) / length) * length;
      for (let i = 0; i < count; i++)
        for (let row = 0; row < across; row++) {
          const at = (i * 2 + (row % 2)) * 3;
          const offset = row / (across - 1) - 0.5;
          add(1, (pen) => {
            pen.x = columns[at];
            pen.y = columns[at + 1] + offset * columns[at + 2];
            pen.size = look(pen.x - dx, pen.y - dy) ? 0 : 1.1;
          });
        }
    },
  };
}

/** Saw at full speed, wheels turning, the whole machine shaking. */
function combat(): Machine {
  let turn = 0;
  let spin = 0;
  const rolling = wheels(
    [
      {
        x: 1066,
        y: 455,
        rx: 62,
        ry: 172,
        deep: [-152, -10],
        hub: true,
        seen: [
          [838, 250],
          [1140, 250],
          [1140, 660],
          [992, 660],
          [850, 475],
        ],
      },
      {
        x: 1235,
        y: 310,
        rx: 45,
        ry: 140,
        deep: [-105, -10],
        hub: true,
        seen: [
          [1084, 150],
          [1290, 150],
          [1290, 460],
          [1206, 455],
          [1146, 270],
          [1084, 235],
        ],
      },
      {
        x: 240,
        y: 365,
        rx: 55,
        ry: 132,
        deep: [-150, 8],
        seen: [
          [28, 225],
          [300, 225],
          [288, 248],
          [165, 393],
          [48, 500],
          [28, 500],
        ],
      },
      {
        x: 745,
        y: 235,
        rx: 45,
        ry: 98,
        deep: [-75, 0],
        seen: [
          [640, 130],
          [795, 130],
          [795, 198],
          [690, 198],
          [645, 150],
        ],
      },
    ],
    () => turn,
  );
  const middle: Point = [493, 230];
  const side: Point = [150, -20];
  const up: Point = [38, -232];
  const area = side[0] * up[1] - side[1] * up[0];
  const radius = (x: number, y: number) => {
    const dx = x - middle[0];
    const dy = y - middle[1];
    return Math.hypot(
      (dx * up[1] - dy * up[0]) / area,
      (side[0] * dy - side[1] * dx) / area,
    );
  };
  /** Everything of the blade that is not behind the frame, the axle or the wedge. */
  const blade: Point[] = [
    [325, -8],
    [664, -8],
    [664, 168],
    [582, 176],
    [524, 186],
    [516, 290],
    [546, 302],
    [510, 436],
    [484, 478],
    [366, 464],
    [366, 424],
    [326, 404],
  ];
  const teeth = 18;
  return {
    hum: { name: "saw", volume: 0.34 },
    tick(time) {
      turn = -time * 3.4;
      // The blade needs a moment to reach full speed.
      spin = -8.5 * (time - 1.1 * (1 - Math.exp(-time / 1.1)));
    },
    shake: (time) =>
      (Math.sin(time * 71) + Math.sin(time * 47)) *
      0.0022 *
      Math.min(1, time / 2),
    adopt(x, y) {
      if (within(x, y, blade) && radius(x, y) < 1.04) return false;
      return rolling.adopt(x, y);
    },
    build(cell, add) {
      rolling.build(cell, add);
      const step = cell / 190;
      for (let r = 0.12; r < 1; r += step) {
        const around = Math.round((TAU * r) / step);
        for (let j = 0; j < around; j++) {
          const start = (j / around) * TAU;
          const tooth = fract((start / TAU) * teeth);
          // Each tooth rises slowly and drops at once.
          if (r > 0.84 && (tooth > 0.72 || r > 0.84 + tooth * 0.24)) continue;
          const slot = fract((start / TAU) * 6);
          let tone = r > 0.84 ? 1 : r > 0.8 ? 0.8 : 0.34;
          if (r > 0.5 && r < 0.76 && slot < 0.2) tone = 0.9;
          if (r > 0.34 && r < 0.42) tone = slot < 0.3 ? 1 : 0.6;
          add(tone, (pen) => {
            const at = start + spin;
            const a = Math.cos(at) * r;
            const b = Math.sin(at) * r;
            pen.x = middle[0] + side[0] * a + up[0] * b;
            pen.y = middle[1] + side[1] * a + up[1] * b;
            pen.size = within(pen.x, pen.y, blade) ? 0.7 + tone * 0.4 : 0;
          });
        }
      }
    },
  };
}

/** Lifts a block from the floor to a shelf and back, with the joints solved to reach it. */
function robotArm(): Machine {
  const shoulder: Point = [745, 380];
  const elbow: Point = [650, 200];
  const wrist: Point = [435, 80];
  const block: Point = [55, 199];
  const upper = Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1]);
  const fore = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]);
  const angleOf = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const upperRest = angleOf(shoulder, elbow);
  const foreRest = angleOf(elbow, wrist);

  // time, reach x, reach y, hand turn, hand open, block held
  const down = -0.8;
  const steps = [
    [0, 235, 500, down, 1, 0],
    [1.1, 235, 655, down, 1, 0],
    [1.5, 235, 655, down, 0, 1],
    [2.6, 235, 480, down, 0, 1],
    [4.0, 75, 185, 0, 0, 1],
    [4.8, 75, 284, 0, 0, 1],
    [5.2, 75, 284, 0, 1, 0],
    [6.0, 215, 262, 0, 1, 0],
    [6.6, 215, 262, 0, 1, 0],
    [7.4, 75, 284, 0, 1, 0],
    [7.8, 75, 284, 0, 0, 1],
    [8.6, 75, 185, 0, 0, 1],
    [10.0, 235, 480, down, 0, 1],
    [10.9, 235, 655, down, 0, 1],
    [11.3, 235, 655, down, 1, 0],
    [12.2, 235, 500, down, 1, 0],
  ];
  const period = 12.2;
  const floor: Point = [235, 655];
  const shelf: Point = [75, 284];

  /** A joint: where its part was, where it is now and how far it turned. */
  const joint = (from: Point) => ({ from, x: from[0], y: from[1], c: 1, s: 0 });
  type Joint = ReturnType<typeof joint>;
  const set = (at: Joint, x: number, y: number, turn: number) => {
    at.x = x;
    at.y = y;
    at.c = Math.cos(turn);
    at.s = Math.sin(turn);
  };
  const joints = {
    upper: joint(shoulder),
    fore: joint(elbow),
    hand: joint(wrist),
    top: joint([230, 108]),
    bottom: joint([232, 182]),
    block: joint(block),
  };
  const put = (pen: Pen, at: Joint, x: number, y: number) => {
    const dx = x - at.from[0];
    const dy = y - at.from[1];
    pen.x = at.x + dx * at.c - dy * at.s;
    pen.y = at.y + dx * at.s + dy * at.c;
    pen.size = 1;
  };
  const pick = (x: number, y: number) => {
    if (x < 113 && y > 153) return joints.block;
    if (x < 220) return y < 150 ? joints.top : joints.bottom;
    if (y >= 345) return null;
    if (x < 413) return joints.hand;
    return x < 706 && y < 250 ? joints.fore : joints.upper;
  };

  return {
    hum: null,
    cues: {
      period,
      at: [
        [0.05, "servo", 0.4],
        [1.25, "grip", 0.5],
        [1.6, "servo", 0.4],
        [2.75, "servo", 0.34],
        [4.95, "grip", 0.45],
        [5.3, "servo", 0.3],
        [6.65, "servo", 0.34],
        [7.55, "grip", 0.5],
        [7.9, "servo", 0.36],
        [8.8, "servo", 0.36],
        [11.05, "grip", 0.45],
      ],
    },
    tick(time) {
      const now = time % period;
      let i = 0;
      while (i < steps.length - 2 && now >= steps[i + 1][0]) i++;
      const a = steps[i];
      const b = steps[i + 1];
      const n = Math.min(1, (now - a[0]) / (b[0] - a[0]));
      const ease = n * n * (3 - 2 * n);
      const at = (k: number) => a[k] + (b[k] - a[k]) * ease;
      const tipX = at(1);
      const tipY = at(2);
      const turn = at(3);
      const open = at(4);
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const gx = block[0] - wrist[0];
      const gy = block[1] - wrist[1];
      const wx = tipX - (gx * c - gy * s);
      const wy = tipY - (gx * s + gy * c);

      // Two bones and a target: the law of cosines gives the elbow, kept above the line.
      const dx = wx - shoulder[0];
      const dy = wy - shoulder[1];
      const reach = Math.min(upper + fore - 1, Math.hypot(dx, dy));
      const bend = Math.acos(
        Math.min(
          1,
          (upper * upper + reach * reach - fore * fore) / (2 * upper * reach),
        ),
      );
      const first = Math.atan2(dy, dx) + bend;
      const ex = shoulder[0] + Math.cos(first) * upper;
      const ey = shoulder[1] + Math.sin(first) * upper;
      const second = Math.atan2(wy - ey, wx - ex);
      const hx = ex + Math.cos(second) * fore;
      const hy = ey + Math.sin(second) * fore;
      set(joints.upper, shoulder[0], shoulder[1], first - upperRest);
      set(joints.fore, ex, ey, second - foreRest);
      set(joints.hand, hx, hy, turn);
      const pen = { x: 0, y: 0, size: 1 };
      for (const [finger, sign] of [
        [joints.top, 1],
        [joints.bottom, -1],
      ] as const) {
        put(pen, joints.hand, finger.from[0], finger.from[1]);
        set(finger, pen.x, pen.y, turn + sign * open * 0.34);
      }
      // The block leaves with the hand and stays where the hand opened.
      if (a[5] && b[5]) set(joints.block, tipX, tipY, 0);
      else {
        const home = now > 4.5 && now < 8.2 ? shelf : floor;
        set(joints.block, home[0], home[1], 0);
      }
    },
    adopt(x, y) {
      const at = pick(x, y);
      return at && ((pen) => put(pen, at, x, y));
    },
    build(cell, add) {
      const fill = (x0: number, y0: number, x1: number, y1: number) => {
        for (let y = y0 + cell / 2; y < y1; y += cell)
          for (let x = x0 + cell / 2; x < x1; x += cell) {
            const px = x;
            const py = y;
            add(0.7, (pen) => {
              pen.x = px;
              pen.y = py;
              pen.size = 1;
            });
          }
      };
      fill(-5, 334, 155, 356);
      fill(8, 356, 26, 702);
      fill(124, 356, 142, 702);
      fill(-40, 702, 430, 714);
    },
  };
}

export const machines: Record<string, () => Machine> = {
  "line-robot": lineFollower,
  "robot-arm": robotArm,
  robot: combat,
};
