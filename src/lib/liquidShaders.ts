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
  uniform float uTitle${side}, uFace${side};
  uniform vec4 uPose${side};

  vec4 layer${side}(vec2 uv) {
    vec2 p = (uv * 2.0 - 1.0) * vec2(uAspect, 1.0);
    vec3 c = backdrop(uGround${side}, p);
    vec2 t = (uv - uBox${side}.xy) / uBox${side}.zw;
    if (uTitle${side} > 0.0 && all(greaterThan(t, vec2(0.0))) && all(lessThan(t, vec2(1.0))))
      c = mix(c, steel(uInk${side}, t, p), texture2D(tTitle${side}, t).r * uTitle${side});
    float keep = 0.0;
    if (uFace${side} > 0.5) {
      vec4 f = face(p, uPose${side}, uGround${side}, keep);
      c = mix(c, f.rgb, f.a);
    }
    return vec4(c, keep);
  }
`;

/**
 * The whole picture: two scenes with a smear between them, and in front of it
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
    return c + dark * (lamp * (0.105 + 0.05 * (smoke - 0.5)));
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

  vec4 face(vec2 p, vec4 pose, vec3 ground, out float keep) {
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

  /** The sculptures. One melts away in lanes and drops while the next one runs together. */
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
      lane = noise(vec2(p.y * 4.5 + 3.0, uTime * 0.35)) * 0.6 + noise(vec2(p.y * 17.0, uTime * 0.5 + p.x)) * 0.4 - 0.5;
      float drip = noise(vec2(p.x * 6.0, uTime * 0.3));
      u.x += lane * melt * 0.30;
      u.y += drip * drip * melt * 0.16;
      grain = noise(vec2(p.x * 2.4 + lane * 2.0, p.y * 3.4) + uTime * 0.15) * 0.65 + noise(vec2(p.x * 6.0, p.y * 9.0)) * 0.35;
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
    vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.16, 0.3) + lane * 1.8 + p.x * 0.7));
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
    vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + angle * 0.32 + uTime * 0.1));
    c = mix(c, shot, cover);
    return c + (film * 0.45 + 0.5) * rim * smoothstep(0.0, 0.05, uOpen) * (1.0 - uOpen * 0.8);
  }

  void main() {
    vec4 base;
    vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
    if (uSweep <= 0.0) base = layerA(vUv);
    else if (uSweep >= 1.0) base = layerB(vUv);
    else {
      // The next scene is pulled across like paint, in lanes that run ahead and stay behind.
      float bell = sin(3.14159 * uSweep);
      float lane = noise(vec2(vUv.y * 2.6 + 3.0, uSweep * 1.4)) * 0.50
        + noise(vec2(vUv.y * 8.0 + vUv.x * 0.7, uSweep * 2.2 + 5.0)) * 0.30
        + noise(vec2(vUv.y * 27.0 + vUv.x * 1.3, uSweep * 2.6)) * 0.14
        + noise(vec2(vUv.y * 90.0, uSweep * 3.0)) * 0.06;
      float front = mix(1.6, -0.6, uSweep) + (lane - 0.5) * 1.9 * bell;
      float d = vUv.x - front;
      float turn = smoothstep(-0.018, 0.018, d);
      float pull = exp(-abs(d) * 4.2) * bell;
      vec4 a = vec4(0.0), b = vec4(0.0);
      float jitter = hash(gl_FragCoord.xy * 0.37 + uTime);
      for (int i = 0; i < ${taps}; i++) {
        // Stretched much more than blurred, so it stays wet and sharp.
        float k = 0.72 + 0.28 * (float(i) + jitter) / ${taps}.0;
        float x = pull * 0.5 * k;
        if (turn < 0.995) a += layerA(vec2(vUv.x + x, vUv.y));
        if (turn > 0.005) b += layerB(vec2(vUv.x - x, vUv.y));
      }
      base = mix(a, b, turn) / ${taps}.0;
      // A lip of liquid metal runs along the front.
      float lip = exp(-d * d * 1500.0) * bell;
      vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + lane * 2.6 + d * 9.0));
      base.rgb = mix(base.rgb, mix(vec3(dot(film, vec3(0.333))), film, 0.42) * 0.6 + 0.4, lip * 0.75);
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
  uniform vec2 uAt, uPush;
  uniform float uAspect, uKeep, uSize;
  void main() {
    vec2 old = texture2D(tFlow, vUv).xy;
    vec2 v = texture2D(tFlow, vUv - old * 0.012).xy * uKeep;
    vec2 d = (vUv - uAt) * vec2(uAspect, 1.0);
    // Wider than tall: it tears in lanes, as the smear does.
    float near = exp(-dot(d * vec2(0.8, 1.7), d * vec2(0.8, 1.7)) / uSize);
    v += uPush * near;
    gl_FragColor = vec4(clamp(v, -1.0, 1.0), 0.0, 1.0);
  }
`;

/** Tears the finished picture where it was pushed, and splits its colours there. */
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
    float lane = noise(vec2(vUv.y * 46.0, uTime * 0.7 + vUv.x * 2.0)) - 0.5;
    float curl = noise(vUv * vec2(uAspect, 1.0) * 9.0 + uTime * 0.3) - 0.5;
    vec2 tear = vec2(push.x * (0.13 + lane * 0.20) + push.y * curl * 0.14, push.y * 0.07 + push.x * curl * 0.07);
    vec2 split = vec2(length(push) * 0.012 + uVelocity * 0.0035 * (1.0 - keep), 0.0);
    vec3 c = vec3(
      texture2D(tWorld, vUv - tear - split).r,
      texture2D(tWorld, vUv - tear).g,
      texture2D(tWorld, vUv - tear * 0.92 + split).b
    );
    c += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * uGrain;
    gl_FragColor = vec4(c, 1.0);
  }
`;
