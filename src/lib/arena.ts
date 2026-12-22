import {
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { atlas } from "./glyphs";
import { buildRobot, wheelRadius } from "./robotModel";
import { hum, play } from "./sound";

/** What the driver is asking for. */
export interface Controls {
  /** -1 back, 1 forward. */
  drive: number;
  /** -1 left, 1 right. */
  steer: number;
  saw: boolean;
}

export interface ArenaEvents {
  /** The first time the robot is asked to move. */
  start(): void;
  /** One block is gone. */
  smash(index: number): void;
  finish(seconds: number): void;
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
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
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
  ) => {
    const i = nextBit;
    nextBit = (nextBit + 1) % most;
    colour.set(hex);
    Object.assign(flying[i], { vx, vy, vz, size, span, life: span });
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
    // Two rows that read as the two words from the driver's seat.
    const top = word.indexOf(" ");
    const row = i < top ? 0 : 1;
    const inRow = row ? letters.length - top : top;
    const at = row ? i - top : i;
    return {
      mesh,
      home: [(at - (inRow - 1) / 2) * 1.75, row ? -2.6 : -5.6],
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

  const robot = buildRobot(family);
  world.add(robot.root);
  const state = {
    x: 0,
    z: 5.2,
    heading: 0,
    vx: 0,
    vz: 0,
    turn: 0,
    blade: 0,
    lean: 0,
    roll: 0,
    left: 0,
    right: 0,
  };
  let started = false;
  let finished = false;
  let clock = 0;
  let cheer = 0;
  let shake = 0;
  let lastBump = 0;
  let intro = 1;

  const reset = () => {
    Object.assign(state, { x: 0, z: 5.2, heading: 0, vx: 0, vz: 0, turn: 0 });
    for (const block of blocks) {
      [block.x, block.z] = block.home;
      Object.assign(block, { y: 0, vx: 0, vy: 0, vz: 0, spin: 0, tip: 0 });
      block.alive = block.mesh.visible = true;
      block.mesh.rotation.set(0, spread(0.24), 0);
    }
    started = finished = false;
    clock = 0;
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

  const smash = (block: Block, forwardX: number, forwardZ: number) => {
    block.alive = block.mesh.visible = false;
    for (let i = 0; i < (small ? 46 : 80); i++)
      throwBit(
        block.x + spread(SIZE),
        block.y + SIZE / 2 + spread(SIZE),
        block.z + spread(SIZE),
        forwardX * 3 + spread(8),
        3 + Math.random() * 6,
        forwardZ * 3 + spread(8),
        i % 3 ? 0xf3efe9 : 0xffb80f,
        0.16 + Math.random() * 0.2,
        0.9 + Math.random() * 0.9,
      );
    void play("smash", 0.6);
    cheer = 1;
    shake = 0.26;
    events.smash(blocks.indexOf(block));
    if (blocks.every((one) => !one.alive)) {
      finished = true;
      cheer = 2.4;
      void play("cheer", 0.5);
      events.finish(clock);
    }
  };

  /** Move the robot, then everything it touches. */
  const drive = (delta: number, now: number) => {
    const { drive: gas, steer, saw } = controls;
    if (!started && !finished && (gas || steer || saw)) {
      started = true;
      events.start();
    }
    if (started && !finished) clock += delta;

    let fx = -Math.sin(state.heading);
    let fz = -Math.cos(state.heading);
    let forward = state.vx * fx + state.vz * fz;
    const rx = -fz;
    const rz = fx;
    let slide = state.vx * rx + state.vz * rz;
    const wish = gas * (gas < 0 ? 5 : 8.6);
    const before = forward;
    forward += (wish - forward) * ease(gas ? 2.6 : 3.4, delta);
    // Rubber on plywood: it holds, but not completely.
    slide *= Math.exp(-5.5 * delta);
    const bite = 0.42 + 0.58 * clamp(Math.abs(forward) / 3, 0, 1);
    const want = -steer * 3.1 * bite * (forward < -0.6 ? -1 : 1);
    state.turn += (want - state.turn) * ease(9, delta);
    state.heading += state.turn * delta;
    state.vx = fx * forward + rx * slide;
    state.vz = fz * forward + rz * slide;
    state.x += state.vx * delta;
    state.z += state.vz * delta;
    fx = -Math.sin(state.heading);
    fz = -Math.cos(state.heading);
    state.blade += ((saw ? 1 : 0) - state.blade) * ease(saw ? 2.6 : 1.1, delta);

    // The robot is two circles: one around the wedge, one around the back.
    const circles = [
      [1.15, 1.1],
      [-0.7, 1.15],
    ];
    for (const [ahead, radius] of circles) {
      for (const axis of ["x", "z"] as const) {
        const at = state[axis] + (axis === "x" ? fx : fz) * ahead;
        const over = Math.abs(at) + radius - HALF;
        if (over <= 0) continue;
        const wall = Math.sign(at);
        state[axis] -= wall * over;
        const key = axis === "x" ? "vx" : "vz";
        const speed = state[key] * wall;
        if (speed > 0) {
          bump(speed, now);
          state[key] = -speed * 0.35 * wall;
          if (speed > 3)
            for (let i = 0; i < 14; i++)
              throwBit(
                state.x + fx * 1.9 + spread(0.6),
                0.4 + Math.random() * 0.5,
                state.z + fz * 1.9 + spread(0.6),
                spread(6),
                Math.random() * 4,
                spread(6),
                0xff9a2e,
                0.1,
                0.35,
              );
        }
      }
      for (const block of blocks) {
        if (!block.alive || block.y > 0.9) continue;
        const dx = block.x - (state.x + fx * ahead);
        const dz = block.z - (state.z + fz * ahead);
        const gap = Math.hypot(dx, dz) || 0.001;
        const over = radius + SIZE * 0.55 - gap;
        if (over <= 0) continue;
        const nx = dx / gap;
        const nz = dz / gap;
        const hit = (state.vx - block.vx) * nx + (state.vz - block.vz) * nz;
        block.x += nx * over;
        block.z += nz * over;
        const edge = HALF - SIZE / 2;
        const stuckX = clamp(block.x, -edge, edge) - block.x;
        const stuckZ = clamp(block.z, -edge, edge) - block.z;
        block.x += stuckX;
        block.z += stuckZ;
        // A block against the wall holds the robot back.
        state.x += stuckX;
        state.z += stuckZ;
        if (hit > 0) {
          bump(hit * 0.8, now);
          block.vx += nx * hit * 1.25;
          block.vz += nz * hit * 1.25;
          // The wedge throws it up.
          if (ahead > 0 && hit > 3) {
            block.vy = Math.max(block.vy, hit * 0.42);
            block.tip = spread(hit * 0.9);
          }
          block.spin += spread(hit);
          state.vx -= nx * hit * 0.22;
          state.vz -= nz * hit * 0.22;
        }
      }
    }

    // The blade reaches past the wedge.
    if (state.blade > 0.45) {
      const sx = state.x + fx * 1.75;
      const sz = state.z + fz * 1.75;
      for (const block of blocks)
        if (
          block.alive &&
          block.y < 1.6 &&
          Math.hypot(block.x - sx, block.z - sz) < 1.18
        ) {
          smash(block, fx, fz);
          state.vx *= 0.72;
          state.vz *= 0.72;
        }
    }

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

    // Weight: it squats when it pulls away and rolls out of a turn.
    const pull = clamp((forward - before) / Math.max(delta, 0.001), -22, 22);
    state.lean += (pull * 0.0042 - state.lean) * ease(9, delta);
    state.roll += (state.turn * forward * 0.0042 - state.roll) * ease(7, delta);
    state.left += (forward + state.turn * 1.06) * (delta / wheelRadius);
    state.right += (forward - state.turn * 1.06) * (delta / wheelRadius);
    return forward;
  };

  let slow = 0;
  let stopped = false;
  const frame = (time: number, deltaMs: number) => {
    if (stopped || document.hidden) return;
    const delta = Math.min(deltaMs / 1000, 0.034);
    const forward = drive(delta, time);
    const { root, body, saw, wheels } = robot;
    root.position.set(state.x, 0, state.z);
    root.rotation.y = state.heading;
    const buzz = state.blade * 0.006;
    body.position.y = spread(buzz) + Math.abs(forward) * spread(0.0012);
    body.rotation.set(state.lean, 0, state.roll);
    wheels[0].rotation.x = wheels[2].rotation.x = -state.left;
    wheels[1].rotation.x = wheels[3].rotation.x = -state.right;
    saw.rotation.x -= (0.25 * (intro > 0.5 ? 1 : 0) + state.blade * 30) * delta;

    const fx = -Math.sin(state.heading);
    const fz = -Math.cos(state.heading);
    if (state.blade > 0.75 && Math.random() < 0.3)
      throwBit(
        state.x + fx * 2.1,
        0.7,
        state.z + fz * 2.1,
        fx * 3 + spread(2),
        3 + Math.random() * 3,
        fz * 3 + spread(2),
        0xff8a1f,
        0.075,
        0.4,
      );
    for (let i = 0; i < most; i++) {
      const bit = flying[i];
      if (bit.life <= 0) continue;
      bit.life -= delta;
      if (bit.life <= 0) {
        bitPlace.setY(i, -50);
        continue;
      }
      bit.vy -= 15 * delta;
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
    const far = tall ? 7.4 : 6.6;
    const fast = clamp(forward / 8.6, 0, 1);
    wantSeat.set(
      state.x - fx * (far + fast * 0.9),
      (tall ? 5.6 : 4.1) + fast * 0.3,
      state.z - fz * (far + fast * 0.9),
    );
    wantAim.set(state.x + fx * 2.6, 0.5, state.z + fz * 2.6);
    if (intro > 0.002) {
      const angle = calm ? 0.75 : 0.75 + Math.sin(time * 0.22) * 0.55;
      const away = tall ? 9.4 : 5.6;
      const n = intro * intro * (3 - 2 * intro);
      wantSeat.lerp(
        aim.set(
          state.x + Math.sin(angle) * away * (tall ? 0.8 : 1),
          tall ? 2.9 : 2.1,
          state.z - Math.cos(angle) * away,
        ),
        n,
      );
      wantAim.lerp(aim.set(state.x, tall ? 0.6 : 0.62, state.z - 0.5), n);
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
    if (intro > 0.002)
      camera.setViewOffset(
        canvas.clientWidth,
        canvas.clientHeight,
        tall ? 0 : -canvas.clientWidth * 0.17 * intro,
        tall ? -canvas.clientHeight * 0.05 * intro : 0,
        canvas.clientWidth,
        canvas.clientHeight,
      );
    else if (camera.view?.enabled) camera.clearViewOffset();

    sun.position.set(state.x + 5, 11, state.z + 4);
    sun.target.position.set(state.x, 0, state.z - 0.5);

    const effort = clamp(
      Math.abs(forward) / 8.6 + Math.abs(state.turn) * 0.1,
      0,
      1,
    );
    hum("motor", started ? 0.07 + effort * 0.38 : 0, 0.7 + effort * 0.9);
    hum("saw", state.blade * 0.36, 0.45 + state.blade * 0.6);

    renderer.render(world, camera);

    if (ratio > 1) {
      slow = deltaMs > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40) {
        ratio = Math.max(1, ratio - 0.35);
        slow = 0;
        resize();
      }
    }
  };
  const looking = new Vector3(0, 0.6, 4.7);

  return {
    frame,
    reset,
    stop() {
      stopped = true;
      hum("motor", 0);
      hum("saw", 0);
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
