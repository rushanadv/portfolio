export const full = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const noise = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

/** What one scene shows behind its object. The two sides differ only in their names. */
const layer = (side: "A" | "B") => /* glsl */ `
  uniform vec3 uGround${side}, uInk${side};
  uniform sampler2D tTitle${side};
  uniform vec4 uBox${side};
  uniform float uTitle${side}, uFace${side}, uWorn${side};
  uniform vec4 uPose${side};

  vec4 layer${side}(vec2 uv) {
    vec2 p = (uv * 2.0 - 1.0) * vec2(uAspect, 1.0);
    vec3 c = backdrop(uGround${side}, p);
    vec2 t = (uv - uBox${side}.xy) / uBox${side}.zw;
    if (uTitle${side} > 0.0 && all(greaterThan(t, vec2(0.0))) && all(lessThan(t, vec2(1.0))))
      c = mix(c, steel(uInk${side}, t, p), texture2D(tTitle${side}, t).r * uTitle${side});
    float keep = 0.0;
    if (uFace${side} > 0.5) {
      vec4 f = face(p, uPose${side}, uGround${side}, uWorn${side}, keep);
      c = mix(c, f.rgb, f.a);
    }
    return vec4(c, keep);
  }
`;

/**
 * The whole picture: two scenes with a pour between them, and in front of it
 * the sculptures, one of which is always melting into the next.
 */
export const worldShader = (taps: number) => /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uAspect, uTime, uSweep;
  uniform vec2 uLook;
  ${noise}

  /** A wall in a photo studio: one soft light on it, and the floor below. */
  vec3 backdrop(vec3 ground, vec2 p) {
    float bright = dot(ground, vec3(0.3, 0.6, 0.1));
    float lamp = exp(-dot((p - vec2(0.12 * uAspect, 0.28)) * vec2(0.62, 0.95), (p - vec2(0.12 * uAspect, 0.28)) * vec2(0.62, 0.95)));
    float smoke = noise(vec2(p.x * 0.7 - uTime * 0.03, p.y * 1.5 + uTime * 0.04)) * 0.6 + noise(p * 2.3 + uTime * 0.05) * 0.4;
    float dark = 1.0 - smoothstep(0.05, 0.5, bright);
    vec3 c = ground * mix(0.84 + 0.16 * lamp, 1.0, dark);
    return c + dark * lamp * smoothstep(0.0, 0.1, ground.b) * (0.105 + 0.05 * (smoke - 0.5)) * vec3(0.72, 0.98, 1.45);
  }

  /** Letters are cut from brushed steel, and a light runs over them. */
  vec3 steel(vec3 ink, vec2 t, vec2 p) {
    float light = step(0.5, ink.g);
    float brush = noise(vec2(p.x * 3.0, p.y * 260.0)) - 0.5;
    float fold = smoothstep(0.98, 0.42, t.y) - 0.75 * smoothstep(0.44, 0.40, t.y) * smoothstep(-0.2, 0.40, t.y);
    float glint = exp(-pow((t.x - 0.5 - uLook.x * 0.55 + (t.y - 0.5) * 0.12) * 4.2, 2.0));
    vec3 pale = vec3(mix(1.0, 0.44, fold) + glint * 0.34 + brush * 0.09);
    vec3 dark = ink + vec3(fold * 0.085 + glint * 0.2 + brush * 0.05);
    return mix(dark, min(pale, vec3(1.0)), light);
  }

  uniform sampler2D tFace, tDepth, tWire;
  uniform float uAbout, uRead, uClear, uBeat, uWorn, uGlitch, uNod, uFoot, uLoose;
  uniform vec4 uBeats;
  uniform sampler2D tHelmet, tFlow;
  /** Where the helmet sits on the portrait: its middle, and half its size. */
  uniform vec3 uFit;

  /**
   * Wiped by the pointer, the portrait opens like wet paint, and under it he
   * wears his helmet.
   */
  void uncover(vec2 p, vec2 q, vec2 turn, vec3 ground, inout vec4 result, inout float keep) {
    float wiped = texture2D(tFlow, p / vec2(uAspect, 1.0) * 0.5 + 0.5).z;
    if (wiped < 0.04) return;
    float wave = (noise(q * 4.5 + vec2(0.0, uTime * 0.35)) - 0.5) * 0.5 + (noise(q * 12.0 - uTime * 0.2) - 0.5) * 0.14;
    float h = wiped + wave * smoothstep(0.04, 0.35, wiped) * (1.0 - smoothstep(0.75, 1.1, wiped));
    float s = fwidth(h) * 0.8 + 0.002;
    float open = smoothstep(0.42 - s, 0.42 + s, h);
    if (open <= 0.0) return;
    vec2 o = (q - uFit.xy) / uFit.z;
    // Round like a head, so it turns with the pointer more than a flat picture would.
    float round = sqrt(max(0.0, 1.0 - dot(o * vec2(1.25, 1.1), o * vec2(1.25, 1.1))));
    vec2 at = (o - turn * (round - 0.35) * 0.055) * 0.5 + 0.5;
    vec4 shot = all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0))) ? texture2D(tHelmet, at) : vec4(0.0);
    // Developed like the portrait: nearly without colour, only its blue is left.
    float tone = dot(shot.rgb, vec3(0.34, 0.54, 0.12));
    vec3 lit = mix(vec3(tone), shot.rgb, 0.72) * 1.06;
    // The light of the room moves a little over it as the head turns.
    lit *= 1.0 + 0.16 * exp(-pow((o.x + o.y * 0.35 - turn.x * 0.9) * 2.0, 2.0));
    lit = mix(lit, lit * 0.75 + ground * 0.12, smoothstep(0.35, 0.95, abs(o.x)) * 0.6);
    // The portrait lies on top, so its edge throws a little shadow inwards.
    lit *= 1.0 - 0.55 * exp(-max(h - 0.42, 0.0) * 26.0);
    // The helmet keeps the light off his neck and collar.
    float below = max(0.0, 0.709 * o.x * o.x - 0.869 - o.y);
    result.rgb *= 1.0 - open * 0.72 * exp(-below * 6.5) * smoothstep(-0.2, -0.45, q.y);
    // Hair that would stand out beside the helmet goes with the paint.
    float head = smoothstep(-0.5, -0.36, q.y);
    result.a *= 1.0 - open * head * (1.0 - shot.a);
    result.rgb = mix(result.rgb, lit, open * shot.a);
    result.a = max(result.a, open * shot.a);
    result.rgb += vec3(0.7, 0.78, 0.9) * exp(-pow((h - 0.42) * 60.0, 2.0)) * shot.a * 0.28;
    keep = max(keep, open * shot.a);
  }

  vec4 face(vec2 p, vec4 pose, vec3 ground, float helmet, out float keep) {
    keep = 0.0;
    vec2 q = (p - pose.xy) / pose.z;
    q.y += uNod * smoothstep(-0.8, 0.4, q.y);
    if (abs(q.x) > 1.05 || abs(q.y) > 1.05) return vec4(0.0);
    vec2 uv = q * 0.5 + 0.5;
    // The photograph has depth, so the head turns a little with the pointer.
    vec2 turn = vec2(uLook.x + sin(uTime * 0.35) * 0.12, uLook.y * 0.7);
    float deep = texture2D(tDepth, uv).r - 0.5;
    uv -= turn * deep * 0.026;
    vec4 c = texture2D(tFace, uv);
    // In black and white, like the rest of the room.
    float grey = dot(c.rgb, vec3(0.34, 0.54, 0.12));
    vec3 skin = vec3(mix(grey, grey * grey * (3.0 - 2.0 * grey), 0.4)) * 1.06;
    // On the beat a ring of light goes out over the face. It never changes shape.
    vec4 ring = exp(-pow(vec4(length(q - vec2(0.0, 0.12))) - uBeats * 1.7, vec4(2.0)) * 55.0) * exp(-uBeats * 3.2);
    skin *= 1.0 + dot(ring, vec4(0.16));
    // The colour of the room falls on the shoulders and the side of the head.
    float edge = smoothstep(0.2, 0.75, abs(q.x - 0.0)) * 0.55 + smoothstep(-0.3, -0.95, q.y) * 0.35;
    skin = mix(skin, skin * 0.7 + ground * 0.22, clamp(edge, 0.0, 0.7));
    vec4 result = vec4(skin, c.a);
    if (uWorn > 0.0) {
      vec2 w = uv;
      float slice = floor(uv.y * 46.0);
      w.x += (hash(vec2(slice, floor(uTime * 24.0))) - 0.5) * 0.11 * uGlitch * step(0.45, hash(vec2(slice * 1.7, floor(uTime * 17.0))));
      vec4 wire = texture2D(tWire, w);
      float along = wire.g / max(wire.a, 0.01);
      vec4 far = vec4(along) - (1.05 - uBeats * 3.0);
      vec4 glow = exp(-far * far * 190.0) * step(uBeats, vec4(0.6));
      float light = wire.r + wire.a * dot(glow, vec4(0.35));
      vec3 white = vec3(light) * vec3(1.0, 0.985, 0.96);
      result = vec4(result.rgb * (1.0 - wire.a) + white, max(result.a, wire.a));
      if (uGlitch > 0.01) {
        result.r += texture2D(tWire, w + vec2(0.014 * uGlitch, 0.0)).r * uGlitch * 0.8;
        result.b += texture2D(tWire, w - vec2(0.014 * uGlitch, 0.0)).r * uGlitch * 0.8;
      }
    }
    // The picture ends softly, never in a straight line.
    result.a *= smoothstep(-1.0, -1.0 + uFoot, q.y) * smoothstep(1.0, 0.9, abs(q.x));
    // Close up, it brightens as the visitor reads and steps back from the words.
    float reading = smoothstep(uRead - 0.5, uRead + 0.35, q.y);
    result.rgb *= mix(1.0, 0.42 + 0.58 * reading, uAbout);
    result.a *= mix(1.0, smoothstep(uClear - 0.55, uClear + 0.35, p.x), uAbout);
    keep = result.a * (1.0 - smoothstep(0.36, 0.52, length((q - vec2(0.0, 0.13)) * vec2(1.0, 0.74))));
    if (helmet > 0.5) uncover(p, q, turn, ground, result, keep);
    result.a *= 1.0 - uLoose;
    return result;
  }

  ${layer("A")}
  ${layer("B")}

  uniform sampler2D tSolidA, tSolidB;
  uniform float uShowA, uShowB, uPulse;

  vec3 develop(vec3 x) {
    x = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    return pow(x, vec3(1.0 / 2.2));
  }

  /** The sculptures. One melts and runs down while the next one runs together. */
  vec3 metal(vec3 c, vec2 p, out float body) {
    body = 0.0;
    float a = 4.0 * uShowA * (1.0 - uShowA);
    float b = 4.0 * uShowB * (1.0 - uShowB);
    float melt = max(a, b);
    vec2 u = vUv;
    // A beat runs through the steel as a shiver.
    u += 0.0009 * vec2(sin(p.y * 13.0 + uTime * 2.0), cos(p.x * 11.0 + uTime * 1.7)) * uPulse * 3.0;
    float grain = 0.5, lane = 0.0;
    if (melt > 0.001) {
      lane = noise(vec2(p.x * 4.5 + 3.0, uTime * 0.3)) * 0.6 + noise(vec2(p.x * 13.0, uTime * 0.4 + p.y)) * 0.4 - 0.5;
      // It sags and runs, faster in some places than in others.
      u.y += (lane * 0.42 + 0.12) * melt;
      u.x += sin(p.y * 7.0 + lane * 5.0) * melt * 0.012;
      grain = noise(vec2(p.x * 3.4, p.y * 1.7 + lane * 2.0) + uTime * 0.15) * 0.65 + noise(vec2(p.x * 8.0, p.y * 4.0)) * 0.35;
      grain = clamp((grain - 0.22) / 0.56, 0.0, 1.0) * 0.96 + 0.02;
    }
    // Its shadow falls on the wall, and its light spills into the dark.
    float dark = 1.0 - smoothstep(0.05, 0.5, dot(c, vec3(0.3, 0.6, 0.1)));
    vec4 near = vec4(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 o = vec2(cos(float(i) * 1.257 + 0.6), sin(float(i) * 1.257 + 0.6)) * vec2(0.022 / uAspect, 0.022);
      vec2 w = u + o + vec2(-0.012, 0.035);
      near += textureLod(tSolidA, w, 5.0) * uShowA + textureLod(tSolidB, w, 5.0) * uShowB;
    }
    near /= 5.0;
    c *= 1.0 - 0.36 * smoothstep(0.0, 1.0, near.a) * (1.0 - dark);
    c += dark * (1.0 - exp(-vec3(dot(near.rgb, vec3(0.333))) * 0.45)) * 0.26;
    if (max(uShowA, uShowB) <= 0.0) return c;

    vec4 one = texture2D(tSolidA, u);
    vec4 two = texture2D(tSolidB, u);
    float soft = 0.012 + fwidth(grain);
    float ka = uShowA >= 1.0 ? 1.0 : smoothstep(-soft, soft, uShowA - 1.0 + grain);
    float kb = uShowB >= 1.0 ? 1.0 : smoothstep(-soft, soft, uShowB - grain);
    // Where the two meet there is a bright wet edge.
    float wet = max(exp(-pow((uShowA - 1.0 + grain) * 16.0, 2.0)) * a, exp(-pow((uShowB - grain) * 16.0, 2.0)) * b);
    vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.05, 0.1) + lane * 1.8 + p.x * 0.7));
    for (int i = 0; i < 2; i++) {
      vec4 s = i == 0 ? one : two;
      float k = i == 0 ? ka : kb;
      if (s.a * k < 0.003) continue;
      vec3 lit = develop(s.rgb / max(s.a, 0.02));
      lit = mix(lit, vec3(0.55) + film * 0.42, wet * 0.8);
      c = mix(c, lit, s.a * k);
      body = max(body, s.a * k);
    }
    return c;
  }

  /** One run of paint per step, each as long as it likes, with a round end. */
  float drip(float x, float seed) {
    float at = fract(x) * 2.0 - 1.0;
    float far = 0.25 + 0.75 * hash(vec2(floor(x), seed));
    return far * pow(1.0 - at * at, 0.42);
  }

  uniform sampler2D tScreen;
  uniform float uOpen, uScreen;
  uniform vec2 uHole;
  /** The liquid opens, and the real thing is behind it. */
  vec3 look(vec3 c, vec2 p) {
    vec2 d = p - uHole;
    float angle = atan(d.y, d.x);
    float wave = (noise(vec2(angle * 2.2 + 9.0, uTime * 0.8)) + noise(vec2(-angle * 2.2 + 9.0, uTime * 0.7)) - 1.0) * 0.16;
    float reach = uOpen * (uAspect + 1.9) - 0.03;
    float e = reach * (1.0 + wave * (1.0 - uOpen * 0.7)) - length(d);
    float cover = smoothstep(-0.004, 0.004, e);
    float rim = exp(-e * e * 1400.0);
    vec2 view = p - normalize(d + 1e-4) * exp(-max(e, 0.0) * 7.0) * 0.16;
    float wide = max(uAspect / uScreen, uAspect < 0.9 ? 0.0 : 1.0);
    vec2 s = vec2(view.x / (wide * uScreen), uAspect < 0.9 ? view.y / wide : (view.y - 1.0) / wide + 1.0) * 0.5 + 0.5;
    vec3 shot = all(greaterThan(s, vec2(0.0))) && all(lessThan(s, vec2(1.0))) ? texture2D(tScreen, s).rgb : uGroundA * 0.4;
    vec3 film = mix(vec3(0.05, 0.2, 0.9), vec3(1.0), 0.5 + 0.5 * cos(6.283 * (angle * 0.32 + uTime * 0.1)));
    c = mix(c, shot, cover);
    return c + (film * 0.45 + 0.5) * rim * smoothstep(0.0, 0.05, uOpen) * (1.0 - uOpen * 0.8);
  }

  void main() {
    vec4 base;
    vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
    if (uSweep <= 0.0) base = layerA(vUv);
    else if (uSweep >= 1.0) base = layerB(vUv);
    else {
      // The next scene pours down like paint, in runs that hurry ahead and hang back.
      float bell = sin(3.14159 * uSweep);
      float runs = max(max(drip(p.x * 1.15 + 0.3, 3.0), drip(p.x * 2.1 + 5.2, 7.0) * 0.82), drip(p.x * 4.3 + 1.7, 11.0) * 0.5);
      float lane = 1.0 - clamp(runs * 0.78 + noise(vec2(p.x * 1.3 + 3.0, uSweep)) * 0.3, 0.0, 1.0);
      float front = mix(1.6, -0.6, uSweep) + (lane - 0.5) * 1.5 * bell;
      float d = vUv.y - front;
      float turn = smoothstep(-0.018, 0.018, d);
      float pull = exp(-abs(d) * 4.2) * bell;
      vec4 a = vec4(0.0), b = vec4(0.0);
      float jitter = hash(gl_FragCoord.xy * 0.37 + uTime);
      for (int i = 0; i < ${taps}; i++) {
        // Stretched much more than blurred, so it stays wet and sharp.
        float k = 0.72 + 0.28 * (float(i) + jitter) / ${taps}.0;
        float x = pull * 0.5 * k;
        if (turn < 0.995) a += layerA(vec2(vUv.x, vUv.y + x));
        if (turn > 0.005) b += layerB(vec2(vUv.x, vUv.y - x));
      }
      base = mix(a, b, turn) / ${taps}.0;
      // The edge is molten metal: bright steel, with deep blue in it.
      float lip = exp(-d * d * 1500.0) * bell;
      float film = 0.5 + 0.5 * cos(6.283 * (lane * 2.6 + d * 9.0));
      base.rgb = mix(base.rgb, mix(vec3(0.94, 0.97, 1.0), vec3(0.06, 0.2, 0.85), film), lip * 0.75);
      base.rgb *= 1.0 - 0.45 * exp(-max(d, 0.0) * 26.0) * step(0.0, d) * bell * (1.0 - lip);
      // Wet paint catches the light where it is thickest.
      base.rgb += (lane - 0.5) * pull * 0.5;
      base.a *= 1.0 - bell;
    }
    vec3 c = base.rgb;
    float body = 0.0;
    if (uShowA + uShowB > 0.0) c = metal(c, p, body);
    if (uOpen > 0.001) c = look(c, p);
    gl_FragColor = vec4(c, max(base.a * (1.0 - body), uOpen > 0.5 ? 1.0 : 0.0));
  }
`;

/** Where the visitor has pushed the picture lately, and how hard. */
export const flowShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tFlow;
  uniform vec2 uAt, uPush, uFrom;
  uniform float uAspect, uKeep, uSize, uWipe, uReach, uHeal;
  void main() {
    vec2 old = texture2D(tFlow, vUv).xy;
    vec3 was = texture2D(tFlow, vUv - old * 0.012).xyz;
    vec2 v = was.xy * uKeep;
    vec2 d = (vUv - uAt) * vec2(uAspect, 1.0);
    float near = exp(-dot(d, d) * 1.4 / uSize);
    v += uPush * near;
    // The wipe goes along the whole way of the pointer, and dries by itself.
    vec2 way = (uAt - uFrom) * vec2(uAspect, 1.0), to = (vUv - uFrom) * vec2(uAspect, 1.0);
    float off = length(to - way * clamp(dot(to, way) / max(dot(way, way), 1e-6), 0.0, 1.0));
    float wipe = max(was.z - uHeal, uWipe * (1.0 - smoothstep(uReach * 0.25, uReach, off)));
    gl_FragColor = vec4(clamp(v, -1.0, 1.0), max(wipe, 0.0), 1.0);
  }
`;

/** Stirs the finished picture where it was pushed. */
export const lensShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tWorld, tFlow;
  uniform float uTime, uVelocity, uAspect, uGrain;
  ${noise}
  void main() {
    vec2 push = texture2D(tFlow, vUv).xy;
    float keep = texture2D(tWorld, vUv).a;
    float force = length(push);
    push *= 1.0 - keep;
    // Stirred like thick paint: it follows the hand and curls at the sides.
    float curl = noise(vUv * vec2(uAspect, 1.0) * 6.0 + uTime * 0.25) - 0.5;
    vec2 tear = push * 0.15 + vec2(-push.y, push.x) * curl * 0.3;
    vec2 split = push * 0.002 + vec2(0.0, uVelocity * 0.001 * (1.0 - keep));
    vec3 c = vec3(
      texture2D(tWorld, vUv - tear - split).r,
      texture2D(tWorld, vUv - tear).g,
      texture2D(tWorld, vUv - tear * 0.92 + split).b
    );
    c += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * uGrain;
    gl_FragColor = vec4(c, 1.0);
  }
`;
