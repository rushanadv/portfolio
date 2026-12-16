// v4 stage shaders. Colours are written in display (sRGB) space directly: the
// canvas is transparent over the ink page, and nothing here is tone-mapped.

/** Shared morph: each slab flies from form A to form B with a stagger and an arc. */
export const glassVertex = /* glsl */ `
  attribute vec3 aPosA;
  attribute vec4 aRotA;
  attribute vec3 aScaleA;
  attribute vec3 aPosB;
  attribute vec4 aRotB;
  attribute vec3 aScaleB;
  attribute float aSeed;

  uniform float uMorph;
  uniform float uLift;
  uniform float uTime;
  uniform vec3 uPointer;
  uniform float uPush;
  uniform float uPushRadius;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vSeed;
  varying float vFlight;
  varying float vPushed;

  vec3 rotateQ(vec3 v, vec4 q) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }

  void main() {
    float t = smoothstep(aSeed * 0.45, aSeed * 0.45 + 0.55, uMorph);
    vec4 rotB = dot(aRotA, aRotB) < 0.0 ? -aRotB : aRotB;
    vec4 q = normalize(mix(aRotA, rotB, t));
    vec3 scale = max(mix(aScaleA, aScaleB, t), vec3(0.0));
    vec3 offset = mix(aPosA, aPosB, t);
    float flight = sin(t * 3.14159265);
    offset.y += flight * uLift * (aSeed - 0.5);
    offset.z += flight * uLift * 0.35 * (fract(aSeed * 7.31) - 0.5);
    // A slow breath so the form is never perfectly still.
    offset.y += sin(uTime * 0.9 + aSeed * 6.2831) * 0.035;

    vec3 local = rotateQ(position * scale, q) + offset;
    vec4 world = modelMatrix * vec4(local, 1.0);

    // The cursor pushes slabs out of the way, and toward the camera a little.
    vec4 centre = modelMatrix * vec4(offset, 1.0);
    vec2 away = centre.xy - uPointer.xy;
    float d = length(away);
    float push = uPush * (1.0 - smoothstep(0.0, uPushRadius, d));
    push *= push;
    world.xy += normalize(away + 1e-4) * push * uPushRadius * 0.55;
    world.z += push * uPushRadius * 0.6 * (0.5 + aSeed);

    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    vNormalW = normalize(mat3(modelMatrix) * rotateQ(normal, q));
    vUv = uv;
    vFace = abs(normal.x) > 0.5 ? scale.zy : abs(normal.y) > 0.5 ? scale.xz : scale.xy;
    vSeed = aSeed;
    vFlight = flight;
    vPushed = push;
  }
`;

/** Smoked glass: a dark body, studio reflections, bright bevels, a hint of dispersion. */
export const glassFragment = /* glsl */ `
  uniform vec3 uBone;
  uniform vec3 uAccent;
  uniform vec3 uInk;
  uniform float uOpacity;
  uniform vec2 uFog;
  uniform float uTime;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vSeed;
  varying float vFlight;
  varying float vPushed;

  // A procedural photo studio: soft gradient sky, a big key softbox above-left,
  // a tall strip on the right, a thin back rim, and a warm bounce from the floor.
  vec3 studio(vec3 r) {
    float key = smoothstep(0.78, 0.97, dot(r, normalize(vec3(-0.45, 0.82, 0.38))));
    float strip = smoothstep(0.93, 0.995, dot(r, normalize(vec3(0.92, 0.08, 0.38))));
    float rim = smoothstep(0.9, 0.99, dot(r, normalize(vec3(-0.15, 0.1, -1.0))));
    float sky = smoothstep(-0.25, 1.0, r.y);
    // A bright horizon band streaks across every upright face.
    float horizon = exp(-abs(r.y - 0.08) * 7.0);
    vec3 c = mix(vec3(0.02), vec3(0.2, 0.2, 0.21), sky);
    c += uBone * (key * 2.0 + strip * 1.6 + rim * 0.6 + horizon * 0.34);
    c += uAccent * smoothstep(0.2, 0.95, -r.y) * 0.07;
    return c;
  }

  void main() {
    vec3 n = normalize(vNormalW);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vWorld);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - ndv, 5.0);
    vec3 r = reflect(-v, n);

    // Dispersion: each channel sees the studio through a slightly bent normal.
    vec3 env = vec3(
      studio(normalize(r + vec3(0.03, 0.0, 0.0))).r,
      studio(r).g,
      studio(normalize(r - vec3(0.03, 0.0, 0.0))).b
    );
    float lambert = clamp(dot(n, normalize(vec3(-0.4, 0.8, 0.5))), 0.0, 1.0);
    vec3 body = vec3(0.05, 0.051, 0.057) * (0.8 + 0.4 * vSeed) * (0.6 + 1.2 * lambert);
    vec3 colour = body * (1.0 - fresnel) + env * (0.45 + 0.8 * fresnel);

    // Polished bevels: a hairline on every face edge, brighter at grazing angles.
    vec2 edge = min(vUv, 1.0 - vUv) * vFace;
    vec2 px = fwidth(vUv * vFace);
    float bevel = 1.0 - smoothstep(px.x * 0.4, px.x * 1.4, edge.x);
    bevel = max(bevel, 1.0 - smoothstep(px.y * 0.4, px.y * 1.4, edge.y));
    colour += uBone * bevel * (0.1 + 0.35 * fresnel + 0.12 * lambert);

    // Slabs the cursor touches, or in flight, catch a little warm light.
    colour += uAccent * (vPushed * 0.09 + vFlight * 0.04);

    float fog = smoothstep(uFog.x, uFog.y, distance(cameraPosition, vWorld));
    colour = mix(colour, uInk, fog);
    gl_FragColor = vec4(colour, uOpacity);
  }
`;

export const portraitVertex = /* glsl */ `
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uTime;
  varying vec2 vUv;
  varying float vLift;

  void main() {
    vUv = uv;
    vec3 p = position;
    float d = distance(uv, uMouse);
    float bulge = uHover * (1.0 - smoothstep(0.0, 0.42, d));
    p.z += bulge * 0.12;
    vLift = bulge;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

/** The photo as liquid: it swims away from the cursor and splits colour with speed. */
export const portraitFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uVelocity;
  uniform float uReveal;
  uniform float uTime;
  uniform float uScroll;
  uniform vec3 uInk;
  varying vec2 vUv;
  varying float vLift;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  vec3 grade(vec3 c) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.62);
    c = (c - 0.5) * 1.08 + 0.5;
    return clamp(c, 0.0, 1.0);
  }

  void main() {
    vec2 uv = vUv;
    vec2 toMouse = uv - uMouse;
    float d = length(toMouse);
    float field = uHover * (1.0 - smoothstep(0.0, 0.38, d));
    float swirl = noise(uv * 6.0 + uTime * 0.35) - 0.5;
    uv += normalize(toMouse + 1e-4) * field * 0.026;
    uv += vec2(swirl, -swirl) * field * 0.014;
    uv.y += uScroll * 0.05 * noise(vec2(uv.x * 8.0, uTime));

    float split = 0.002 + uVelocity * 0.012 + field * 0.006;
    vec3 c = vec3(
      texture2D(uMap, uv + vec2(split, 0.0)).r,
      texture2D(uMap, uv).g,
      texture2D(uMap, uv - vec2(split, 0.0)).b
    );
    c = grade(c);
    c += vLift * 0.05;

    // Soft circular vignette into the page.
    float r = distance(vUv, vec2(0.5));
    float mask = 1.0 - smoothstep(0.3, 0.5, r);

    // Reveal: rises from the bottom through a noisy edge.
    float edge = vUv.y + (noise(vUv * 7.0) - 0.5) * 0.25;
    float shown = smoothstep(edge - 0.08, edge, uReveal * 1.3 - 0.1);

    float grain = (hash(vUv * 900.0 + fract(uTime) * 50.0) - 0.5) * 0.035;
    c += grain;
    gl_FragColor = vec4(mix(uInk, c, shown), mask * shown);
  }
`;
