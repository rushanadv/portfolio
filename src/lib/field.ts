import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LinearSRGBColorSpace,
  NormalBlending,
  PerspectiveCamera,
  Mesh,
  PlaneGeometry,
  Points,
  Scene as ThreeScene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import {
  kinds,
  sceneIndex,
  scenes,
  type Pose,
  type Scene,
} from "@/content/scenes";
import type { ContributionDay } from "./contributionData";
import { breakUp, pieces, touches, watchHold } from "./burst";
import { buildShape, type Shape } from "./shapes";
import { atlas, glyphOf } from "./glyphs";
import { keepPace } from "./pace";
import { makeEarphones } from "./earphones";
import {
  hearMusic,
  hum,
  play,
  plugged,
  readLevel,
  setTone,
  wearing,
} from "./sound";
import {
  edge,
  frontAt,
  paintStage,
  sheetUp,
  stage,
  updateStage,
} from "./stage";

const cameraZ = 4;

/** How the visitor's pointer turns whatever is on stage. The face also nods. */
const headpose = /* glsl */ `
  uniform vec2 uLook;
  uniform float uNod;
  vec3 headpose(vec3 p, vec4 at) {
    float ry = at.w + uLook.x * 0.3 + sin(uTime * 0.35) * 0.07;
    float rx = -uLook.y * 0.2 + cos(uTime * 0.27) * 0.03 + uNod;
    p.xz = mat2(cos(ry), -sin(ry), sin(ry), cos(ry)) * p.xz;
    p.yz = mat2(cos(rx), sin(rx), -sin(rx), cos(rx)) * p.yz;
    return p * at.z + vec3(at.xy, 0.0);
  }
`;

const vertexShader = /* glsl */ `
  attribute vec4 placeA, placeB, seed;
  attribute vec4 colorA, colorB; // a is the character
  uniform float uMix, uForm, uTime, uLevel, uPixels, uPress, uVelocity, uAlphaA, uAlphaB;
  uniform vec2 uPointer;
  uniform vec3 uMusic;
  uniform vec4 uBeats;
  uniform float uFace, uLive, uAbout, uRead, uClear;
  uniform vec3 uTaps[6];
  uniform float uFront, uSame;
  attribute float piece;
  uniform float uBurst, uBurstB, uImpact;
  uniform vec3 uPieceAt[${pieces}], uPieceTo[${pieces}], uPieceTurn[${pieces}];
  uniform vec4 uPoseA, uPoseB;
  varying vec3 vColor;
  varying float vGlyph, vAlpha;

  ${headpose}

  // Pulled apart: each piece moves and turns as one solid thing.
  vec3 burst(vec3 p, float amount) {
    if (amount == 0.0 || piece < -0.5) return p;
    int k = int(piece + 0.5);
    float drift = uTime * 0.9 + piece * 2.4;
    vec3 turn = (uPieceTurn[k] + 0.09 * vec3(sin(drift), cos(drift * 0.8), sin(drift * 0.6))) * amount;
    float angle = length(turn) + 1e-5;
    vec3 axis = turn / angle;
    vec3 v = p - uPieceAt[k];
    v = v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - cos(angle));
    vec3 to = uPieceTo[k] + 0.025 * vec3(cos(drift * 0.7), sin(drift), 0.0);
    // A few crumbs come loose along the way.
    vec3 crumb = step(0.95, seed.z) * (seed.yxw - 0.5) * vec3(1.1, 1.1, 1.4);
    return uPieceAt[k] + v + (to + crumb) * amount;
  }

  void main() {
    vec3 a = headpose(burst(placeA.xyz, uBurst * (1.0 - uBurstB)), uPoseA);
    vec3 b = headpose(burst(placeB.xyz, uBurst * uBurstB), uPoseB);
    // Typeset: the edge of the rising sheet picks up each line as it passes.
    float start = clamp(a.y * 0.5 + 0.5, 0.0, 1.0) * 0.24 + seed.x * 0.04;
    float turn = clamp((uMix - start) / 0.72, 0.0, 1.0);
    // The same shape in a new place is a camera move: nothing comes apart.
    // Otherwise it changes while it is wrapped into the column.
    float m = mix(smoothstep(0.24, 0.76, turn), smoothstep(0.0, 1.0, uMix), uSame);
    float wrap = smoothstep(0.0, 0.36, turn) * (1.0 - smoothstep(0.6, 1.0, turn)) * (1.0 - uSame);
    float air = wrap;
    vec3 p = mix(a, b, m);

    // In transit the text wraps into a turning column: every character keeps its
    // line and goes round, half of them behind. Then it unrolls as the next shape.
    vec2 axis = mix(uPoseA.xy, uPoseB.xy, m);
    float girth = mix(uPoseA.z, uPoseB.z, m) * 0.62;
    float rung = floor((p.y - axis.y) * 26.0 + 0.5) / 26.0;
    girth *= 1.0 + 0.16 * sin(rung * 4.0 + uMix * 5.0);
    float around = acos(clamp((p.x - axis.x) / (girth * 1.5), -1.0, 1.0)) * (seed.w > 0.5 ? 1.0 : -1.0);
    around += (uMix - 0.5) * 5.0 + rung * 1.1 + (seed.y - 0.5) * 0.12;
    vec3 column = vec3(axis.x + cos(around) * girth, axis.y + rung * 1.12, sin(around) * girth);
    // Loose text in the background stays where it is.
    wrap *= step(-0.42, min(placeA.z, placeB.z));
    p = mix(p, column, wrap);
    // A few stay loose in the air around it.
    float angle = seed.y * 6.283 + uTime * 0.35 + p.y * 1.6;
    p += vec3(cos(angle), sin(angle * 1.3), sin(angle)) * air * 0.22 * pow(seed.z, 9.0);
    float behind = wrap * smoothstep(0.25, -0.7, sin(around));

    // Loose text before the visitor enters.
    float line = clamp(0.5 - placeB.y * 0.5, 0.0, 1.0) * 0.6 + seed.x * 0.4;
    float gather = smoothstep(line * 0.6, line * 0.6 + 0.4, uForm);
    vec3 loose = (seed.yzw - 0.5) * vec3(5.4, 2.8, 2.4);
    loose.xy += vec2(sin(uTime * 0.13 + seed.w * 9.0), cos(uTime * 0.11 + seed.y * 9.0)) * 0.12;
    p = mix(loose, p, gather);
    // A character lights up as it lands.
    float set = min(turn > 0.0 && uSame < 0.5 ? turn : 1.0, gather);
    float land = smoothstep(0.6, 0.9, set) * (1.0 - smoothstep(0.9, 1.0, set));

    // Snapped back together, the object rings.
    land = max(land, uImpact * step(-0.5, piece) * (0.45 + 0.55 * seed.z));

    // At rest the surface breathes with the music.
    float wave = sin(p.x * 5.0 + uTime * 0.9) * cos(p.y * 4.0 - uTime * 0.7);
    p.z += wave * (0.012 + uLevel * (0.13 - uFace * 0.08));
    p.y += uVelocity * (seed.z - 0.5) * 0.35;

    // The face hears the music: every drum hit sends a ring of larger, brighter
    // characters out from the middle. Nothing leaves its place, so it stays a face.
    vec2 rest = mix(placeA.xy, placeB.xy, m);
    float reach = length(rest * vec2(1.15, 0.9));
    vec4 rings = vec4(reach) - uBeats * 1.5;
    vec4 glow = exp(-rings * rings * 42.0) * (1.0 - smoothstep(0.15, 1.0, uBeats));
    float ring = min(1.0, glow.x + glow.y + glow.z + glow.w) * uFace;
    float shine = step(0.86, fract(seed.y * 7.0 + floor(uTime * 9.0) * 0.137)) * uMusic.z * uFace;
    p.z += (ring * 0.09 + uMusic.x * 0.04 * (1.0 - smoothstep(0.0, 0.9, reach))) * uFace;

    // The pointer parts the text.
    vec2 away = p.xy - uPointer;
    float near = exp(-dot(away, away) * 26.0) * uPress;
    p.xy += normalize(away + 1e-4) * near * 0.085;
    p.z += near * 0.22;

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float size = mix(placeA.w * uPoseA.z, placeB.w * uPoseB.z, m);
    size = mix(0.026, size, gather) * (1.0 + near * 0.9 + uLevel * (0.35 - uFace * 0.27) + ring * 0.26 + shine * 0.3 + uMusic.x * uFace * 0.05 + land * 0.45);
    gl_PointSize = max(1.5, size * uPixels / -view.z);

    float churn = max(max(air, 1.0 - gather), near);
    vec4 mine = m < 0.5 ? colorA : colorB;
    // A character takes the colours of the sheet it lies on.
    float over = uFront > 8.0 ? m : step(gl_Position.y / gl_Position.w + (seed.y - 0.5) * 0.14, uFront);
    float base = floor(mine.a * 255.0 + 0.5);
    vGlyph = mod(base + floor(uTime * (2.0 + seed.y * 7.0)) * step(0.08, churn) * (1.0 + floor(seed.z * 5.0)), 64.0);
    // Light, never a new hue: the gain stops where the brightest channel is full.
    vec3 own = mix(colorA.rgb, colorB.rgb, over);
    // Beside the introduction, the face is lit as far as the visitor has read.
    float row = rest.y + (seed.y - 0.5) * 0.07;
    float unread = uAbout * (1.0 - smoothstep(-0.03, 0.03, row - uRead));
    float beam = uAbout * exp(-pow((row - uRead) * 16.0, 2.0));
    // Where a written letter lands, the characters around it flare.
    float tap = 0.0;
    for (int i = 0; i < 6; i++) {
      vec2 off = rest - uTaps[i].xy;
      tap += exp(-dot(off, off) * 90.0) * (1.0 - smoothstep(0.05, 0.6, uTaps[i].z));
    }
    tap = min(tap, 1.0) * uFace;
    gl_PointSize *= 1.0 + tap * 0.9;
    float gain = 1.0 + tap * 1.6 + land * 0.5 + beam * 1.4 + uFace * (ring * 0.24 + shine * 0.4 + uMusic.x * 0.05 - uLive * 0.08);
    vColor = own * min(gain, 1.0 / max(0.001, max(own.r, max(own.g, own.b))));
    // The portrait ends in loose air, not in the straight edge of the photo.
    float hem = mix(1.0, smoothstep(-1.0, -0.66, rest.y + (seed.x - 0.5) * 0.16), uFace);
    // It is so close that it reaches under the words, and fades there.
    hem *= 1.0 - uAbout * 0.75 * (1.0 - smoothstep(uClear - 0.3, uClear + 0.3, p.x));
    hem *= 1.0 - unread * 0.55;
    vAlpha = mix(uAlphaA, uAlphaB, m) * mix(0.55, 1.0, gather) * hem * (1.0 - behind * 0.68)
      * smoothstep(0.0002, 0.003, size);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uFade;
  varying vec3 vColor;
  varying float vGlyph, vAlpha;
  void main() {
    vec2 cell = vec2(mod(vGlyph, 8.0), floor(vGlyph / 8.0));
    float ink = texture2D(uAtlas, (cell + gl_PointCoord) / 8.0).a;
    float alpha = ink * vAlpha * uFade;
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

/** The next colour comes up the screen as a sheet whose edge is made of characters. */
const sheetShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uScreen;
  uniform float uCell, uLine, uBand, uSolid, uTime;
  uniform vec3 uSheet;
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 at = vec2(gl_FragCoord.x, uScreen.y - gl_FragCoord.y) / uCell;
    vec2 cell = floor(at);
    // 0 where the edge begins, 1 where the sheet is solid.
    float depth = ((cell.y + 1.0) * uCell - uLine + uBand) / uBand;
    float ragged = chance(vec2(cell.x, 3.0)) * 0.55 + chance(cell) * 0.45;
    float tone = depth * 1.7 - ragged * 0.7;
    if (tone <= 0.0) discard;
    float alpha = 1.0;
    if (uSolid < 0.5 || tone < 1.0) {
      // Light characters first, then heavier ones, as in the shapes.
      float glyph = floor(clamp(tone * 0.8 + chance(cell + floor(uTime * 9.0)) * 0.2, 0.0, 1.0) * 59.0);
      vec2 grid = vec2(mod(glyph, 8.0), floor(glyph / 8.0));
      alpha = textureGrad(uAtlas, (grid + fract(at)) / 8.0, dFdx(at) / 8.0, dFdy(at) / 8.0).a;
      // On a sheet of the same colour only the edge shows: one line of type running up.
      if (uSolid < 0.5) alpha *= smoothstep(0.0, 0.5, depth) * (1.0 - smoothstep(0.7, 1.25, depth));
    }
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(uSheet, alpha);
  }
`;

export async function startField(
  canvas: HTMLCanvasElement,
  days: ContributionDay[],
  first: number,
) {
  const small = window.innerWidth < 768;
  const count = small ? 12500 : 26000;
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  let ratio = Math.min(window.devicePixelRatio, 2);
  const camera = new PerspectiveCamera(
    (2 * Math.atan(1 / cameraZ) * 180) / Math.PI,
    1,
    0.1,
    20,
  );
  camera.position.z = cameraZ;

  // Shapes that share a picture and colours share one buffer.
  const cache = new Map<string, Promise<Shape>>();
  const ready = new Map<number, Shape>();
  const want = (index: number) => {
    const scene = scenes[index];
    if (!scene) return;
    const key = `${scene.shape}${scene.lo}${scene.hi}`;
    let shape = cache.get(key);
    if (!shape) cache.set(key, (shape = buildShape(scene, count, days)));
    return shape.then((built) => void ready.set(index, built));
  };
  await want(first);

  const geometry = new BufferGeometry();
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geometry.setAttribute("seed", new BufferAttribute(seeds, 4));
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(count * 3), 3),
  );
  const bind = (side: "A" | "B", shape: Shape) => {
    for (const [name, array, items, normal] of [
      [`place${side}`, shape.place, 4, false],
      [`color${side}`, shape.color, 4, true],
    ] as const) {
      const current = geometry.getAttribute(name) as BufferAttribute;
      if (current) {
        // Name the whole range: a machine may add its own smaller one this frame.
        current.clearUpdateRanges();
        current.addUpdateRange(0, array.length);
        current.array.set(array);
        current.needsUpdate = true;
      } else {
        geometry.setAttribute(
          name,
          new BufferAttribute(array.slice(), items, normal),
        );
      }
    }
  };
  geometry.setAttribute(
    "piece",
    new BufferAttribute(new Float32Array(count).fill(-1), 1),
  );
  const portrait = sceneIndex("contact");
  let boundA = first;
  let boundB = first;
  bind("A", ready.get(first)!);
  bind("B", ready.get(first)!);

  const uniforms = {
    uAtlas: { value: atlas() },
    uMix: { value: 0 },
    uForm: { value: 0 },
    uTime: { value: 0 },
    uLevel: { value: 0 },
    uPixels: { value: 1 },
    uPress: { value: 0 },
    uVelocity: { value: 0 },
    uAlphaA: { value: 1 },
    uAlphaB: { value: 1 },
    uFade: { value: 1 },
    uPointer: { value: new Vector2(9, 9) },
    uLook: { value: new Vector2() },
    uFace: { value: 0 },
    /** Whether shape A and shape B are the face. */
    uSide: { value: new Vector2() },
    /** With earphones in, the head goes with the drums. */
    uNod: { value: 0 },
    /** 1 while music plays: the face rests a little darker, so hits show. */
    uLive: { value: 0 },
    /** How far the introduction is on stage, and the height it has been read to. */
    uAbout: { value: 0 },
    uRead: { value: 1 },
    /** Where the words end, across the screen. */
    uClear: { value: 0 },
    /** Where the last written letters landed, and how long ago. */
    uTaps: { value: Array.from({ length: 6 }, () => new Vector3(9, 9, 9)) },
    uMusic: { value: new Vector3() },
    /** Seconds since each of the last four drum hits. */
    uBeats: { value: new Vector4(9, 9, 9, 9) },
    uPoseA: { value: new Vector4() },
    uPoseB: { value: new Vector4() },
    /** Height of the sheet's edge, or 9 without one. */
    uFront: { value: 9 },
    /** 1 when both scenes show the same shape. */
    uSame: { value: 0 },
    /** How far the held object has come apart, and whether it is shape B. */
    uBurst: { value: 0 },
    uBurstB: { value: 0 },
    /** Fades from 1 after the pieces hit each other. */
    uImpact: { value: 0 },
    uPieceAt: { value: Array.from({ length: pieces }, () => new Vector3()) },
    uPieceTo: { value: Array.from({ length: pieces }, () => new Vector3()) },
    uPieceTurn: { value: Array.from({ length: pieces }, () => new Vector3()) },
    uScreen: { value: new Vector2(1, 1) },
    uCell: { value: 16 },
    uLine: { value: 0 },
    uBand: { value: 1 },
    uSolid: { value: 1 },
    uSheet: { value: new Vector3() },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: NormalBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const world = new ThreeScene();
  const sheet = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms,
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: sheetShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sheet.frustumCulled = false;
  sheet.renderOrder = -1;
  world.add(sheet, points);
  const earphones = await makeEarphones(uniforms, headpose);
  world.add(earphones.points);
  let nod = 0;
  let jack = plugged();
  let bow = 0;
  /** Seconds since his music was cut off, and how much he minds. */
  let startled = 9;
  let stare = 0;
  const sheetColour = new Color();
  stage.sheet = true;
  renderer.setClearColor(new Color(0), 0);

  let aspect = 1;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    uniforms.uPixels.value = (height * ratio * cameraZ) / 2;
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const pointer = new Vector2(9, 9);
  const look = new Vector2();
  const turned = new Vector2();
  let press = 0;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const move = (event: PointerEvent) => {
    const x = (event.clientX / window.innerWidth) * 2 - 1;
    const y = 1 - (event.clientY / window.innerHeight) * 2;
    if (press === 0) uniforms.uPointer.value.set(x * aspect, y);
    pointer.set(x * aspect, y);
    look.set(x, y);
    press = 1;
  };
  const leave = () => {
    press = 0;
    look.set(0, 0);
  };
  if (fine) {
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
  }

  const setPose = (value: Vector4, pose: Pose) =>
    value.set(pose.x * aspect, pose.y, pose.s, pose.r ?? 0);

  /** What an object does while the visitor only looks at it. */
  const stir = (pose: Vector4, scene: Scene, time: number) => {
    if (scene.stir === "lift") pose.y += Math.sin(time * 0.9) * 0.028;
    else if (scene.stir === "glide") {
      pose.x += Math.sin(time * 0.5) * 0.03;
      pose.y += Math.sin(time * 0.8) * 0.035;
      pose.w += Math.sin(time * 0.6) * 0.2;
    } else if (scene.stir === "ring") {
      // It goes off for a moment, then rests.
      const now = time % 4;
      const loud = now < 0.8 ? Math.sin((now / 0.8) * Math.PI) : 0;
      pose.x += Math.sin(time * 66) * 0.007 * loud;
    }
  };

  /** The object being pulled apart. The face and plain dust never are. */
  const held = { index: -1, pull: 0, speed: 0, peak: 0, down: false };
  const canHold = () => {
    const { shape } = scenes[stage.from];
    return (
      stage.mix < 0.02 &&
      stage.sweep < 0.02 &&
      stage.form > 0.9 &&
      stage.fade > 0.6 &&
      shape !== "portrait" &&
      shape !== "dust" &&
      boundA === stage.from
    );
  };
  const hold = watchHold({
    hit(clientX, clientY) {
      const shape = ready.get(stage.from);
      if (!shape || !canHold()) return false;
      const { x, y, z: size, w: turn } = uniforms.uPoseA.value;
      const px = ((clientX / window.innerWidth) * 2 - 1) * aspect - x;
      const py = 1 - (clientY / window.innerHeight) * 2 - y;
      return touches(shape, px / size / Math.cos(turn), py / size);
    },
    start() {
      if (!canHold()) return;
      if (held.index !== stage.from || held.pull < 0.05) {
        const piece = geometry.getAttribute("piece") as BufferAttribute;
        breakUp(
          ready.get(stage.from)!,
          (geometry.getAttribute("placeA") as BufferAttribute)
            .array as Float32Array,
          piece.array as Float32Array,
          uniforms.uPieceAt.value,
          uniforms.uPieceTo.value,
          uniforms.uPieceTurn.value,
        );
        piece.needsUpdate = true;
      }
      held.index = stage.from;
      held.down = true;
      held.peak = 0;
      document.documentElement.classList.add("has-held");
      void play("smash", 0.4);
      // The music goes under water until the object is whole again.
      setTone(420);
    },
    end() {
      held.down = false;
    },
  });
  const pull = (delta: number) => {
    uniforms.uImpact.value *= Math.exp(-5.5 * delta);
    if (held.index < 0) return;
    if (held.down && stage.mix > 0.02) hold.stop();
    // Off the stage altogether: there is nothing left to put together.
    const gone = held.index !== boundA && held.index !== boundB;
    // It opens with a slow heave and closes hard. Small steps keep the spring calm.
    const [stiff, damp] = held.down ? [70, 11] : [260, 9];
    for (let i = 0; i < 4; i++) {
      held.speed +=
        (((held.down ? 1 : 0) - held.pull) * stiff - held.speed * damp) *
        (delta / 4);
      held.pull += held.speed * (delta / 4);
    }
    held.peak = Math.max(held.peak, held.pull);
    if (gone || (!held.down && held.pull <= 0)) {
      if (!gone) {
        const force = Math.min(1, held.peak);
        uniforms.uImpact.value = force;
        void play("thud", 0.25 + force * 0.6);
        navigator.vibrate?.(Math.round(force * 25));
      }
      setTone(scenes[stage.from].tone);
      held.index = -1;
      held.pull = held.speed = 0;
    }
    uniforms.uBurst.value = held.pull;
    uniforms.uBurstB.value = held.index === boundA ? 0 : 1;
  };

  /** Seconds each machine has been running, and how much power it has. */
  const running = new Map<number, { time: number; power: number }>();
  let humming = "";
  const operate = (delta: number) => {
    const { from, to, mix } = stage;
    let loud: { name: string; volume: number } | null = null;
    const settle = () => {
      if (humming && humming !== loud?.name) hum(humming, 0);
      humming = loud?.name ?? "";
      if (loud) hum(loud.name, loud.volume);
    };
    if (stage.fade < 0.01) return settle();
    for (const [index, side, share] of [
      [from, "A", from === to ? 1 : 1 - mix],
      [to, "B", from === to ? 0 : mix],
    ] as const) {
      const shape = ready.get(index);
      if (!shape?.move || (side === "A" ? boundA : boundB) !== index) continue;
      if (share <= 0) {
        running.delete(index);
        continue;
      }
      const state = running.get(index) ?? { time: 0, power: 0 };
      running.set(index, state);
      const wish = scenes[index].throttled ? stage.throttle : 1;
      state.power +=
        ((share > 0.6 ? wish : 0) - state.power) * (1 - Math.exp(-3 * delta));
      // Nothing runs while it is in pieces.
      if (held.index === index) state.power = 0;
      const before = state.time;
      state.time += delta * state.power;
      const place = geometry.getAttribute(`place${side}`) as BufferAttribute;
      shape.move(place.array as Float32Array, state.time);
      place.addUpdateRange(0, shape.moving! * 4);
      place.needsUpdate = true;

      const { machine } = shape;
      if (machine?.shake)
        uniforms[`uPose${side}`].value.y += machine.shake(state.time);
      // The yellow title scene shares the combat robot, but stays quiet.
      if (!scenes[index].sound || stage.fade < 0.3) continue;
      if (machine?.hum)
        loud = {
          name: machine.hum.name,
          volume: machine.hum.volume * state.power * stage.fade,
        };
      if (machine?.cues && state.power > 0.5) {
        const { period, at } = machine.cues;
        const start = before % period;
        const end = start + state.time - before;
        for (const [when, name, volume] of at)
          if (when >= start && when < end) void play(name, volume);
      }
    }
    settle();
  };

  let beatsSeen = 0;
  let previousY = window.scrollY;
  const sharpest = ratio;
  const watchPace = keepPace((sharp) => {
    ratio = sharp ? sharpest : 1;
    resize();
  });
  let stopped = false;

  /** The characters around this point of the face become the written letter. */
  let nextTap = 0;
  const engrave = ({ letter, x, y }: (typeof stage.strikes)[number]) => {
    const glyph = glyphOf(letter);
    const shape = ready.get(portrait);
    if (glyph < 0 || !shape) return;
    uniforms.uTaps.value[nextTap++ % 6].set(x, y, 0);
    const { place, color } = shape;
    for (let i = 0; i < count; i++)
      if (
        // Sprinkled thinly and widely, so the face keeps its light and shade.
        Math.random() < 0.09 &&
        place[i * 4 + 2] > -0.42 &&
        Math.hypot(place[i * 4] - x, place[i * 4 + 1] - y) < 0.32
      )
        color[i * 4 + 3] = glyph;
    for (const [side, bound] of [
      ["A", boundA],
      ["B", boundB],
    ] as const)
      if (ready.get(bound) === shape) {
        const live = geometry.getAttribute(`color${side}`) as BufferAttribute;
        live.array.set(color);
        live.needsUpdate = true;
      }
  };

  /** Moves the page state every frame, and draws unless the text is hidden. */
  const frame = (time: number, deltaMs: number) => {
    if (stopped) return;
    const delta = Math.min(deltaMs / 1000, 0.06);
    const now = performance.now();
    updateStage(delta, now);
    paintStage();

    const { from, to, mix } = stage;
    for (const index of [from, to, to + 1, from - 1])
      if (!ready.has(index)) void want(index);
    if (boundA !== from && ready.has(from)) {
      bind("A", ready.get(from)!);
      boundA = from;
    }
    if (boundB !== to && ready.has(to)) {
      bind("B", ready.get(to)!);
      boundB = to;
    }

    const y = window.scrollY;
    const speed = Math.max(-1, Math.min(1, (y - previousY) / (delta * 5200)));
    previousY = y;
    uniforms.uVelocity.value +=
      (speed - uniforms.uVelocity.value) * (1 - Math.exp(-5 * delta));
    uniforms.uTime.value = time;
    uniforms.uLevel.value = readLevel();
    uniforms.uMix.value = mix;
    uniforms.uForm.value = stage.form;
    uniforms.uFade.value = stage.fade;
    // The face stays whole: only the objects part around the pointer.
    const face =
      (scenes[from].shape === "portrait" ? 1 - mix : 0) +
      (scenes[to].shape === "portrait" ? mix : 0);
    uniforms.uFace.value = face * stage.form;
    uniforms.uSide.value.set(
      scenes[from].shape === "portrait" ? 1 : 0,
      scenes[to].shape === "portrait" ? 1 : 0,
    );
    uniforms.uAbout.value =
      (scenes[from].id === "about" ? 1 - mix : 0) +
      (scenes[to].id === "about" && to !== from ? mix : 0);
    uniforms.uRead.value +=
      ((aspect < 0.9 ? 0.7 - stage.read * 1.3 : 0.56 - stage.read * 0.75) -
        uniforms.uRead.value) *
      (1 - Math.exp(-7 * delta));
    uniforms.uClear.value = aspect < 0.9 ? -9 : aspect * 0.18;
    for (const tap of uniforms.uTaps.value) tap.z += delta;
    for (const strike of stage.strikes.splice(0)) engrave(strike);
    const heard = hearMusic(time);
    uniforms.uMusic.value.set(heard.bass, heard.mid, heard.high);
    uniforms.uLive.value +=
      ((heard.playing ? 1 : 0) - uniforms.uLive.value) *
      (1 - Math.exp(-1.8 * delta));
    const beats = uniforms.uBeats.value.addScalar(delta);
    if (heard.beats !== beatsSeen) {
      beatsSeen = heard.beats;
      beats.set(0, beats.x, beats.y, beats.z);
      if (wearing()) nod = 1;
    }
    nod *= Math.exp(-6 * delta);
    // Listening, he looks down a little. When the plug is pulled he looks up.
    if (jack !== plugged()) {
      if (jack) {
        startled = 0;
        beats.set(0, beats.x, beats.y, beats.z);
      }
      jack = plugged();
    }
    startled += delta;
    stare +=
      ((startled < 2.6 ? 1 : 0) - stare) *
      (1 - Math.exp((startled < 2.6 ? -9 : -2) * delta));
    const listening =
      wearing() && heard.playing ? 1 - uniforms.uAbout.value : 0;
    bow += (listening - bow) * (1 - Math.exp(-2.5 * delta));
    uniforms.uNod.value +=
      ((nod * 0.05 + bow * (1 - stare) * 0.09 - stare * 0.12) * face -
        uniforms.uNod.value) *
      (1 - Math.exp(-16 * delta));
    const seen = face > 0.5 && stage.fade > 0.05 && stage.form > 0.7;
    if (earphones.frame(wearing(), delta, seen)) {
      void play("grip", 0.3);
      // They click in, and the face answers with one ring.
      beats.set(0, beats.x, beats.y, beats.z);
    }
    const whole = face > 0.02 || (scenes[from].throttled && mix < 0.5);
    const push = whole || held.index >= 0 ? 0 : press;
    uniforms.uPress.value +=
      (push - uniforms.uPress.value) * (1 - Math.exp(-5.6 * delta));
    uniforms.uPointer.value.lerp(pointer, 1 - Math.exp(-12 * delta));
    uniforms.uLook.value.lerp(
      turned.copy(look).multiplyScalar((1 - face * 0.6) * (1 - stare * face)),
      1 - Math.exp(-3.5 * delta),
    );
    const tall = aspect < 0.9;
    setPose(uniforms.uPoseA.value, scenes[from][tall ? "tall" : "wide"]);
    setPose(uniforms.uPoseB.value, scenes[to][tall ? "tall" : "wide"]);
    stir(uniforms.uPoseA.value, scenes[from], time);
    stir(uniforms.uPoseB.value, scenes[to], time);
    uniforms.uPoseA.value.z *= 1 + stare * face * 0.05;
    uniforms.uPoseB.value.z *= 1 + stare * face * 0.05;
    pull(delta);
    // The blow shakes the object for a moment.
    const shake = uniforms.uImpact.value ** 2 * 0.022;
    uniforms.uPoseA.value.x += Math.sin(time * 71) * shake;
    uniforms.uPoseA.value.y += Math.cos(time * 83) * shake;
    operate(delta);
    const strength = ({ alpha, tallAlpha }: Scene) =>
      (tall ? tallAlpha : undefined) ?? alpha ?? 1;
    uniforms.uAlphaA.value = strength(scenes[from]);
    uniforms.uAlphaB.value = strength(scenes[to]);

    const up = sheetUp();
    sheet.visible = up;
    uniforms.uFront.value = 9;
    uniforms.uSame.value = scenes[from].shape === scenes[to].shape ? 1 : 0;
    if (up) {
      // The canvas can be taller than the window on phones, so go by the window.
      const tallness = window.innerHeight * ratio;
      const solid = scenes[from].ground !== scenes[to].ground;
      const front = frontAt(stage.sweep);
      uniforms.uScreen.value.set(canvas.width, canvas.height);
      uniforms.uCell.value = Math.max(11, window.innerHeight / 58) * ratio;
      uniforms.uLine.value = front * tallness;
      uniforms.uBand.value = edge * tallness;
      uniforms.uSolid.value = solid ? 1 : 0;
      if (solid)
        uniforms.uFront.value =
          1 - (2 * (front - edge * 0.45) * tallness) / canvas.height;
      const tint = solid ? scenes[to].ground : scenes[to].ink;
      sheetColour.setStyle(tint, LinearSRGBColorSpace);
      uniforms.uSheet.value.setFromColor(sheetColour);
    }
    points.visible = stage.fade > 0.01;
    if (points.visible || up) {
      canvas.style.visibility = "visible";
      renderer.render(world, camera);
    } else {
      canvas.style.visibility = "hidden";
    }

    if (sharpest > 1) watchPace(deltaMs);
  };

  // Load the rest quietly, in scroll order.
  void (async () => {
    for (let i = 0; i < scenes.length && !stopped; i++) {
      await want(i);
      // One pointer move away from the scene before the work.
      if (scenes[i].id === "choose") await Promise.all(kinds.map(want));
      // Only while the page has nothing better to do.
      await new Promise<unknown>((resolve) =>
        "requestIdleCallback" in window
          ? requestIdleCallback(resolve, { timeout: 400 })
          : setTimeout(resolve, 40),
      );
    }
  })();

  /** Where a point of the shape on stage is on the screen, as `headpose` puts it. */
  const place = ({ x, y, z }: { x: number; y: number; z: number }) => {
    const side = stage.mix < 0.5 ? uniforms.uPoseA : uniforms.uPoseB;
    const time = uniforms.uTime.value;
    const [gaze, { x: left, y: up, z: size, w: turn }] = [
      uniforms.uLook.value,
      side.value,
    ];
    const ry = turn + gaze.x * 0.3 + Math.sin(time * 0.35) * 0.07;
    const rx =
      -gaze.y * 0.2 + Math.cos(time * 0.27) * 0.03 + uniforms.uNod.value;
    // GLSL lists matrices by column.
    const x1 = Math.cos(ry) * x + Math.sin(ry) * z;
    const z1 = -Math.sin(ry) * x + Math.cos(ry) * z;
    const y1 = Math.cos(rx) * y - Math.sin(rx) * z1;
    const z2 = Math.sin(rx) * y + Math.cos(rx) * z1;
    const near = cameraZ / (cameraZ - z2 * size);
    const half = canvas.clientHeight / 2;
    return {
      x: canvas.clientWidth / 2 + (x1 * size + left) * near * half,
      y: half - (y1 * size + up) * near * half,
    };
  };
  return {
    frame,
    /** Where the loose wire begins. */
    chest: () => place(earphones.knot),
    threaded: earphones.threaded,
    /** Whether the loose wire hangs on the chest. */
    cable(on: boolean) {
      earphones.cable.value = on ? 1 : 0;
    },
    stop() {
      stopped = true;
      stage.sheet = false;
      hold.destroy();
      sheet.geometry.dispose();
      sheet.material.dispose();
      if (humming) hum(humming, 0);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      earphones.stop();
      geometry.dispose();
      material.dispose();
      uniforms.uAtlas.value.dispose();
      renderer.dispose();
    },
  };
}
