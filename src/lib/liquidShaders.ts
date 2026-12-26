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
  uniform float uTitle${side}, uFace${side}, uBot${side};
  uniform vec4 uPose${side};

  vec4 layer${side}(vec2 uv) {
    vec2 p = (uv * 2.0 - 1.0) * vec2(uAspect, 1.0);
    vec3 c = backdrop(uGround${side}, p);
    vec2 t = (uv - uBox${side}.xy) / uBox${side}.zw;
    if (uTitle${side} > 0.0 && all(greaterThan(t, vec2(0.0))) && all(lessThan(t, vec2(1.0))))
      c = mix(c, uInk${side}, texture2D(tTitle${side}, t).r * uTitle${side});
    float keep = 0.0;
    if (uFace${side} > 0.5) {
      vec4 f = face(p, uPose${side}, uGround${side}, keep);
      c = mix(c, f.rgb, f.a);
    }
    if (uBot${side} > 0.5) c = robot(c, uv);
    return vec4(c, keep);
  }
`;

/**
 * The whole picture: two scenes with a smear of paint between them, and one body
 * of liquid metal in front that is always turning into the next object.
 */
export const worldShader = (taps: number) => /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uAspect, uTime, uSweep, uMix, uFade, uForm;
  uniform vec2 uLook;
  ${noise}

  vec3 backdrop(vec3 ground, vec2 p) {
    float lamp = 1.0 - smoothstep(0.0, 2.1, length((p - vec2(0.45 * uAspect, 0.5)) * vec2(0.75, 1.0)));
    float fold = noise(vec2(p.x * 0.5 - uTime * 0.03, p.y * 1.7 + uTime * 0.05));
    vec3 c = ground * (0.86 + 0.14 * lamp + 0.05 * (fold - 0.5));
    return c + (0.035 + 0.05 * lamp) * lamp;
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
    vec3 skin = c.rgb;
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

  uniform sampler2D tRobot;
  vec3 robot(vec3 c, vec2 uv) {
    vec4 r = texture2D(tRobot, uv);
    if (r.a < 0.003) return c;
    vec3 lit = r.rgb;
    lit = clamp((lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14), 0.0, 1.0);
    lit = pow(lit, vec3(1.0 / 2.2));
    return mix(c, lit / max(r.a, 0.4), r.a);
  }

  ${layer("A")}
  ${layer("B")}

  uniform sampler2D tFrom, tTo;
  uniform vec3 uLo, uHi, uGround;
  uniform float uMetal, uPulse, uTurnUp, uRing;
  uniform vec4 uPose;

  vec4 relief(vec2 u) {
    vec2 inside = clamp(u, 0.002, 0.998);
    vec4 r = mix(texture2D(tFrom, inside), texture2D(tTo, inside), uMix);
    r.x -= length(u - inside) * 2.0;
    return r;
  }

  vec3 studio(vec3 n) {
    vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
    float bend = 0.10 * sin(r.x * 5.0 + uTime * 0.5) + 0.05 * sin(r.x * 11.0 - uTime * 0.7);
    float sky = smoothstep(-0.25, 0.75, r.y + bend);
    float ground = smoothstep(0.05, -0.7, r.y + bend);
    vec3 c = mix(uGround * 0.16, uLo * 0.55, ground);
    c = mix(c, mix(uHi, vec3(1.0), 0.55), sky * 0.95);
    // Two long lamps, and the dark line of the horizon between floor and sky.
    c += vec3(1.0) * smoothstep(0.17, 0.05, abs(r.x + 0.46 + r.y * 0.25 - uLook.x * 0.25)) * 0.65;
    c += uHi * smoothstep(0.10, 0.02, abs(r.x - 0.62 + r.y * 0.2 - uLook.x * 0.25)) * 0.55;
    c *= 1.0 - 0.75 * smoothstep(0.10, 0.0, abs(r.y + bend + 0.12));
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
    vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 0.9 + r.y * 0.35 + uTime * 0.035));
    return c + film * rim * 0.42;
  }

  vec3 metal(vec3 c, vec2 p, out float body) {
    body = 0.0;
    vec2 q = (p - uPose.xy) / uPose.z;
    float s = sin(uPose.w), k = cos(uPose.w);
    q = mat2(k, -s, s, k) * q;
    if (abs(q.x) > 1.25 || abs(q.y) > 1.25) return c;
    float melt = 4.0 * uMix * (1.0 - uMix);
    vec2 u = q * 0.5 + 0.5;
    // Melting: the body flows sideways in lanes, and drips.
    float lane = noise(vec2(q.y * 5.0 + uTime * 0.2, uTime * 0.6)) - 0.5;
    float fine = noise(q * 3.4 + vec2(uTime * 0.7, -uTime * 0.5)) - 0.5;
    u.x += lane * melt * 0.24;
    u.y += fine * melt * 0.16;
    // At rest it is never quite still.
    u += 0.0016 * vec2(sin(q.y * 11.0 + uTime * 1.6), cos(q.x * 9.0 + uTime * 1.3)) * (1.0 + uPulse * 5.0);
    vec4 here = relief(u);
    u -= uLook * (here.y - 0.4) * 0.03;
    here = relief(u);
    float edge = here.x + melt * (0.05 + fine * 0.12) + uPulse * 0.006;
    float soft = fwidth(edge) + 0.0015;
    // Its shadow falls on the paint behind it.
    float shade = relief(u + vec2(-0.02, 0.045)).x + melt * 0.05;
    c *= 1.0 - 0.34 * smoothstep(-0.10, 0.05, shade) * uMetal;
    body = smoothstep(-soft, soft, edge) * uMetal;
    if (body < 0.004) return c;
    float e = 1.6 / 512.0;
    float grain = mix(0.42, 0.02, melt);
    #define HIGH(o) dot(relief(u + o).yz, vec2(1.0, grain))
    vec2 slope = vec2(HIGH(vec2(e, 0.0)) - HIGH(vec2(-e, 0.0)), HIGH(vec2(0.0, e)) - HIGH(vec2(0.0, -e)));
    slope += 0.02 * vec2(cos(q.y * 13.0 + uTime), sin(q.x * 12.0 - uTime * 0.8)) * (0.4 + melt * 2.0 + uPulse * 2.0);
    vec3 n = normalize(vec3(-slope * mix(9.0, 14.0, melt), 1.0));
    vec3 lit = studio(n);
    // The light of the real object stays in the metal, so it can be read at once.
    float own = here.z;
    vec3 kept = mix(uLo * 0.28, mix(uHi, vec3(1.0), 0.45), smoothstep(0.04, 0.86, own));
    lit = mix(lit * (0.42 + own * 0.95), kept, mix(0.46, 0.0, melt));
    lit += smoothstep(0.86, 1.0, own) * 0.18 * (1.0 - melt);
    return mix(c, lit, body);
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
    vec3 shot = all(greaterThan(s, vec2(0.0))) && all(lessThan(s, vec2(1.0))) ? texture2D(tScreen, s).rgb : uGround * 0.4;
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
      base.rgb = mix(base.rgb, film * 0.55 + 0.42, lip * 0.75);
      base.rgb *= 1.0 - 0.45 * exp(-max(d, 0.0) * 26.0) * step(0.0, d) * bell * (1.0 - lip);
      // Wet paint catches the light where it is thickest.
      base.rgb += (lane - 0.5) * pull * 0.5;
      base.a *= 1.0 - bell;
    }
    vec3 c = base.rgb;
    float body = 0.0;
    if (uMetal > 0.0) c = metal(c, p, body);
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
