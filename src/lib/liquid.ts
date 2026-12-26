import {
  Color,
  HalfFloatType,
  LinearSRGBColorSpace,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type IUniform,
} from "three";
import { scenes, type Pose, type Scene } from "@/content/scenes";
import { site } from "@/content/site";
import type { ContributionDay } from "./contributionData";
import { makeEarphones } from "./earphones";
import { watchHold } from "./hold";
import { flowShader, full, lensShader, worldShader } from "./liquidShaders";
import { keepPace } from "./pace";
import { openFoundry } from "./foundry";
import { nothingAt, picture, stillTexture } from "./pictures";
import { hearMusic, hum, play, plugged, setTone, wearing } from "./sound";
import { paintStage, stage, updateStage } from "./stage";
import { drawTitle, type Title } from "./titles";

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a: number, b: number, n: number) => {
  const x = clamp((n - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const toward = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);
const paint = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace);

const looks = scenes.map(({ ground, ink }) => ({
  ground: paint(ground),
  ink: paint(ink),
}));

/** The sculpture of a scene, if it has one. */
const solidOf = ({ shape }: Scene) =>
  shape === "portrait" || shape === "nothing" ? "" : shape;
const isDark = (index: number) => looks[index].ground.g < 0.3;

/** Draws the page's picture: people, words and sculptures, and the liquid between them. */
export async function startLiquid(
  canvas: HTMLCanvasElement,
  days: ContributionDay[],
  first: number,
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    depth: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const sharpest = Math.min(window.devicePixelRatio, small ? 1.6 : 1.75);
  let ratio = sharpest;

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plane = new PlaneGeometry(2, 2);
  const pass = (fragmentShader: string, uniforms: Record<string, IUniform>) => {
    const material = new ShaderMaterial({
      vertexShader: full,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    });
    const mesh = new Mesh(plane, material);
    mesh.frustumCulled = false;
    const scene = new ThreeScene();
    scene.add(mesh);
    return {
      uniforms,
      scene,
      draw(target: WebGLRenderTarget | null) {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      },
      stop: () => material.dispose(),
    };
  };

  const nothing = nothingAt();
  const earphones = makeEarphones();
  const [cut, depth, helmet] = await Promise.all([
    picture(site.portraitCut),
    picture(site.portraitDepth),
    picture(site.helmet),
  ]);
  const cutTexture = stillTexture(cut);
  const depthTexture = stillTexture(depth);
  const helmetTexture = stillTexture(helmet);

  const value = <T>(value: T) => ({ value });
  const side = (name: "A" | "B") => ({
    [`uGround${name}`]: value(new Color()),
    [`uInk${name}`]: value(new Color()),
    [`tTitle${name}`]: value<Texture>(nothing),
    [`uBox${name}`]: value(new Vector4(0, 0, 1, 1)),
    [`uTitle${name}`]: value(0),
    [`uFace${name}`]: value(0),
    [`uWorn${name}`]: value(0),
    [`uPose${name}`]: value(new Vector4(0, 0, 1, 0)),
  });
  const world = pass(worldShader(small ? 8 : 12), {
    ...side("A"),
    ...side("B"),
    uAspect: value(1),
    uTime: value(0),
    uSweep: value(0),
    uMix: value(0),
    uLook: value(new Vector2()),
    tFace: value(cutTexture),
    tDepth: value(depthTexture),
    tWire: value(earphones.texture),
    tHelmet: value(helmetTexture),
    tFlow: value<Texture>(nothing),
    uFit: value(new Vector3(0.02, 0.175, 0.787)),
    uAbout: value(0),
    uRead: value(0.5),
    uClear: value(0),
    uBeats: value(new Vector4(9, 9, 9, 9)),
    uWorn: value(0),
    uGlitch: value(0),
    uNod: value(0),
    uFoot: value(0.02),
    uLoose: value(1),
    tSolidA: value<Texture>(nothing),
    tSolidB: value<Texture>(nothing),
    uShowA: value(0),
    uShowB: value(0),
    uPulse: value(0),
    tScreen: value<Texture>(nothing),
    uOpen: value(0),
    uScreen: value(1.6),
    uHole: value(new Vector2()),
  });
  const u = world.uniforms;

  const flowOptions = { type: HalfFloatType, depthBuffer: false };
  let flowFrom = new WebGLRenderTarget(256, 144, flowOptions);
  let flowTo = new WebGLRenderTarget(256, 144, flowOptions);
  const flow = pass(flowShader, {
    tFlow: value<Texture>(flowFrom.texture),
    uAt: value(new Vector2(-1, -1)),
    uPush: value(new Vector2()),
    uAspect: value(1),
    uKeep: value(0.95),
    uSize: value(0.012),
    uFrom: value(new Vector2(-1, -1)),
    uWipe: value(0),
    uReach: value(0.2),
    uHeal: value(0),
  });
  const picture1 = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  const lens = pass(lensShader, {
    tWorld: value(picture1.texture),
    tFlow: value<Texture>(flowFrom.texture),
    uTime: value(0),
    uVelocity: value(0),
    uAspect: value(1),
    uGrain: value(0.032),
  });

  const root = document.documentElement;
  let aspect = 1;
  let tall = false;
  const foundry = openFoundry(renderer, {
    counts: days.map(({ count }) => count),
    font: getComputedStyle(root).getPropertyValue("--poured"),
    small,
  });
  u.tSolidA.value = foundry.textures.A;
  u.tSolidB.value = foundry.textures.B;
  const titles = new Map<number, Title | null>();
  const forgetTitles = () => {
    for (const title of titles.values()) title?.texture.dispose();
    titles.clear();
  };
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    // The canvas can be taller than the window on phones, but its top is the same.
    aspect = width / height;
    tall = window.innerWidth / window.innerHeight < 0.9;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    picture1.setSize(canvas.width, canvas.height);
    foundry.size(canvas.width, canvas.height);
    for (const { uniforms } of [world, flow, lens])
      uniforms.uAspect.value = aspect;
    forgetTitles();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  void document.fonts.ready.then(forgetTitles);
  const relayout = new ResizeObserver(forgetTitles);
  relayout.observe(document.body);

  // Pictures and sculptures come in when they are near.
  const screens = new Map<string, Promise<Texture | null>>();
  const seen = new Map<string, Texture>();
  const develop = (src: string): Promise<Texture | null> => {
    const begun = screens.get(src);
    if (begun) return begun;
    {
      const work = picture(src).then(
        (image) => {
          const texture = stillTexture(image);
          seen.set(src, texture);
          return texture;
        },
        () => {
          screens.delete(src);
          return null;
        },
      );
      screens.set(src, work);
      return work;
    }
  };
  const prepare = async (index: number) => {
    const scene = scenes[index];
    if (!scene || stopped) return;
    const shape = solidOf(scene);
    const screen = scene.screen ? await develop(scene.screen) : null;
    if (shape) await foundry.cast(shape, screen, isDark(index));
  };
  /** How far each side has come out of the melt. */
  const grown = { A: 0, B: 0, shapeA: "", shapeB: "" };

  // The pointer turns the picture a little, and tears it where it moves.
  const pointer = { x: 0.5, y: 0.5, seen: false };
  const last = { x: 0.5, y: 0.5 };
  const look = new Vector2();
  const goal = new Vector2();
  const point = (x: number, y: number) => {
    pointer.x = x / canvas.clientWidth;
    pointer.y = 1 - y / canvas.clientHeight;
    if (!pointer.seen) Object.assign(last, pointer);
    pointer.seen = true;
  };
  const events = new AbortController();
  const quiet = { passive: true, signal: events.signal };
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      point(event.clientX, event.clientY);
      goal.set(pointer.x * 2 - 1, pointer.y * 2 - 1);
    },
    quiet,
  );
  window.addEventListener(
    "touchstart",
    ({ touches: [touch] }) => {
      pointer.seen = false;
      point(touch.clientX, touch.clientY);
    },
    quiet,
  );
  window.addEventListener(
    "touchmove",
    ({ touches: [touch] }) => point(touch.clientX, touch.clientY),
    quiet,
  );
  document.documentElement.addEventListener(
    "pointerleave",
    () => goal.set(0, 0),
    quiet,
  );

  // Press and hold: the liquid opens, and the real thing is behind it.
  const opening = { down: false, value: 0, index: -1 };
  const canOpen = () => {
    const { screen } = scenes[stage.from];
    return (
      !!screen &&
      seen.has(screen) &&
      stage.mix < 0.03 &&
      stage.fade > 0.6 &&
      !stage.station
    );
  };
  const open = (x: number, y: number) => {
    if (!canOpen()) return;
    const texture = seen.get(scenes[stage.from].screen!)!;
    const { width, height } = texture.image as HTMLImageElement;
    opening.index = stage.from;
    opening.down = true;
    u.tScreen.value = texture;
    u.uScreen.value = width / height;
    u.uHole.value.set((x * 2 - 1) * aspect, y * 2 - 1);
    root.classList.add("has-held", "looking");
    void play("bloom", 0.45);
    setTone(620);
  };
  const close = () => {
    if (!opening.down) return;
    opening.down = false;
    root.classList.remove("looking");
    void play("thud", 0.35);
    setTone(scenes[stage.from].tone);
  };
  const hold = watchHold({
    hit: canOpen,
    start: () => open(pointer.x, pointer.y),
    end: close,
  });
  let peeking = false;

  const poseOf = (scene: Scene, time: number): Pose => {
    const pose = { r: 0, ...scene[tall ? "tall" : "wide"] };
    if (stage.listed && !tall)
      Object.assign(pose, { x: 0.46, y: 0.2, s: pose.s * 0.7 });
    if (solidOf(scene) && scene.shape !== "commits")
      pose.y += Math.sin(time * 0.7) * 0.01;
    return pose;
  };
  const between = (a: Pose, b: Pose, n: number): Pose => ({
    x: a.x + (b.x - a.x) * n,
    y: a.y + (b.y - a.y) * n,
    s: a.s + (b.s - a.s) * n,
    r: (a.r ?? 0) + ((b.r ?? 0) - (a.r ?? 0)) * n,
  });
  const put = (target: Vector4, { x, y, s, r = 0 }: Pose) =>
    target.set(x * aspect, y, s, r);

  let heard = 0;
  let pulse = 0;
  let nod = 0;
  let bow = 0;
  let glitch = 0;
  let rest = 0;
  let stroke = 0;
  let on = 0;
  let jack = plugged();
  let startled = 9;
  let power = 0;
  let humming = false;
  let reached = false;
  let previousY = window.scrollY;
  let stopped = false;
  const watchPace = keepPace((sharp) => {
    ratio = sharp ? sharpest : 1;
    resize();
  });

  const setSide = (name: "A" | "B", index: number, soft: number) => {
    const scene = scenes[index];
    const { ground, ink } = looks[index];
    u[`uGround${name}`].value.copy(ground);
    u[`uInk${name}`].value.copy(ink);
    // Colours that change in place, without a pour.
    if (soft) u[`uGround${name}`].value.lerp(looks[stage.to].ground, soft);
    if (!titles.has(index))
      titles.set(index, stage.station ? null : drawTitle(scene.id, ratio));
    const title = titles.get(index);
    u[`uTitle${name}`].value = title && !stage.station ? 1 - soft : 0;
    if (title) {
      u[`tTitle${name}`].value = title.texture;
      // Boxes are measured on the window. The canvas may be taller.
      const share = window.innerHeight / canvas.clientHeight;
      const { x, y, z, w } = title.box;
      u[`uBox${name}`].value.set(x, 1 - (1 - y) * share, z, w * share);
    }
    u[`uFace${name}`].value = scene.shape === "portrait" ? 1 : 0;
    u[`uWorn${name}`].value = scene.helmet && !stage.station ? 1 : 0;
  };

  const frame = (time: number, deltaMs: number) => {
    if (stopped) return;
    const delta = Math.min(deltaMs / 1000, 0.06);
    updateStage(delta, performance.now());
    paintStage();
    const { from, to, mix, sweep } = stage;
    const [a, b] = [scenes[from], scenes[to]];
    void prepare(from);
    void prepare(to);
    if (stage.entered) {
      void prepare(from + 1);
      void prepare(from - 1);
    }

    const soft = sweep === 0 && from !== to ? smooth(0.1, 0.9, mix) : 0;
    setSide("A", from, soft);
    if (from !== to) setSide("B", to, 0);
    u.uTime.value = lens.uniforms.uTime.value = time;
    u.uSweep.value = from === to ? 0 : sweep;

    // Where everything stands. The same thing in a new place only moves there.
    const [poseA, poseB] = [poseOf(a, time), poseOf(b, time)];
    const way = smooth(0, 1, mix);
    const move = between(poseA, poseB, way);
    const same = a.shape === b.shape;
    put(u.uPoseA.value, same ? move : poseA);
    put(u.uPoseB.value, same ? move : poseB);

    look.lerp(goal, toward(3.5, delta));
    u.uLook.value.copy(look);

    // The sculptures. Each turns in as it arrives, and away as it leaves.
    const formed = stage.fade * smooth(0.25, 0.9, stage.form);
    const near = mix < 0.5 ? a : b;
    const bots =
      (a.shape === "robot" ? 1 - mix : 0) + (b.shape === "robot" ? mix : 0);
    const wish =
      a.shape !== "robot" && b.shape !== "robot"
        ? 1
        : bots > 0.6 && stage.fade > 0.2
          ? near.throttled
            ? stage.throttle
            : 1
          : 0;
    power += (wish - power) * toward(3, delta);
    const [sa, sb] = [solidOf(a), from === to ? "" : solidOf(b)];
    const one = sa && sa === sb;
    const show = (
      side: "A" | "B",
      shape: string,
      scene: Scene,
      pose: Pose,
      part: number,
      spin: number,
    ) => {
      const key = `shape${side}` as const;
      if (grown[key] !== shape) {
        // What moves from one side to the other is not made again.
        const other = side === "A" ? "B" : "A";
        grown[side] = grown[`shape${other}`] === shape ? grown[other] : 0;
        grown[key] = shape;
      }
      const wanted = part * formed;
      let drawn = false;
      if (shape && wanted > 0.001) {
        drawn = foundry.draw(side, shape, time, delta, {
          pose,
          yaw:
            (scene.yaw ?? 0) +
            spin +
            look.x * 0.36 +
            Math.sin(time * 0.4) * 0.07,
          tip: (scene.tip ?? 0) - look.y * 0.14,
          power,
          kick: pulse,
        });
      }
      grown[side] = drawn ? Math.min(1, grown[side] + delta / 1.1) : 0;
      u[`uShow${side}`].value = wanted * smooth(0, 1, grown[side]);
    };
    if (one) {
      const turned = {
        ...b,
        yaw: (a.yaw ?? 0) + ((b.yaw ?? 0) - (a.yaw ?? 0)) * way,
        tip: (a.tip ?? 0) + ((b.tip ?? 0) - (a.tip ?? 0)) * way,
      };
      show("A", sa, turned, move, 1, 0);
      show("B", "", b, poseB, 0, 0);
    } else {
      // They overlap for a while, so there is always enough of them to see.
      show("A", sa, a, poseA, 1 - smooth(0.2, 0.92, mix), way * 1.5);
      show("B", sb, b, poseB, smooth(0.08, 0.8, mix), (way - 1) * 1.5);
    }
    u.uLoose.value = 1 - formed;

    // Music: rings of light on the face, and a shiver through the metal.
    const sound = hearMusic(time);
    const beats = u.uBeats.value as Vector4;
    beats.addScalar(delta);
    const ring = () => beats.set(0, beats.x, beats.y, beats.z);
    if (sound.beats !== heard) {
      heard = sound.beats;
      ring();
      pulse = 1;
      if (wearing()) nod = 1;
    }
    pulse *= Math.exp(-5 * delta);
    nod *= Math.exp(-6 * delta);
    u.uPulse.value = pulse;
    const face =
      (a.shape === "portrait" ? 1 - mix : 0) +
      (b.shape === "portrait" ? mix : 0);
    const about =
      (a.id === "about" ? 1 - way : 0) +
      (b.id === "about" && to !== from ? way : 0);
    u.uAbout.value = about;
    u.uClear.value = tall ? -9 : aspect * 0.12;
    u.uRead.value +=
      (0.95 - stage.read * 1.5 - u.uRead.value) * toward(7, delta);
    if (jack !== plugged()) {
      if (jack) {
        startled = 0;
        ring();
        glitch = 1;
      }
      jack = plugged();
    }
    startled += delta;
    const listening = wearing() && sound.playing && startled > 2.4 ? 1 : 0;
    bow += (listening - bow) * toward(2.5, delta);
    u.uNod.value = (nod * 0.012 + bow * 0.01) * (1 - about);
    for (const strike of stage.strikes.splice(0)) {
      ring();
      splash.push(strike);
    }

    const visible = face > 0.5 && stage.fade > 0.05 && stage.form > 0.7;
    if (wearing() !== reached && visible) {
      reached = wearing();
      glitch = 1;
    }
    if (earphones.frame(wearing(), delta, visible)) {
      void play("grip", 0.3);
      ring();
      glitch = 0.8;
    }
    glitch *= Math.exp(
      -(earphones.threaded() < 1 && wearing() ? 0.6 : 4) * delta,
    );
    u.uWorn.value = earphones.threaded();
    u.uGlitch.value = glitch > 0.02 ? glitch : 0;
    // The picture ends softly where its lower edge is on the screen.
    const low = same || a.shape === "portrait" ? move : poseB;
    u.uFoot.value = low.y - low.s > -0.99 ? 0.34 : 0.02;

    // The robot is heard only while it is on stage.
    const loud =
      near.shape === "robot" && near.sound && foundry.ready("robot")
        ? 0.16 * power * stage.fade
        : 0;
    if (loud > 0.004 || humming) hum("saw", loud, 0.8 + power * 0.2);
    humming = loud > 0.004;

    // Opening and closing the view of the real thing.
    if (stage.peek !== peeking) {
      peeking = stage.peek;
      if (peeking) open(poseA.x * 0.5 + 0.5, poseA.y * 0.5 + 0.5);
      else close();
    }
    if (opening.down && (stage.mix > 0.04 || opening.index !== stage.from)) {
      hold.stop();
      close();
      stage.peek = peeking = false;
    }
    opening.value = clamp(
      opening.value + (opening.down ? delta / 1.5 : -delta / 0.75),
    );
    u.uOpen.value = smooth(0, 1, opening.value);

    // The tear follows the pointer and heals by itself.
    const push = flow.uniforms.uPush.value as Vector2;
    const at = flow.uniforms.uAt.value as Vector2;
    const drop = splash.shift();
    const start = flow.uniforms.uFrom.value as Vector2;
    start.set(last.x, last.y);
    // It stays open under a pointer, and closes over one that has gone quiet.
    const moved = Math.hypot(pointer.x - last.x, pointer.y - last.y) > 0.0004;
    rest = moved ? 0 : rest + delta;
    // Near his head it only wipes: a smear would bend the outline of the helmet.
    const onHead =
      a.helmet &&
      pointer.seen &&
      Math.hypot(
        (pointer.x * 2 - 1 - poseA.x) * aspect,
        pointer.y * 2 - 1 - poseA.y - 0.2 * poseA.s,
      ) <
        0.95 * poseA.s;
    // A pointer that stays on his head puts the whole helmet on.
    on += ((onHead ? 1 : 0) - on) * toward(onHead ? 2.2 : 6, delta);
    let wipe = pointer.seen
      ? 1.3 * (onHead ? 1 : 1 - smooth(1.6, 2.4, rest))
      : 0;
    let reach = ((tall ? 0.62 : 0.56) + on * on * 1.5) * poseA.s;
    if (drop) {
      at.set(
        (poseA.x * aspect + drop.x * poseA.s) / aspect / 2 + 0.5,
        (poseA.y + drop.y * poseA.s) / 2 + 0.5,
      );
      push.set(Math.random() - 0.5, 0.6);
      flow.uniforms.uSize.value = 0.03;
      start.copy(at);
      wipe = 1.1;
    } else {
      at.set(pointer.x, pointer.y);
      push
        .set((pointer.x - last.x) * aspect, pointer.y - last.y)
        .multiplyScalar(0.16 / Math.max(delta, 0.004))
        .clampLength(0, 0.6)
        .multiplyScalar(opening.value > 0.3 ? 0.2 : 1)
        .multiplyScalar(onHead ? 0.15 : 1);
      flow.uniforms.uSize.value = 0.013;
      // With no pointer on it, one stroke now and then shows what is under him.
      if (
        !a.helmet ||
        stage.mix > 0.02 ||
        onHead ||
        !stage.entered ||
        rest < 2.5
      )
        stroke = 0;
      else stroke += delta;
      const t = ((stroke - 0.6) % 8) / 1.9;
      if (stroke > 0.6 && t < 1) {
        const spot = (n: number) => [
          ((poseA.x * aspect + (n * 1.5 - 0.75) * poseA.s) / aspect) * 0.5 +
            0.5,
          (poseA.y + (0.3 + 0.36 * Math.sin(n * 7.5 + 0.9)) * poseA.s) * 0.5 +
            0.5,
        ];
        const now = smooth(-0.1, 1.1, t);
        const [x0, y0] = spot(Math.max(0, now - delta));
        const [x1, y1] = spot(now);
        start.set(x0, y0);
        at.set(x1, y1);
        push.set(0, 0);
        wipe = 1.3;
        reach *= 1 + 1.6 * now * now;
      }
    }
    flow.uniforms.uWipe.value = a.helmet || b.helmet ? wipe : 0;
    flow.uniforms.uReach.value = reach * 0.5;
    flow.uniforms.uHeal.value = delta / 1.5;
    last.x = pointer.x;
    last.y = pointer.y;
    flow.uniforms.uKeep.value = Math.exp(-2.9 * delta);
    flow.uniforms.tFlow.value = flowFrom.texture;
    flow.draw(flowTo);
    [flowFrom, flowTo] = [flowTo, flowFrom];
    lens.uniforms.tFlow.value = u.tFlow.value = flowFrom.texture;

    const y = window.scrollY;
    const speed = clamp((y - previousY) / (delta * 3600), -1, 1);
    previousY = y;
    lens.uniforms.uVelocity.value +=
      (speed - lens.uniforms.uVelocity.value) * toward(8, delta);

    world.draw(picture1);
    lens.draw(null);
    if (sharpest > 1) watchPace(deltaMs);
  };
  const splash: { x: number; y: number }[] = [];

  // The rest is made ready quietly, in the order of the page.
  void (async () => {
    const idle = () =>
      new Promise<unknown>((resolve) =>
        "requestIdleCallback" in window
          ? requestIdleCallback(resolve, { timeout: 600 })
          : setTimeout(resolve, 60),
      );
    // The loader is done by now, so nothing on it can stutter.
    await new Promise((resolve) => setTimeout(resolve, 2600));
    for (const index of scenes.keys()) {
      if (stopped) return;
      await idle();
      await prepare(index);
    }
  })();

  // What the page opens on has to be there when it opens.
  await prepare(first);

  return {
    frame,
    /** Where the loose wire of the earphones begins, on the screen. */
    chest() {
      const { x, y, z } = (stage.mix < 0.5 ? u.uPoseA : u.uPoseB)
        .value as Vector4;
      const { x: kx, y: ky } = earphones.knot;
      return {
        x: ((x + kx * z) / aspect / 2 + 0.5) * canvas.clientWidth,
        y: (0.5 - (y + ky * z) / 2) * canvas.clientHeight,
      };
    },
    threaded: earphones.threaded,
    cable(on: boolean) {
      earphones.cable = on;
    },
    stop() {
      stopped = true;
      events.abort();
      hold.destroy();
      if (humming) hum("saw", 0);
      observer.disconnect();
      relayout.disconnect();
      forgetTitles();
      earphones.stop();
      foundry.close();
      for (const item of [world, flow, lens, picture1, flowFrom, flowTo]) {
        if (item instanceof WebGLRenderTarget) item.dispose();
        else item.stop();
      }
      for (const texture of [
        ...seen.values(),
        cutTexture,
        depthTexture,
        helmetTexture,
        nothing,
      ])
        texture?.dispose();
      plane.dispose();
      renderer.dispose();
      root.classList.remove("looking");
    },
  };
}
