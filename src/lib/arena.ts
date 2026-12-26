import {
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { atlas } from "./glyphs";
import { keepPace } from "./pace";
import { bearing, feel, newRival, think } from "./rival";
import { buildRival, buildRobot, type RobotModel } from "./robotModel";
import { hum, play } from "./sound";

/** What the driver is asking for. */
export interface Controls {
  /** -1 back, 1 forward. */
  drive: number;
  /** -1 left, 1 right. */
  steer: number;
  saw: boolean;
}

export type Side = "you" | "rival";

export interface ArenaEvents {
  /** The first time the robot is asked to move. */
  start(): void;
  /** How many letters of its name a robot has left. */
  armour(side: Side, letters: number): void;
  finish(won: boolean, seconds: number): void;
}

/** A robot in the fight. */
interface Bot {
  model: RobotModel;
  side: Side;
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  /** Speed along its own nose. */
  forward: number;
  turn: number;
  /** Power of its weapon, from 0 to 1. */
  blade: number;
  lean: number;
  roll: number;
  left: number;
  right: number;
  letters: number;
  most: number;
  /** Cannot be hurt again before this moment. */
  safeUntil: number;
  /** Two circles stand for its body: how far ahead each is, and its radius. */
  circles: [ahead: number, radius: number][];
  /** How far ahead the weapon bites. */
  bite: number;
  colour: number;
  /** Wrecked: thrown up, then lying still. */
  dead: boolean;
  y: number;
  vy: number;
  flip: number;
}

const HALF = 9;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);

/** Black plywood with a yellow triangle and hazard tape, after the arena at COMFEST'24. */
function floorTexture(font: string) {
  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#232326";
  context.fillRect(0, 0, size, size);
  // Grain and old tyre marks.
  for (let i = 0; i < 5200; i++) {
    const light = 24 + Math.random() * 38;
    context.fillStyle = `rgba(${light},${light},${light + 2},0.35)`;
    context.fillRect(
      Math.random() * size,
      Math.random() * size,
      30 + Math.random() * 240,
      1 + Math.random() * 2,
    );
  }
  context.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    context.strokeStyle = `rgba(8,8,9,${0.2 + Math.random() * 0.3})`;
    context.lineWidth = 26;
    context.beginPath();
    context.arc(
      Math.random() * size,
      Math.random() * size,
      150 + Math.random() * 500,
      Math.random() * 6,
      Math.random() * 6,
    );
    context.stroke();
  }
  context.strokeStyle = "rgba(0,0,0,.65)";
  context.lineWidth = 4;
  for (const at of [size / 3, (size / 3) * 2]) {
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, size);
    context.moveTo(0, at);
    context.lineTo(size, at);
    context.stroke();
  }
  context.save();
  context.translate(size / 2, size / 2);
  context.fillStyle = "#d1920a";
  context.beginPath();
  context.moveTo(0, -430);
  context.lineTo(500, 380);
  context.lineTo(-500, 380);
  context.fill();
  context.fillStyle = "#232326";
  context.textAlign = "center";
  context.font = `850 420px ${font}`;
  context.fillText("!", 0, 310);
  context.fillStyle = "#c23a20";
  context.font = `850 230px ${font}`;
  for (let i = 0; i < 4; i++) {
    context.fillText("ROBOWAR", 0, 740);
    context.rotate(Math.PI / 2);
  }
  context.restore();
  // Hazard tape.
  const tape = 74;
  context.save();
  context.beginPath();
  context.rect(0, 0, size, size);
  context.rect(tape, tape, size - tape * 2, size - tape * 2);
  context.clip("evenodd");
  context.fillStyle = "#f2b411";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#121213";
  for (let i = -size; i < size * 2; i += 120) {
    context.beginPath();
    context.moveTo(i, 0);
    context.lineTo(i + 60, 0);
    context.lineTo(i + 60 + size, size);
    context.lineTo(i + size, size);
    context.fill();
  }
  context.restore();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function letterTexture(letter: string, font: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#f3efe9";
  context.fillRect(0, 0, 256, 256);
  context.fillStyle = "#141316";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `850 218px ${font}`;
  context.fillText(letter, 128, 142);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const pointVertex = /* glsl */ `
  attribute vec3 tint;
  attribute vec3 kind; // size, glyph, own phase
  uniform float uPixels, uTime, uCheer, uCrowd;
  varying vec3 vTint;
  varying float vGlyph;
  void main() {
    vec3 p = position;
    float person = kind.z * 40.0;
    p.y += uCrowd * abs(sin(uTime * (3.0 + fract(person) * 2.0) + person)) * (0.05 + uCheer * 0.75);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = kind.x * uPixels / max(0.4, -view.z);
    vTint = tint * mix(1.0, smoothstep(38.0, 12.0, -view.z), uCrowd);
    vGlyph = kind.y;
  }
`;
const pointFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec3 vTint;
  varying float vGlyph;
  void main() {
    vec2 cell = vec2(mod(vGlyph, 8.0), floor(vGlyph / 8.0));
    float ink = texture2D(uAtlas, (cell + gl_PointCoord) / 8.0).a;
    if (ink < 0.1) discard;
    gl_FragColor = vec4(vTint, ink);
  }
`;

interface Block {
  mesh: Mesh;
  home: [number, number];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  tip: number;
  alive: boolean;
}

const SIZE = 1.05;

export async function startArena(
  canvas: HTMLCanvasElement,
  word: string,
  names: Record<Side, number>,
  controls: Controls,
  events: ArenaEvents,
  calm: boolean,
) {
  const family = getComputedStyle(document.documentElement).fontFamily;
  await document.fonts.load(`850 100px ${family.split(",")[0]}`);
  const small = window.innerWidth < 768;
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  let ratio = Math.min(window.devicePixelRatio, small ? 1.75 : 1.6);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const world = new Scene();
  const dark = new Color(0x0c0b0a);
  world.background = dark;
  world.fog = new Fog(dark, 16, 40);
  const studio = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = studio.fromScene(room, 0.03);
  world.environment = environment.texture;
  world.environmentIntensity = 0.42;
  room.dispose();
  studio.dispose();

  world.add(new HemisphereLight(0xfff2dc, 0x1a1410, 0.5));
  const sun = new DirectionalLight(0xfff0d8, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -9,
    near: 1,
    far: 30,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  world.add(sun, sun.target);
  const rim = new DirectionalLight(0xff6a2e, 1.3);
  rim.position.set(-8, 5, -9);
  world.add(rim);

  // Floor and low walls.
  const floor = new Mesh(
    new PlaneGeometry(HALF * 2, HALF * 2),
    new MeshStandardMaterial({
      map: floorTexture(family),
      color: 0x77777c,
      roughness: 0.82,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);
  const wallPaint = new MeshStandardMaterial({
    color: 0x17171a,
    roughness: 0.7,
  });
  const railPaint = new MeshStandardMaterial({
    color: 0xf2b411,
    roughness: 0.55,
  });
  for (let i = 0; i < 4; i++) {
    const wall = new Group();
    const board = new Mesh(
      new BoxGeometry(HALF * 2 + 0.5, 0.7, 0.25),
      wallPaint,
    );
    board.position.set(0, 0.35, -HALF - 0.125);
    const rail = new Mesh(
      new BoxGeometry(HALF * 2 + 0.5, 0.07, 0.3),
      railPaint,
    );
    rail.position.set(0, 0.73, -HALF - 0.125);
    board.receiveShadow = true;
    wall.add(board, rail);
    wall.rotation.y = (i * Math.PI) / 2;
    world.add(wall);
  }

  const glyphs = atlas();
  const pointMaterial = (crowd: boolean) =>
    new ShaderMaterial({
      uniforms: {
        uAtlas: { value: glyphs },
        uPixels: { value: 1 },
        uTime: { value: 0 },
        uCheer: { value: 0 },
        uCrowd: { value: crowd ? 1 : 0 },
      },
      vertexShader: pointVertex,
      fragmentShader: pointFragment,
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
    });

  // The crowd behind the railing, typeset like everything else here.
  const people = small ? 130 : 230;
  const each = 26;
  const crowdGeometry = new BufferGeometry();
  {
    const position = new Float32Array(people * each * 3);
    const tint = new Float32Array(people * each * 3);
    const kind = new Float32Array(people * each * 3);
    const shirts = [0xece8e1, 0xece8e1, 0x9a78ff, 0x4a4a56, 0xd9d4ca];
    const skin = new Color(0x9a6a48);
    const cloth = new Color();
    for (let i = 0; i < people; i++) {
      const side = i % 4;
      const along = (Math.random() - 0.5) * (HALF * 2 + 5);
      const back = HALF + 1.5 + Math.floor(Math.random() * 3) * 1.1;
      const tall = 1.9 + Math.random() * 0.5 + (back - HALF) * 0.16;
      cloth.set(shirts[i % shirts.length]);
      const phase = Math.random();
      for (let k = 0; k < each; k++) {
        const n = i * each + k;
        const head = k < 7;
        const angle = Math.random() * 6.28;
        const spread = head ? 0.17 : 0.36;
        const px = along + Math.cos(angle) * spread * Math.random();
        const py = head
          ? tall + Math.sin(angle) * 0.18
          : tall - 0.4 - Math.random() * 1.1;
        const pz = -back + (Math.random() - 0.5) * 0.2;
        const c = [1, 0, -1, 0][side];
        const s = [0, 1, 0, -1][side];
        position.set([px * c - pz * s, py, px * s + pz * c], n * 3);
        const colour = head ? skin : cloth;
        const shade = 0.3 + Math.random() * 0.35;
        tint.set([colour.r * shade, colour.g * shade, colour.b * shade], n * 3);
        kind.set([0.21, Math.floor(Math.random() * 64), phase], n * 3);
      }
    }
    crowdGeometry.setAttribute("position", new BufferAttribute(position, 3));
    crowdGeometry.setAttribute("tint", new BufferAttribute(tint, 3));
    crowdGeometry.setAttribute("kind", new BufferAttribute(kind, 3));
  }
  const crowdMaterial = pointMaterial(true);
  const crowd = new Points(crowdGeometry, crowdMaterial);
  crowd.frustumCulled = false;
  world.add(crowd);

  // Loose characters: what blocks are made of, and sparks.
  const most = small ? 500 : 900;
  const bitGeometry = new BufferGeometry();
  const bitPlace = new BufferAttribute(new Float32Array(most * 3).fill(-50), 3);
  const bitTint = new BufferAttribute(new Float32Array(most * 3), 3);
  const bitKind = new BufferAttribute(new Float32Array(most * 3), 3);
  bitGeometry.setAttribute("position", bitPlace);
  bitGeometry.setAttribute("tint", bitTint);
  bitGeometry.setAttribute("kind", bitKind);
  const bitMaterial = pointMaterial(false);
  const bits = new Points(bitGeometry, bitMaterial);
  bits.frustumCulled = false;
  world.add(bits);
  const flying = Array.from({ length: most }, () => ({
    life: 0,
    span: 1,
    fall: 15,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
    r: 0,
    g: 0,
    b: 0,
  }));
  let nextBit = 0;
  const colour = new Color();
  const throwBit = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    hex: number,
    size: number,
    span: number,
    fall = 15,
  ) => {
    const i = nextBit;
    nextBit = (nextBit + 1) % most;
    colour.set(hex);
    Object.assign(flying[i], { vx, vy, vz, size, span, fall, life: span });
    Object.assign(flying[i], { r: colour.r, g: colour.g, b: colour.b });
    bitPlace.setXYZ(i, x, y, z);
    bitKind.setXYZ(i, size, Math.floor(Math.random() * 64), 0);
  };
  const spread = (n: number) => (Math.random() - 0.5) * n;

  // Blocks, one per letter.
  const blockShape = new BoxGeometry(SIZE, SIZE, SIZE);
  const faces = new Map<string, MeshStandardMaterial>();
  const letters = [...word].filter((letter) => letter !== " ");
  const blocks: Block[] = letters.map((letter, i) => {
    let material = faces.get(letter);
    if (!material) {
      material = new MeshStandardMaterial({
        map: letterTexture(letter, family),
        roughness: 0.75,
      });
      faces.set(letter, material);
    }
    const mesh = new Mesh(blockShape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
    // Along the far wall, so they read as words from the driver's seat.
    const gap = i < word.indexOf(" ") ? 0 : 0.8;
    return {
      mesh,
      home: [(i - (letters.length - 1) / 2) * 1.75 + gap - 0.4, -7.2],
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      tip: 0,
      alive: true,
    };
  });

  const enlist = (
    side: Side,
    model: RobotModel,
    most: number,
    circles: Bot["circles"],
    bite: number,
    colour: number,
  ): Bot => {
    world.add(model.root);
    return {
      ...{ side, model, most, circles, bite, colour, letters: most },
      ...{ x: 0, z: 0, heading: 0, vx: 0, vz: 0, forward: 0, turn: 0 },
      ...{ blade: 0, lean: 0, roll: 0, left: 0, right: 0, safeUntil: 0 },
      ...{ dead: false, y: 0, vy: 0, flip: 0 },
    };
  };
  const you = enlist(
    "you",
    buildRobot(family),
    names.you,
    [
      [1.15, 1.1],
      [-0.7, 1.15],
    ],
    1.75,
    0xffb000,
  );
  const foe = enlist(
    "rival",
    buildRival(family),
    names.rival,
    [
      [0.9, 1.1],
      [-0.45, 1.1],
    ],
    1.5,
    0xf0f0ee,
  );
  const bots = [you, foe];
  let mind = newRival();

  // Points at the rival when it is out of sight.
  const arrow = new Shape();
  arrow.moveTo(0, 0.42);
  arrow.lineTo(0.36, -0.2);
  arrow.lineTo(-0.36, -0.2);
  const pointer = new Mesh(
    new ShapeGeometry(arrow),
    new MeshBasicMaterial({
      color: 0xf0f0ee,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  pointer.rotation.order = "YXZ";
  world.add(pointer);

  let started = false;
  let finished = false;
  let clock = 0;
  /** Seconds until the result shows, once a robot is wrecked. */
  let ending = -1;
  let cheer = 0;
  let shake = 0;
  let lastBump = 0;
  let intro = 1;
  /** How far the camera has turned to the wreck. */
  let outro = 0;
  /** From the wreck to that camera, so that the winner is not in the way. */
  const aside = { x: 0, z: 1 };

  const reset = () => {
    for (const bot of bots) {
      Object.assign(bot, { vx: 0, vz: 0, forward: 0, turn: 0, blade: 0 });
      Object.assign(bot, { lean: 0, roll: 0, safeUntil: 0, dead: false });
      Object.assign(bot, { y: 0, vy: 0, flip: 0, letters: bot.most });
    }
    Object.assign(you, { x: 0, z: 3.4, heading: 0 });
    Object.assign(foe, { x: 1.7, z: -2.2, heading: Math.PI + 0.3 });
    mind = newRival();
    for (const block of blocks) {
      [block.x, block.z] = block.home;
      Object.assign(block, { y: 0, vx: 0, vy: 0, vz: 0, spin: 0, tip: 0 });
      block.alive = block.mesh.visible = true;
      block.mesh.rotation.set(0, spread(0.24), 0);
    }
    started = finished = false;
    clock = 0;
    ending = -1;
  };
  reset();

  const camera = new PerspectiveCamera(46, 1, 0.1, 80);
  const seat = new Vector3();
  const aim = new Vector3();
  const wantSeat = new Vector3();
  const wantAim = new Vector3();
  let tall = false;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    tall = width / height < 0.8;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = tall ? 62 : 46;
    camera.updateProjectionMatrix();
    const pixels =
      (height * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    crowdMaterial.uniforms.uPixels.value = pixels;
    bitMaterial.uniforms.uPixels.value = pixels;
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const bump = (strength: number, now: number) => {
    if (strength < 1.2 || now - lastBump < 0.18) return;
    lastBump = now;
    void play("thud", clamp(strength / 11, 0.12, 0.6));
    shake = Math.max(shake, clamp(strength / 26, 0, 0.3));
  };

  const nose = (bot: Bot) =>
    [-Math.sin(bot.heading), -Math.cos(bot.heading)] as const;

  const sparks = (
    x: number,
    y: number,
    z: number,
    count: number,
    hex: number,
  ) => {
    for (let i = 0; i < count; i++)
      throwBit(
        x + spread(0.5),
        y + spread(0.4),
        z + spread(0.5),
        spread(11),
        1 + Math.random() * 6,
        spread(11),
        i % 3 ? hex : 0xffe9b8,
        0.09 + Math.random() * 0.1,
        0.3 + Math.random() * 0.4,
      );
  };

  /** A letter block is gone. For the visitor it is a spare part. */
  const smash = (block: Block, bot: Bot) => {
    const [fx, fz] = nose(bot);
    block.alive = block.mesh.visible = false;
    for (let i = 0; i < (small ? 46 : 80); i++)
      throwBit(
        block.x + spread(SIZE),
        block.y + SIZE / 2 + spread(SIZE),
        block.z + spread(SIZE),
        fx * 3 + spread(8),
        3 + Math.random() * 6,
        fz * 3 + spread(8),
        i % 3 ? 0xf3efe9 : 0xffb000,
        0.16 + Math.random() * 0.2,
        0.9 + Math.random() * 0.9,
      );
    void play("smash", 0.6);
    shake = Math.max(shake, 0.2);
    bot.vx *= 0.72;
    bot.vz *= 0.72;
    if (bot === you && !bot.dead && bot.letters < bot.most) {
      bot.letters++;
      cheer = 1;
      events.armour("you", bot.letters);
    }
  };

  /** Knock one letter off a robot's name, and the robot away. */
  const hurt = (bot: Bot, by: Bot, now: number) => {
    const dx = bot.x - by.x;
    const dz = bot.z - by.z;
    const gap = Math.hypot(dx, dz) || 1;
    bot.letters--;
    bot.safeUntil = now + (bot === you ? 1.1 : 0.9);
    bot.vx += (dx / gap) * 5.5;
    bot.vz += (dz / gap) * 5.5;
    bot.turn += spread(5);
    by.vx -= (dx / gap) * 2.6;
    by.vz -= (dz / gap) * 2.6;
    const x = bot.x - (dx / gap) * 0.9;
    const z = bot.z - (dz / gap) * 0.9;
    sparks(x, 0.8, z, small ? 26 : 44, 0xff9a2e);
    // The letter itself, in pieces.
    for (let i = 0; i < 16; i++)
      throwBit(
        x,
        1,
        z,
        spread(7),
        4 + Math.random() * 5,
        spread(7),
        bot.colour,
        0.24 + Math.random() * 0.14,
        1.1 + Math.random() * 0.6,
      );
    void play("clash", 0.5);
    shake = Math.max(shake, bot === you ? 0.34 : 0.22);
    cheer = Math.max(cheer, bot === you ? 0.5 : 1);
    if (bot === you && !calm) navigator.vibrate?.(60);
    events.armour(bot.side, bot.letters);
    if (bot.letters > 0) return;

    bot.dead = true;
    const inward = -dz * bot.x + dx * bot.z > 0 ? -1 : 1;
    aside.x = (-dz / gap) * inward;
    aside.z = (dx / gap) * inward;
    bot.vy = 7.5;
    ending = 1.7;
    cheer = 2.4;
    shake = 0.5;
    for (let i = 0; i < (small ? 120 : 260); i++)
      throwBit(
        bot.x + spread(1.8),
        0.4 + Math.random(),
        bot.z + spread(1.8),
        spread(13),
        3 + Math.random() * 10,
        spread(13),
        [bot.colour, 0xf3efe9, 0x8a8a90][i % 3],
        0.16 + Math.random() * 0.24,
        1.2 + Math.random() * 1.3,
      );
    void play("wreck", 0.7);
    if (bot === foe) void play("cheer", 0.5);
  };

  /** Speed, grip and steering of one robot. */
  const move = (
    bot: Bot,
    gas: number,
    steer: number,
    delta: number,
    now: number,
  ) => {
    const [fx, fz] = nose(bot);
    const rx = -fz;
    const rz = fx;
    let forward = bot.vx * fx + bot.vz * fz;
    let slide = bot.vx * rx + bot.vz * rz;
    const before = forward;
    forward +=
      (gas * (gas < 0 ? 5 : 8.6) - forward) * ease(gas ? 2.6 : 3.4, delta);
    // Rubber on plywood: it holds, but not completely.
    slide *= Math.exp(-5.5 * delta);
    const grip = 0.42 + 0.58 * clamp(Math.abs(forward) / 3, 0, 1);
    const want = -steer * 3.1 * grip * (forward < -0.6 ? -1 : 1);
    bot.turn += (want - bot.turn) * ease(9, delta);
    bot.heading += bot.turn * delta;
    bot.vx = fx * forward + rx * slide;
    bot.vz = fz * forward + rz * slide;
    bot.x += bot.vx * delta;
    bot.z += bot.vz * delta;
    bot.forward = forward;

    // Weight: it squats when it pulls away and rolls out of a turn.
    const pull = clamp((forward - before) / Math.max(delta, 0.001), -22, 22);
    bot.lean += (pull * 0.0042 - bot.lean) * ease(9, delta);
    bot.roll += (bot.turn * forward * 0.0042 - bot.roll) * ease(7, delta);
    const { wheelRadius } = bot.model;
    bot.left += (forward + bot.turn * 1.06) * (delta / wheelRadius);
    bot.right += (forward - bot.turn * 1.06) * (delta / wheelRadius);

    if (!bot.dead) return;
    bot.vy -= 15 * delta;
    bot.y += bot.vy * delta;
    if (bot.y > 0) {
      // The rival ends on its back. The taller saw keeps the other one upright.
      if (bot === foe) bot.flip = Math.min(Math.PI, bot.flip + delta * 4.4);
    } else {
      if (bot.vy < -3) bump(-bot.vy, now);
      bot.y = 0;
      bot.vy = bot.vy < -3 ? -bot.vy * 0.25 : 0;
      // It lands on its back or on its wheels, never on its side.
      const rest = bot.flip > 1.2 ? Math.PI : 0;
      bot.flip += (rest - bot.flip) * ease(10, delta);
      bot.vx *= Math.exp(-3 * delta);
      bot.vz *= Math.exp(-3 * delta);
    }
  };

  /** Keep a robot inside the walls and push the blocks it meets. */
  const collide = (bot: Bot, now: number) => {
    const [fx, fz] = nose(bot);
    let wallHit = 0;
    for (const [ahead, radius] of bot.circles) {
      for (const axis of ["x", "z"] as const) {
        const at = bot[axis] + (axis === "x" ? fx : fz) * ahead;
        const over = Math.abs(at) + radius - HALF;
        if (over <= 0) continue;
        const wall = Math.sign(at);
        bot[axis] -= wall * over;
        const key = axis === "x" ? "vx" : "vz";
        const speed = bot[key] * wall;
        if (speed <= 0) continue;
        bump(speed, now);
        bot[key] = -speed * 0.35 * wall;
        wallHit = Math.max(wallHit, speed);
        if (speed > 3)
          sparks(bot.x + fx * 1.9, 0.5, bot.z + fz * 1.9, 14, 0xff9a2e);
      }
      for (const block of blocks) {
        if (!block.alive || block.y > 0.9) continue;
        const dx = block.x - (bot.x + fx * ahead);
        const dz = block.z - (bot.z + fz * ahead);
        const gap = Math.hypot(dx, dz) || 0.001;
        const over = radius + SIZE * 0.55 - gap;
        if (over <= 0) continue;
        const nx = dx / gap;
        const nz = dz / gap;
        const hit = (bot.vx - block.vx) * nx + (bot.vz - block.vz) * nz;
        block.x += nx * over;
        block.z += nz * over;
        const edge = HALF - SIZE / 2;
        const stuckX = clamp(block.x, -edge, edge) - block.x;
        const stuckZ = clamp(block.z, -edge, edge) - block.z;
        block.x += stuckX;
        block.z += stuckZ;
        // A block against the wall holds the robot back.
        bot.x += stuckX;
        bot.z += stuckZ;
        if (hit <= 0) continue;
        bump(hit * 0.8, now);
        block.vx += nx * hit * 1.25;
        block.vz += nz * hit * 1.25;
        // The wedge throws it up.
        if (ahead > 0 && hit > 3) {
          block.vy = Math.max(block.vy, hit * 0.42);
          block.tip = spread(hit * 0.9);
        }
        block.spin += spread(hit);
        bot.vx -= nx * hit * 0.22;
        bot.vz -= nz * hit * 0.22;
      }
    }
    return wallHit;
  };

  /** Does the weapon of one robot reach the body of the other? */
  const reaches = (bot: Bot, other: Bot, room: number) => {
    const [fx, fz] = nose(bot);
    const [ox, oz] = nose(other);
    const x = bot.x + fx * bot.bite;
    const z = bot.z + fz * bot.bite;
    return other.circles.some(
      ([ahead, radius]) =>
        Math.hypot(other.x + ox * ahead - x, other.z + oz * ahead - z) <
        radius + room,
    );
  };

  /** Push the robots apart, then decide who got hurt. */
  const fight = (now: number) => {
    const [ax, az] = nose(you);
    const [bx, bz] = nose(foe);
    for (const [aheadA, radiusA] of you.circles)
      for (const [aheadB, radiusB] of foe.circles) {
        const dx = foe.x + bx * aheadB - (you.x + ax * aheadA);
        const dz = foe.z + bz * aheadB - (you.z + az * aheadA);
        const gap = Math.hypot(dx, dz) || 0.001;
        const over = radiusA + radiusB - gap;
        if (over <= 0 || Math.abs(foe.y - you.y) > 0.9) continue;
        const nx = dx / gap;
        const nz = dz / gap;
        you.x -= (nx * over) / 2;
        you.z -= (nz * over) / 2;
        foe.x += (nx * over) / 2;
        foe.z += (nz * over) / 2;
        const hit = (you.vx - foe.vx) * nx + (you.vz - foe.vz) * nz;
        if (hit <= 0) continue;
        bump(hit, now);
        const push = hit * 0.62;
        you.vx -= nx * push;
        you.vz -= nz * push;
        foe.vx += nx * push;
        foe.vz += nz * push;
      }
    if (you.dead || foe.dead) return;

    const cuts = you.blade > 0.45 && reaches(you, foe, 0.62);
    const drums = foe.blade > 0.6 && reaches(foe, you, 0.62);
    // Weapon against weapon: nobody is hurt, but the rival loses its rhythm.
    if (cuts && drums && ax * bx + az * bz < -0.7) {
      if (now < foe.safeUntil) return;
      foe.safeUntil = now + 0.45;
      you.safeUntil = Math.max(you.safeUntil, now + 0.35);
      const x = (you.x + foe.x) / 2;
      const z = (you.z + foe.z) / 2;
      sparks(x, 0.9, z, small ? 40 : 70, 0xffc46a);
      you.vx -= ax * 6;
      you.vz -= az * 6;
      foe.vx -= bx * 2.5;
      foe.vz -= bz * 2.5;
      you.blade *= 0.2;
      foe.blade = 0.65;
      feel(mind, "stalk", 0.4);
      shake = Math.max(shake, 0.3);
      void play("clash", 0.6);
      return;
    }
    if (cuts && now > foe.safeUntil) {
      hurt(foe, you, now);
      // One opening is worth two hits. Then it gets away.
      if (mind.mood === "stunned" && !mind.hits) mind.hits = 1;
      else {
        feel(mind, "back", 0.75);
        foe.safeUntil = now + 1.7;
      }
    } else if (drums && now > you.safeUntil) {
      hurt(you, foe, now);
      feel(mind, "back", 0.8);
    }
  };

  const tumble = (delta: number, now: number) => {
    for (const block of blocks) {
      if (!block.alive) continue;
      block.vy -= 17 * delta;
      block.y += block.vy * delta;
      if (block.y <= 0) {
        if (block.vy < -3) bump(-block.vy * 0.5, now);
        block.y = 0;
        block.vy = block.vy < -2.5 ? -block.vy * 0.3 : 0;
        const drag = Math.exp(-3.2 * delta);
        block.vx *= drag;
        block.vz *= drag;
        block.spin *= drag;
        block.tip *= Math.exp(-14 * delta);
        // Settle on the nearest face.
        const flat =
          Math.round(block.mesh.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
        block.mesh.rotation.x +=
          (flat - block.mesh.rotation.x) * ease(12, delta);
      }
      block.x += block.vx * delta;
      block.z += block.vz * delta;
      const edge = HALF - SIZE / 2;
      if (Math.abs(block.x) > edge) {
        block.x = Math.sign(block.x) * edge;
        block.vx *= -0.4;
      }
      if (Math.abs(block.z) > edge) {
        block.z = Math.sign(block.z) * edge;
        block.vz *= -0.4;
      }
      for (const other of blocks) {
        if (other === block || !other.alive) continue;
        const dx = other.x - block.x;
        const dz = other.z - block.z;
        const gap = Math.hypot(dx, dz) || 0.001;
        const over = SIZE * 1.12 - gap;
        if (over <= 0 || Math.abs(other.y - block.y) > SIZE) continue;
        const nx = dx / gap;
        const nz = dz / gap;
        block.x -= (nx * over) / 2;
        block.z -= (nz * over) / 2;
        other.x += (nx * over) / 2;
        other.z += (nz * over) / 2;
        const push = (block.vx - other.vx) * nx + (block.vz - other.vz) * nz;
        if (push > 0) {
          block.vx -= nx * push * 0.6;
          block.vz -= nz * push * 0.6;
          other.vx += nx * push * 0.6;
          other.vz += nz * push * 0.6;
        }
      }
      block.mesh.rotation.y += block.spin * delta;
      block.mesh.rotation.x += block.tip * delta;
      block.mesh.position.set(block.x, block.y + SIZE / 2, block.z);
    }
  };

  const idle: Controls = { drive: 0, steer: 0, saw: false };
  /** One step of the whole fight. */
  const step = (delta: number, now: number) => {
    const { drive: gas, steer, saw } = finished ? idle : controls;
    if (!started && !finished && (gas || steer || saw)) {
      started = true;
      foe.safeUntil = now + 1.6;
      events.start();
    }
    if (started && ending < 0 && !finished) clock += delta;
    if (ending >= 0) {
      ending -= delta;
      if (ending < 0 && !finished) {
        finished = true;
        events.finish(foe.dead, clock);
      }
    }

    move(you, you.dead ? 0 : gas, you.dead ? 0 : steer, delta, now);
    you.blade +=
      ((saw && !you.dead ? 1 : 0) - you.blade) *
      ease(saw && !you.dead ? 2.6 : 1.1, delta);
    collide(you, now);

    const anger = 1 - foe.letters / foe.most;
    const live = started && !foe.dead && !you.dead;
    const plan = live ? think(mind, foe, you, anger, delta) : null;
    move(foe, plan?.gas ?? 0, plan?.steer ?? 0, delta, now);
    const armed = live && mind.mood !== "stunned";
    foe.blade += ((armed ? 1 : 0) - foe.blade) * ease(armed ? 2.4 : 3, delta);
    if (collide(foe, now) > 4 && mind.mood === "charge")
      feel(mind, "stunned", 1.9);

    fight(now);
    for (const bot of bots) {
      if (bot.dead || bot.blade < 0.45) continue;
      const [fx, fz] = nose(bot);
      for (const block of blocks)
        if (
          block.alive &&
          block.y < 1.6 &&
          Math.hypot(
            block.x - bot.x - fx * bot.bite,
            block.z - bot.z - fz * bot.bite,
          ) < 1.18
        )
          smash(block, bot);
    }
    tumble(delta, now);
  };

  /** Put a robot's parts where the fight says they are. */
  const pose = (bot: Bot, delta: number, time: number) => {
    const { root, body, saw, wheels, lamp } = bot.model;
    root.position.set(bot.x, bot.y + Math.sin(bot.flip / 2) * 1.25, bot.z);
    root.rotation.set(0, bot.heading, bot.flip);
    body.position.y =
      spread(bot.blade * 0.006) + Math.abs(bot.forward) * spread(0.0012);
    body.rotation.set(bot.lean, 0, bot.roll);
    wheels.forEach((wheel, i) => {
      wheel.rotation.x = -(i % 2 ? bot.right : bot.left);
    });
    saw.rotation.x -= (0.25 * (intro > 0.5 ? 1 : 0) + bot.blade * 30) * delta;

    // Its lamps say what the rival is about to do.
    if (bot === foe) {
      const mood = started ? mind.mood : "stalk";
      const flash = Math.sin(time * (calm ? 6 : 34)) > 0;
      const bright =
        foe.dead || mood === "stunned"
          ? 0.12
          : mood === "aim"
            ? flash
              ? 3
              : 0.3
            : mood === "charge"
              ? 3
              : 0.5;
      lamp.color.set(0xfff1cf);
      lamp.color.multiplyScalar(bright);
    }

    const [fx, fz] = nose(bot);
    if (bot.blade > 0.75 && Math.random() < 0.3)
      throwBit(
        bot.x + fx * 2.1,
        0.7,
        bot.z + fz * 2.1,
        fx * 3 + spread(2),
        3 + Math.random() * 3,
        fz * 3 + spread(2),
        0xff8a1f,
        0.075,
        0.4,
      );
    // Smoke, once half its name is gone.
    const worn = 1 - bot.letters / bot.most;
    if (worn > 0.45 && Math.random() < worn * 40 * delta)
      throwBit(
        bot.x + spread(0.7),
        1 + bot.y,
        bot.z + spread(0.7),
        spread(0.8),
        0.9 + Math.random(),
        spread(0.8),
        0xb5afa6,
        0.16 + worn * 0.16,
        1.3 + Math.random() * 0.8,
        -1,
      );
  };

  const sharpest = ratio;
  const watchPace = keepPace((sharp) => {
    ratio = sharp ? sharpest : 1;
    resize();
  });
  let stopped = false;
  const frame = (time: number, deltaMs: number) => {
    if (stopped || document.hidden) return;
    // The last blow plays in slow motion.
    const slow = !calm && ending > 1 ? 0.35 : 1;
    const delta = Math.min(deltaMs / 1000, 0.034) * slow;
    step(delta, time);
    for (const bot of bots) pose(bot, delta, time);
    const { forward } = you;
    const [fx, fz] = nose(you);
    for (let i = 0; i < most; i++) {
      const bit = flying[i];
      if (bit.life <= 0) continue;
      bit.life -= delta;
      if (bit.life <= 0) {
        bitPlace.setY(i, -50);
        continue;
      }
      bit.vy -= bit.fall * delta;
      let y = bitPlace.getY(i) + bit.vy * delta;
      if (y < 0.06) {
        y = 0.06;
        bit.vy *= -0.35;
        bit.vx *= 0.7;
        bit.vz *= 0.7;
      }
      bitPlace.setXYZ(
        i,
        bitPlace.getX(i) + bit.vx * delta,
        y,
        bitPlace.getZ(i) + bit.vz * delta,
      );
      const light = Math.min(1, (bit.life / bit.span) * 1.6);
      bitTint.setXYZ(i, bit.r * light, bit.g * light, bit.b * light);
    }
    bitPlace.needsUpdate = bitTint.needsUpdate = bitKind.needsUpdate = true;

    cheer = Math.max(0, cheer - delta * 1.1);
    crowdMaterial.uniforms.uTime.value = calm ? 0 : time;
    crowdMaterial.uniforms.uCheer.value = Math.min(1, cheer);

    // Before the first move the camera walks around the robot. Then it takes the driver's seat.
    const parked = !started && !finished;
    intro += ((parked ? 1 : 0) - intro) * ease(parked ? 1.4 : 2.6, delta);
    const far = tall ? 7.8 : 7.2;
    const fast = clamp(forward / 8.6, 0, 1);
    wantSeat.set(
      you.x - fx * (far + fast * 0.9),
      (tall ? 5.6 : 4.1) + fast * 0.3,
      you.z - fz * (far + fast * 0.9),
    );
    wantAim.set(you.x + fx * 2.6, 0.5, you.z + fz * 2.6);
    // Lean towards the rival while it is in front.
    const off = bearing(you, foe.x, foe.z);
    const inFront = clamp(Math.cos(off) * 1.6, 0, 1);
    wantAim.x += (foe.x - wantAim.x) * 0.24 * inFront;
    wantAim.z += (foe.z - wantAim.z) * 0.24 * inFront;
    pointer.position.set(
      you.x - Math.sin(you.heading + off) * 2.7,
      0.04,
      you.z - Math.cos(you.heading + off) * 2.7,
    );
    pointer.rotation.set(-Math.PI / 2, you.heading + off, 0);
    pointer.material.opacity =
      started && ending < 0 && !finished
        ? clamp(1.1 - Math.cos(off) * 1.8, 0, 1)
        : 0;
    if (intro > 0.002) {
      // Side on, so both robots are in the picture. On a phone, over the shoulder.
      const angle =
        (tall ? -2.5 : -1.42) + (calm ? 0 : Math.sin(time * 0.3) * 0.12);
      const away = tall ? 6.6 : 6.4;
      const n = intro * intro * (3 - 2 * intro);
      wantSeat.lerp(
        aim.set(
          you.x + Math.sin(angle) * away * (tall ? 0.8 : 1),
          tall ? 3.4 : 1.9,
          you.z - Math.cos(angle) * away,
        ),
        n,
      );
      wantAim.lerp(
        aim.set(you.x + (tall ? 0.5 : 0), 0.62, you.z - (tall ? 1.4 : 1.9)),
        n,
      );
    }
    // After the last blow it looks at the wreck.
    const wreck = foe.dead ? foe : you.dead ? you : null;
    outro = wreck ? outro + (1 - outro) * ease(2.2, delta / slow) : 0;
    if (wreck) {
      const back = tall ? 7.4 : 6.2;
      const drift = calm ? 0 : Math.sin(time * 0.25) * 0.8;
      wantSeat.lerp(
        aim.set(
          clamp(wreck.x + aside.x * back - aside.z * drift, -8.4, 8.4),
          tall ? 4 : 3,
          clamp(wreck.z + aside.z * back + aside.x * drift, -8.4, 8.4),
        ),
        outro,
      );
      wantAim.lerp(aim.set(wreck.x, 0.6 + wreck.y * 0.4, wreck.z), outro);
    }
    const follow = seat.lengthSq() === 0 ? 1 : ease(parked ? 4 : 5.2, delta);
    seat.lerp(wantSeat, follow);
    looking.lerp(wantAim, seat.lengthSq() === 0 ? 1 : ease(8, delta));
    shake *= Math.exp(-7 * delta);
    const jolt = calm ? 0 : shake;
    camera.position.set(
      seat.x + spread(jolt),
      Math.max(0.5, seat.y + spread(jolt)),
      seat.z + spread(jolt),
    );
    // The parked robot stands clear of the words.
    camera.lookAt(looking);
    if (intro > 0.002 || outro > 0.002)
      camera.setViewOffset(
        canvas.clientWidth,
        canvas.clientHeight,
        tall ? 0 : -canvas.clientWidth * (0.06 * intro + 0.14 * outro),
        canvas.clientHeight *
          ((tall ? -0.05 : 0.1) * intro + (tall ? 0.1 : 0.08) * outro),
        canvas.clientWidth,
        canvas.clientHeight,
      );
    else if (camera.view?.enabled) camera.clearViewOffset();

    const lightX = you.x + (foe.x - you.x) * 0.4;
    const lightZ = you.z + (foe.z - you.z) * 0.4;
    sun.position.set(lightX + 5, 11, lightZ + 4);
    sun.target.position.set(lightX, 0, lightZ - 0.5);

    const effort = clamp(
      Math.abs(forward) / 8.6 + Math.abs(you.turn) * 0.1,
      0,
      1,
    );
    hum("motor", started ? 0.07 + effort * 0.38 : 0, 0.7 + effort * 0.9);
    hum("saw", you.blade * 0.34, 0.45 + you.blade * 0.6);
    // The rival sounds lower, and louder as it comes closer.
    const near = clamp(
      1.3 - Math.hypot(foe.x - you.x, foe.z - you.z) / 13,
      0,
      1,
    );
    hum("saw:rival", foe.blade * 0.3 * near, 0.3 + foe.blade * 0.28);

    renderer.render(world, camera);

    if (sharpest > 1) watchPace(deltaMs);
  };
  const looking = new Vector3(0, 0.6, 1.5);

  return {
    frame,
    reset,
    stop() {
      stopped = true;
      hum("motor", 0);
      hum("saw", 0);
      hum("saw:rival", 0);
      observer.disconnect();
      world.traverse((object) => {
        if (!(object instanceof Mesh || object instanceof Points)) return;
        object.geometry.dispose();
        const material = object.material as Material;
        for (const value of Object.values(material))
          if (value instanceof Texture) value.dispose();
        material.dispose();
      });
      glyphs.dispose();
      environment.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
