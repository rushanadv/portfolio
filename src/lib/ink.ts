import { gsap } from "gsap";
import { scenes, sceneIndex } from "@/content/scenes";
import { play } from "./sound";
import { stage } from "./stage";

const colours = [
  "robotics",
  "liferpg",
  "robot-arm",
  "vaani",
  "docsdrive",
  "fasalsathi",
].map((id) => scenes[sceneIndex(id)].ground);
const slam = 0.2;
const flight = 0.85;
const most = 26;

interface Letter {
  letter: string;
  colour: string;
  born: number;
  x: number;
  y: number;
  lean: number;
  /** Where on the face it goes, in the portrait's own units. */
  toX: number;
  toY: number;
}

/**
 * Written letters slam down huge beside the form, then fly into the face, which
 * is made of them from then on.
 */
export function startInk(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")!;
  const family = getComputedStyle(canvas).fontFamily;
  const letters: Letter[] = [];
  let next = 0;
  let width = 0;
  let height = 0;
  let running = false;

  const frame = () => {
    const now = performance.now() / 1000;
    context.clearRect(0, 0, width, height);
    const { wide, tall } = scenes[sceneIndex("contact")];
    const aspect = width / height;
    const pose = aspect < 0.9 ? tall : wide;
    const full = height * (aspect < 0.9 ? 0.2 : 0.44);
    for (let i = 0; i < letters.length; i++) {
      const item = letters[i];
      const age = now - item.born;
      if (age < 0) continue;
      const fly = Math.max(0, (age - slam) / (flight - slam));
      if (fly >= 1) {
        stage.strikes.push({ letter: item.letter, x: item.toX, y: item.toY });
        letters.splice(i--, 1);
        continue;
      }
      const goalX =
        ((pose.x * aspect + item.toX * pose.s) / aspect + 1) * 0.5 * width;
      const goalY = (1 - pose.y - item.toY * pose.s) * 0.5 * height;
      const pull = fly * fly * (3 - 2 * fly);
      const size = full * Math.pow(1 - fly, 1.7) + 9;
      const hit = Math.min(1, age / slam);
      // Falls as a tall column, squashes on impact, then stands.
      const tallness =
        hit < 0.6 ? 3.4 - hit * 4.6 : 0.64 + ((hit - 0.6) / 0.4) * 0.5;
      context.save();
      context.translate(
        item.x + (goalX - item.x) * pull,
        item.y +
          (goalY - item.y) * pull -
          Math.sin(pull * Math.PI) * full * 0.3,
      );
      context.rotate(item.lean * (1 - pull) + pull * item.lean * 8);
      context.scale((size / 100) * 0.7, (size / 100) * tallness);
      context.fillStyle = item.colour;
      context.fillText(item.letter, 0, 0);
      context.restore();
    }
    if (letters.length) return;
    gsap.ticker.remove(frame);
    context.clearRect(0, 0, width, height);
    running = false;
  };

  const start = () => {
    if (running) return;
    running = true;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.font = `850 100px ${family}`;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    gsap.ticker.add(frame);
  };

  return {
    /** Text that was just written in this field. */
    write(text: string, field: HTMLElement) {
      const marks = [...text].filter((letter) => /[\p{L}\p{N}]/u.test(letter));
      if (!marks.length) return;
      start();
      const box = field.getBoundingClientRect();
      const phone = width / height < 0.9;
      const now = performance.now() / 1000;
      marks.slice(0, most - letters.length).forEach((letter, i) => {
        const turn = Math.random() * Math.PI * 2;
        const reach = Math.sqrt(Math.random());
        next++;
        letters.push({
          letter: letter.toUpperCase(),
          colour: colours[next % colours.length],
          born: now + i * 0.035,
          x: phone
            ? width * (0.2 + ((next * 0.37) % 0.65))
            : box.right + width * (0.05 + ((next * 0.37) % 0.13)),
          y: Math.min(
            height * 0.96,
            Math.max(height * 0.4, phone ? box.top - 24 : box.bottom),
          ),
          lean: (Math.random() - 0.5) * 0.3,
          toX: Math.cos(turn) * reach * 0.36,
          toY: 0.12 + Math.sin(turn) * reach * 0.48,
        });
      });
      void play("tick", 0.4);
    },
    stop() {
      gsap.ticker.remove(frame);
      letters.length = 0;
    },
  };
}
