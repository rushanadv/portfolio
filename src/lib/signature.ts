/**
 * "Rushan", written by hand: the path of the pen, upright, with the baseline at 0
 * and small letters 100 high. A point given twice is a sharp turn.
 */
const strokes: [number, number][][] = [
  // The stem of the R.
  [
    [42, -262],
    [34, -200],
    [22, -110],
    [8, -20],
    [-14, 32],
    [-52, 44],
    [-74, 20],
  ],
  // Its bowl and leg, then the rest of the name without lifting the pen.
  [
    [-78, -168],
    [-70, -232],
    [0, -284],
    [100, -290],
    [168, -244],
    [150, -172],
    [84, -132],
    [34, -128],
    [34, -128],
    [84, -92],
    [128, -34],
    [172, 0],
    [214, -28],
    // u
    [246, -98],
    [246, -98],
    [240, -40],
    [258, -2],
    [296, -14],
    [330, -98],
    [330, -98],
    [326, -36],
    [342, 0],
    [376, -22],
    // s
    [424, -116],
    [424, -116],
    [434, -70],
    [452, -32],
    [434, 0],
    [400, -8],
    [400, -8],
    [452, -2],
    [500, -58],
    // h
    [556, -190],
    [562, -262],
    [540, -282],
    [520, -232],
    [512, -110],
    [506, 0],
    [506, 0],
    [522, -58],
    [558, -98],
    [580, -72],
    [576, -24],
    [594, 0],
    [628, -28],
    // a
    [700, -88],
    [668, -102],
    [630, -62],
    [636, -8],
    [676, -10],
    [710, -92],
    [710, -92],
    [706, -32],
    [722, 0],
    [752, -26],
    // n
    [786, -96],
    [786, -96],
    [780, 0],
    [780, 0],
    [796, -58],
    [834, -98],
    [856, -70],
    [854, -22],
    [878, 2],
    [940, -26],
    [1040, -92],
    [1130, -128],
  ],
  // The line below.
  [
    [1010, 34],
    [760, 52],
    [420, 74],
    [130, 112],
    [70, 134],
    [150, 132],
    [520, 92],
    [1000, 78],
    [1180, 70],
  ],
];
const slant = 0.3;

export interface Ink {
  x: number;
  y: number;
  /** Width of the line here. */
  w: number;
  /** When the pen gets here, in seconds. */
  t: number;
  /** The pen comes down here. */
  down: boolean;
}

/** The whole signature as short pieces of line, and how long it takes to write. */
export function sign() {
  const ink: Ink[] = [];
  let time = 0;
  strokes.forEach((points, s) => {
    const path: { x: number; y: number }[] = [];
    const at = (i: number) => {
      const [x, y] = points[Math.max(0, Math.min(points.length - 1, i))];
      return { x: x - y * slant, y };
    };
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const gap = (p: typeof a, q: typeof a) =>
        Math.sqrt(Math.hypot(p.x - q.x, p.y - q.y));
      const mid = gap(b, c);
      if (!mid) continue;
      const before = gap(a, b);
      const after = gap(c, d);
      // Centripetal curve: smooth, without loops at the sharp turns.
      const slope = (k: "x" | "y") => [
        before
          ? ((b[k] - a[k]) / before - (c[k] - a[k]) / (before + mid)) * mid +
            (c[k] - b[k])
          : c[k] - b[k],
        after
          ? ((d[k] - c[k]) / after - (d[k] - b[k]) / (mid + after)) * mid +
            (c[k] - b[k])
          : c[k] - b[k],
      ];
      const [x0, x1] = slope("x");
      const [y0, y1] = slope("y");
      const steps = Math.ceil((mid * mid) / 5);
      for (let n = 0; n < steps; n++) {
        const u = n / steps;
        const h1 = u * u * u - 2 * u * u + u;
        const h2 = u * u * (3 - 2 * u);
        const h3 = u * u * u - u * u;
        path.push({
          x: b.x + (c.x - b.x) * h2 + x0 * h1 + x1 * h3,
          y: b.y + (c.y - b.y) * h2 + y0 * h1 + y1 * h3,
        });
      }
    }
    const last = s === strokes.length - 1;
    let width = 0;
    let speed = 0.4;
    path.forEach((point, i) => {
      const next = path[Math.min(i + 1, path.length - 1)];
      const back = path[Math.max(0, i - 1)];
      const far = path[Math.min(i + 6, path.length - 1)];
      const length = Math.hypot(point.x - back.x, point.y - back.y);
      const fall =
        (next.y - back.y) / (Math.hypot(next.x - back.x, next.y - back.y) || 1);
      // Heavy going down, light going up, and thin where the pen lands and leaves.
      const press = last ? 9 : 6 + 16 * Math.max(0, fall);
      const ends = Math.min(1, (i + 2) / 14, (path.length - i) / (s ? 60 : 24));
      width += (press - width) * 0.13;
      // The hand slows down into every turn.
      const turn =
        Math.hypot(far.x - point.x, far.y - point.y) /
        (path.slice(i, i + 6).reduce((sum, p, n) => {
          const q = path[Math.min(i + n + 1, path.length - 1)];
          return sum + Math.hypot(q.x - p.x, q.y - p.y);
        }, 0) || 1);
      speed += ((last ? 1.9 : 0.45 + 0.75 * turn ** 3) - speed) * 0.1;
      time += length / (speed * 1650);
      ink.push({
        ...point,
        w: Math.max(1.5, width * ends ** 0.7),
        t: time,
        down: i === 0,
      });
    });
    time += last ? 0 : 0.13;
  });
  return { ink, length: time };
}
