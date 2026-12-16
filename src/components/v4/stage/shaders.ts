// v4 stage shaders. Colours are written in display (sRGB) space directly: the
// canvas is transparent over the ink page, and nothing here is tone-mapped.

/** Ordered morph: each glass pane glides from form A to form B by spatial index. */
export const glassVertex = /* glsl */ `
  attribute vec3 aPosA;
  attribute vec4 aRotA;
  attribute vec3 aScaleA;
  attribute vec3 aPosB;
  attribute vec4 aRotB;
  attribute vec3 aScaleB;
  attribute float aOrder;

  uniform float uMorph;
  uniform float uLift;
  uniform float uTime;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vOrder;

  vec3 rotateQ(vec3 v, vec4 q) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }

  void main() {
    float t = smoothstep(aOrder * 0.42, aOrder * 0.42 + 0.58, uMorph);
    vec4 rotB = dot(aRotA, aRotB) < 0.0 ? -aRotB : aRotB;
    vec4 q = normalize(mix(aRotA, rotB, t));
    vec3 scale = max(mix(aScaleA, aScaleB, t), vec3(0.0));
    vec3 offset = mix(aPosA, aPosB, t);

    // Calm, ordered wave during transition and slow architectural drift at rest.
    float flight = sin(t * 3.14159265);
    offset.y += flight * uLift * (aOrder - 0.5) * 0.45;
    offset.y += sin(uTime * 0.55 + aOrder * 6.2831) * 0.022;

    vec3 local = rotateQ(position * scale, q) + offset;
    vec4 world = modelMatrix * vec4(local, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;

    vNormalW = normalize(mat3(modelMatrix) * rotateQ(normal, q));
    vUv = uv;
    vFace = abs(normal.x) > 0.5 ? scale.zy : abs(normal.y) > 0.5 ? scale.xz : scale.xy;
    vOrder = aOrder;
  }
`;

/** Architectural smoked glass: studio reflections, soft specular roll-off, anti-aliased bevels. */
export const glassFragment = /* glsl */ `
  uniform vec3 uBone;
  uniform vec3 uInk;
  uniform float uOpacity;
  uniform vec2 uFog;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vOrder;

  vec3 studio(vec3 r) {
    float key = smoothstep(0.75, 0.97, dot(r, normalize(vec3(-0.45, 0.82, 0.4))));
    float strip = smoothstep(0.90, 0.995, dot(r, normalize(vec3(0.92, 0.08, 0.38))));
    float rim = smoothstep(0.88, 0.99, dot(r, normalize(vec3(-0.15, 0.12, -1.0))));
    float sky = smoothstep(-0.3, 1.0, r.y);
    float horizon = exp(-abs(r.y - 0.07) * 6.0);
    vec3 c = mix(vec3(0.025), vec3(0.17, 0.17, 0.185), sky);
    c += uBone * (key * 1.35 + strip * 1.15 + rim * 0.5 + horizon * 0.28);
    return c;
  }

  void main() {
    vec3 n = normalize(vNormalW);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vWorld);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - ndv, 4.2);
    vec3 r = reflect(-v, n);

    vec3 env = studio(r);
    float lambert = clamp(dot(n, normalize(vec3(-0.4, 0.8, 0.5))), 0.0, 1.0);
    vec3 body = vec3(0.055, 0.056, 0.062) * (0.86 + 0.18 * vOrder) * (0.65 + 1.05 * lambert);
    vec3 colour = body * (1.0 - fresnel) + env * (0.42 + 0.72 * fresnel);

    // Wide, anti-aliased chamfer highlight (no 1px crawling lines).
    vec2 edge = min(vUv, 1.0 - vUv) * vFace;
    vec2 fw = max(fwidth(vUv * vFace), vec2(0.014));
    float bevel = 1.0 - smoothstep(0.0, 0.038 + fw.x * 1.5, edge.x);
    bevel = max(bevel, 1.0 - smoothstep(0.0, 0.038 + fw.y * 1.5, edge.y));
    colour += uBone * bevel * (0.08 + 0.24 * fresnel + 0.09 * lambert);

    // Gentle highlight roll-off so bright planes look silky rather than clipped.
    colour = colour / (1.0 + colour * 0.22);

    float fog = smoothstep(uFog.x, uFog.y, distance(cameraPosition, vWorld));
    colour = mix(colour, uInk, fog);
    gl_FragColor = vec4(colour, uOpacity);
  }
`;

export const portraitVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Refined portrait shader: clean 1.0 -> 1.04 hover zoom, soft pointer-tracked
 * studio light sweep, bottom clip reveal, and static micro-grain.
 */
export const portraitFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uReveal;
  uniform vec3 uInk;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  vec3 grade(vec3 c) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, 0.65);
    c = (c - 0.5) * 1.06 + 0.5;
    return clamp(c, 0.0, 1.0);
  }

  void main() {
    vec2 uv = vec2(0.5) + (vUv - vec2(0.5)) / (1.0 + 0.04 * uHover);

    float d = distance(vUv, uMouse);
    float glow = exp(-pow(d / 0.34, 2.0));
    float band = exp(-pow(dot(vUv - uMouse, normalize(vec2(0.68, 0.73))) / 0.19, 2.0));
    float sweepLight = (glow * 0.075 + band * glow * 0.035) * uHover;

    vec3 c = texture2D(uMap, clamp(uv, 0.001, 0.999)).rgb;
    c = grade(c);
    c += vec3(0.96, 0.94, 0.90) * sweepLight;

    // Soft circular vignette into the page.
    float dist = distance(vUv, vec2(0.5));
    float mask = 1.0 - smoothstep(0.3, 0.5, dist);

    // Clean clip reveal rising smoothly from the bottom.
    float shown = smoothstep(vUv.y - 0.05, vUv.y + 0.01, uReveal * 1.08 - 0.02);

    // Subtle static film grain (never flickers per frame).
    float grain = (hash(vUv * 900.0) - 0.5) * 0.014;
    c += grain;
    float alpha = mask * shown;
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(mix(uInk, clamp(c, 0.0, 1.0), shown), alpha);
  }
`;
