import { CanvasTexture, LinearFilter } from "three";

/** Pixels of the portrait, which is 1254 wide, to the units of its shape. */
const at = (x: number, y: number) => [(x - 627) / 627, (627 - y) / 627];
/** From each ear, past the jaw, to where the two wires meet on the chest. */
const sides = [
  [at(427, 628), at(424, 720), at(428, 850), at(478, 985), at(640, 1128)],
  [at(868, 626), at(872, 720), at(868, 850), at(812, 985), at(652, 1128)],
];
/** The meeting point, and the single cable below it. */
const cable = [at(646, 1150), at(652, 1290), at(640, 1480)];
const step = 0.004;

/** A smooth line through the points, as evenly spaced samples of x and y. */
function trace(points: number[][]) {
  const fine: number[][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      (k) => points[Math.max(0, Math.min(points.length - 1, i + k))],
    );
    for (let n = 0; n < 60; n++) {
      const t = n / 60;
      fine.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t),
        ),
      );
    }
  }
  const line = [fine[0]];
  let gone = 0;
  for (let i = 1; i < fine.length; i++) {
    const [x, y] = fine[i - 1];
    gone += Math.hypot(fine[i][0] - x, fine[i][1] - y);
    if (gone >= step) {
      line.push(fine[i]);
      gone -= step;
    }
  }
  return line;
}

const size = 1024;

/**
 * White wired earphones, drawn onto the portrait. They thread up from below the
 * picture, along their own line, until each bud sits in its ear. Red holds the
 * light on them, green how far along the wire a point is, for the beat to run up.
 */
export function makeEarphones() {
  const lines = sides.map((side) => trace([...side, ...cable]));
  const joint = trace(sides[0]).length;
  const longest = Math.max(...lines.map((line) => line.length));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  pen.lineCap = pen.lineJoin = "round";
  const texture = new CanvasTexture(canvas);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.premultiplyAlpha = true;

  const px = ([x, y]: number[]) => [((x + 1) / 2) * size, ((1 - y) / 2) * size];
  const ink = (light: number, along: number) =>
    `rgb(${Math.round(light * 255)} ${Math.round((along / longest) * 255)} 0)`;

  const draw = (worn: number, loose: boolean) => {
    pen.clearRect(0, 0, size, size);
    if (worn <= 0) return texture;
    for (const [side, line] of lines.entries()) {
      const last = line.length - 1;
      const shift = (1 - worn) * (last + 12);
      const place = (along: number) => {
        const k = Math.min(last, along + shift);
        const low = Math.min(last - 1, Math.floor(k));
        const [a, b] = [line[low], line[low + 1]];
        const over = (along + shift - k) * step;
        return px([
          a[0] + (b[0] - a[0]) * (k - low),
          a[1] + (b[1] - a[1]) * (k - low) - over,
        ]);
      };
      const end = side || loose ? joint + 4 : last;
      // A soft shadow first, then the wire, then the light along its middle.
      for (const [width, light, dx, dy, alpha] of [
        [8.5, 0, 3, 4, 0.28],
        [6.4, 0.8, 0, 0, 1],
        [2.4, 1, -0.9, -0.6, 1],
      ]) {
        pen.globalAlpha = alpha;
        pen.lineWidth = width;
        for (let i = 24; i < end; i += 5) {
          const [x0, y0] = place(i);
          const [x1, y1] = place(i + 5.4);
          pen.strokeStyle = ink(light, i);
          pen.beginPath();
          pen.moveTo(x0 + dx, y0 + dy);
          pen.lineTo(x1 + dx, y1 + dy);
          pen.stroke();
        }
      }
      // The stem, and the bud in the ear.
      const [x, y] = place(0);
      const inward = side ? -1 : 1;
      const part = (
        width: number,
        light: number,
        from: number[],
        to: number[],
        alpha = 1,
      ) => {
        pen.globalAlpha = alpha;
        pen.lineWidth = width;
        pen.strokeStyle = ink(light, 0);
        pen.beginPath();
        pen.moveTo(x + from[0] * inward, y + from[1]);
        pen.lineTo(x + to[0] * inward, y + to[1]);
        pen.stroke();
      };
      part(20, 0, [4, 6], [3, 58], 0.25);
      part(12, 0.82, [1, 6], [0, 58]);
      part(4, 1, [-2, 8], [-3, 56]);
      part(31, 0.86, [2, -4], [2, 4]);
      part(17, 1, [-1, -7], [-1, -3]);
      part(9, 0.42, [9, -2], [9, 4]);
    }
    if (worn > 0.99) {
      const [x, y] = px(lines[0][joint]);
      pen.globalAlpha = 1;
      pen.lineWidth = 14;
      pen.strokeStyle = ink(0.86, joint);
      pen.beginPath();
      pen.moveTo(x, y - 6);
      pen.lineTo(x, y + 14);
      pen.stroke();
    }
    return texture;
  };

  let going = 0;
  let drawn = "";
  const [x, y] = lines[0][joint + 7];
  return {
    texture,
    /** Where the loose wire begins, on the portrait. */
    knot: { x, y },
    /** The loose wire hangs there, so the picture leaves its own out. */
    cable: false,
    /** 1 once the buds are in. */
    threaded: () => going,
    /** Returns true in the frame in which the buds reach the ears. */
    frame(wear: boolean, delta: number, seen: boolean) {
      const before = going;
      // Nobody sees it happen elsewhere on the page, so there it is just done.
      going = seen
        ? Math.max(0, Math.min(1, going + (wear ? delta / 1.25 : -delta / 0.8)))
        : wear
          ? 1
          : 0;
      const worn = 1 - Math.pow(1 - going, 2.6);
      const key = worn.toFixed(4) + this.cable;
      if (seen && key !== drawn) {
        drawn = key;
        draw(worn, this.cable).needsUpdate = true;
      }
      return seen && wear && before < 1 && going === 1;
    },
    stop: () => texture.dispose(),
  };
}
