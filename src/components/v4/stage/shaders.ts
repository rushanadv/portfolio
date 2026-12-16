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
  uniform float uHang;
  uniform vec2 uNudge;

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

    vec3 localPos = position * scale;
    vec3 localNorm = normal;

    // Slow physical pendulum sway in the hang station (long period, cursor-nudged).
    if (uHang > 0.001) {
      float phase = aOrder * 5.2;
      float swingZ = uHang * (sin(uTime * 0.42 + phase) * 0.055 + uNudge.x * (0.09 + 0.04 * sin(phase)));
      float swingX = uHang * (cos(uTime * 0.34 + phase * 1.3) * 0.03 + uNudge.y * 0.06);
      float cz = cos(swingZ), sz = sin(swingZ);
      float cx = cos(swingX), sx = sin(swingX);
      // Pivot gently around the upper third of each suspended pane.
      vec3 pivot = vec3(0.0, scale.y * 0.5, 0.0);
      vec3 rel = rotateQ(localPos, q) - pivot;
      rel.xy = mat2(cz, -sz, sz, cz) * rel.xy;
      rel.yz = mat2(cx, -sx, sx, cx) * rel.yz;
      vec3 local = rel + pivot + offset;
      vec3 nW = rotateQ(localNorm, q);
      nW.xy = mat2(cz, -sz, sz, cz) * nW.xy;
      nW.yz = mat2(cx, -sx, sx, cx) * nW.yz;
      vec4 world = modelMatrix * vec4(local, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
      vNormalW = normalize(mat3(modelMatrix) * nW);
    } else {
      vec3 local = rotateQ(localPos, q) + offset;
      vec4 world = modelMatrix * vec4(local, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
      vNormalW = normalize(mat3(modelMatrix) * rotateQ(localNorm, q));
    }

    vUv = uv;
    vFace = abs(normal.x) > 0.5 ? scale.zy : abs(normal.y) > 0.5 ? scale.xz : scale.xy;
    vOrder = aOrder;
  }
`;

/** Architectural glass: adapts cleanly between dark ink (uTone=0) and light bone (uTone=1). */
export const glassFragment = /* glsl */ `
  uniform vec3 uBone;
  uniform vec3 uInk;
  uniform float uOpacity;
  uniform float uTone;
  uniform vec2 uFog;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vOrder;

  vec3 studioDark(vec3 r) {
    float key = smoothstep(0.75, 0.97, dot(r, normalize(vec3(-0.45, 0.82, 0.4))));
    float strip = smoothstep(0.90, 0.995, dot(r, normalize(vec3(0.92, 0.08, 0.38))));
    float rim = smoothstep(0.88, 0.99, dot(r, normalize(vec3(-0.15, 0.12, -1.0))));
    float sky = smoothstep(-0.3, 1.0, r.y);
    float horizon = exp(-abs(r.y - 0.07) * 6.0);
    vec3 c = mix(vec3(0.025), vec3(0.17, 0.17, 0.185), sky);
    c += uBone * (key * 1.35 + strip * 1.15 + rim * 0.5 + horizon * 0.28);
    return c;
  }

  vec3 studioLight(vec3 r) {
    // High-contrast architectural daylight softboxes + deep obsidian reflection band (crisp, never muddy).
    float key = smoothstep(0.68, 0.94, dot(r, normalize(vec3(-0.42, 0.84, 0.44))));
    float strip = smoothstep(0.84, 0.98, dot(r, normalize(vec3(0.9, 0.14, 0.42))));
    float darkBand = exp(-abs(r.y + 0.08) * 6.5);
    vec3 sky = mix(vec3(0.76, 0.74, 0.71), vec3(0.98, 0.97, 0.95), smoothstep(-0.25, 0.85, r.y));
    sky = mix(sky, vec3(0.11, 0.11, 0.13), darkBand * 0.72);
    sky += vec3(1.0, 0.99, 0.97) * (key * 0.55 + strip * 0.45);
    return sky;
  }

  void main() {
    vec3 n = normalize(vNormalW);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vWorld);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - ndv, 4.2);
    vec3 r = reflect(-v, n);

    float lambert = clamp(dot(n, normalize(vec3(-0.4, 0.8, 0.5))), 0.0, 1.0);

    // Dark theme smoked glass
    vec3 darkEnv = studioDark(r);
    vec3 darkBody = vec3(0.055, 0.056, 0.062) * (0.86 + 0.18 * vOrder) * (0.65 + 1.05 * lambert);
    vec3 darkCol = darkBody * (1.0 - fresnel) + darkEnv * (0.42 + 0.72 * fresnel);

    // Light theme optical crystal/obsidian glass (luminous warm ivory planes + crisp ink edge reflections)
    vec3 lightEnv = studioLight(r);
    vec3 lightBody = mix(vec3(0.82, 0.80, 0.76), vec3(0.98, 0.97, 0.95), lambert) * (0.94 + 0.06 * vOrder);
    vec3 lightCol = mix(lightBody, lightEnv, 0.42 + 0.55 * fresnel);

    vec3 colour = mix(darkCol, lightCol, uTone);

    // Wide, anti-aliased chamfer highlight (bone on dark, crisp ink-graphite on bone).
    vec2 edge = min(vUv, 1.0 - vUv) * vFace;
    vec2 fw = max(fwidth(vUv * vFace), vec2(0.014));
    float bevel = 1.0 - smoothstep(0.0, 0.038 + fw.x * 1.5, edge.x);
    bevel = max(bevel, 1.0 - smoothstep(0.0, 0.038 + fw.y * 1.5, edge.y));
    vec3 darkBevel = uBone * bevel * (0.08 + 0.24 * fresnel + 0.09 * lambert);
    vec3 lightBevel = (uInk * 1.15 - lightCol) * bevel * (0.44 + 0.36 * fresnel);
    colour += mix(darkBevel, lightBevel, uTone);

    // Gentle highlight roll-off on dark; keep light crisp against bone.
    colour = mix(colour / (1.0 + colour * 0.22), clamp(colour, 0.0, 1.0), uTone);

    float fog = smoothstep(uFog.x, uFog.y, distance(cameraPosition, vWorld));
    vec3 fogTarget = mix(uInk, uBone, uTone);
    colour = mix(colour, fogTarget, fog);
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
