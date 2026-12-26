import {
  ClampToEdgeWrapping,
  LinearFilter,
  Texture,
  CanvasTexture,
  Vector4,
} from "three";

export interface Title {
  texture: Texture;
  /** Left, bottom, width and height, as shares of the screen from its lower left. */
  box: Vector4;
}

/** The stretches a canvas can name are the only ones a title may use. */
const stretches: Record<string, string> = {
  "62.5%": "extra-condensed",
  "75%": "condensed",
  "87.5%": "semi-condensed",
  "100%": "normal",
  "112.5%": "semi-expanded",
  "125%": "expanded",
};

/**
 * The big titles belong to the picture, so they can be torn with it. This draws
 * the real heading, letter by letter, exactly where the page has it.
 */
export function drawTitle(id: string, ratio: number): Title | null {
  const holders = document.querySelectorAll<HTMLElement>(`[data-melt="${id}"]`);
  if (!holders.length) return null;
  const marks: {
    text: string;
    x: number;
    y: number;
    font: string;
    ascent: number;
    tall: number;
  }[] = [];
  const range = document.createRange();
  for (const holder of holders) {
    const stage = holder.closest("[data-act], [data-scene]")!;
    const origin = stage.getBoundingClientRect();
    const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const style = getComputedStyle(node.parentElement!);
      const family = style.fontFamily;
      const font = `${style.fontWeight} ${stretches[style.fontStretch] ?? "normal"} ${style.fontSize} ${family}`;
      const upper = style.textTransform === "uppercase";
      const text = node.nodeValue!;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        if (!box.width) continue;
        marks.push({
          text: upper ? text[i].toUpperCase() : text[i],
          x: box.left - origin.left,
          y: box.top - origin.top,
          font,
          ascent: 0,
          tall: box.height,
        });
      }
    }
  }
  if (!marks.length) return null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  let [left, top, right, bottom] = [1e5, 1e5, -1e5, -1e5];
  for (const mark of marks) {
    context.font = mark.font;
    const {
      fontBoundingBoxAscent: up,
      fontBoundingBoxDescent: down,
      width,
    } = context.measureText(mark.text);
    mark.ascent = (mark.tall - up - down) / 2 + up;
    left = Math.min(left, mark.x);
    right = Math.max(right, mark.x + width);
    top = Math.min(top, mark.y);
    bottom = Math.max(bottom, mark.y + mark.tall);
  }
  const pad = 6;
  left -= pad;
  top -= pad;
  right += pad;
  bottom += pad;
  canvas.width = Math.max(1, Math.ceil((right - left) * ratio));
  canvas.height = Math.max(1, Math.ceil((bottom - top) * ratio));
  context.scale(ratio, ratio);
  context.fillStyle = "#000";
  context.fillRect(0, 0, right - left, bottom - top);
  context.fillStyle = "#fff";
  context.textBaseline = "alphabetic";
  for (const { text, x, y, font, ascent } of marks) {
    context.font = font;
    context.fillText(text, x - left, y - top + ascent);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  const { innerWidth: wide, innerHeight: high } = window;
  return {
    texture,
    box: new Vector4(
      left / wide,
      1 - bottom / high,
      (right - left) / wide,
      (bottom - top) / high,
    ),
  };
}
