// The Relay: one instanced draw of glyph-surfaced slabs. Each instance carries
// two complete forms (A and B); uMorph flies every slab from A to B with a
// per-slab stagger and an arc lift, so any station can become any other.
export const relayVertex = /* glsl */ `
  attribute vec3 aPosA;
  attribute vec4 aRotA;
  attribute vec3 aScaleA;
  attribute vec3 aPosB;
  attribute vec4 aRotB;
  attribute vec3 aScaleB;
  attribute float aSeed;
  attribute float aGlyph;

  uniform float uMorph;
  uniform float uLift;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vSeed;
  varying float vGlyph;
  varying float vFlight;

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

    vec3 local = rotateQ(position * scale, q) + offset;
    vec4 view = modelViewMatrix * vec4(local, 1.0);
    gl_Position = projectionMatrix * view;

    vec3 n = rotateQ(normal, q);
    vNormal = normalize(normalMatrix * n);
    vView = view.xyz;
    vUv = uv;
    vFace = abs(normal.x) > 0.5 ? scale.zy : abs(normal.y) > 0.5 ? scale.xz : scale.xy;
    vSeed = aSeed;
    vGlyph = aGlyph;
    vFlight = flight;
  }
`;

export const relayFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uAtlasCount;
  uniform vec3 uInk;
  uniform vec3 uBase;
  uniform float uTime;
  uniform float uSplit;
  uniform float uOpacity;
  uniform float uDensity;
  uniform vec3 uLight;
  uniform vec2 uFog;

  varying vec2 vUv;
  varying vec2 vFace;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vSeed;
  varying float vGlyph;
  varying float vFlight;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Coverage of the glyph in a given cell at local cell coords f.
  float glyph(vec2 cell, vec2 f) {
    if (f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0) return 0.0;
    float h = hash(cell + vGlyph * 17.13);
    // ~4% of cells re-roll their character every ~0.6s, so the surface breathes.
    float tick = floor(uTime * 1.6 + h * 9.0);
    float live = step(0.96, hash(cell * 1.7 + tick));
    float pick = fract(h * 13.7 + live * hash(cell + tick * 0.37));
    float index = floor(pick * uAtlasCount);
    vec2 uv = vec2((index + f.x) / uAtlasCount, f.y);
    return texture2D(uAtlas, uv).a;
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 viewDir = normalize(-vView);
    float lit = clamp(dot(n, normalize(uLight)), 0.0, 1.0);
    float facing = clamp(dot(n, viewDir), 0.0, 1.0);
    float shade = mix(0.38, 1.0, lit) * mix(0.6, 1.0, facing);

    // Constant glyph density whatever the slab size; at least one row per face.
    vec2 cells = max(vFace * uDensity, vec2(1.0));
    cells = floor(cells + 0.5);
    vec2 grid = vUv * cells;
    vec2 cell = floor(grid);
    vec2 f = fract(grid);
    // Keep glyphs slightly inset so neighbouring cells read as separate characters.
    vec2 g = (f - 0.5) * vec2(1.12, 1.0) + 0.5;
    float ink = glyph(cell, g);
    float red = glyph(cell, g + vec2(uSplit, 0.0));
    float cyan = glyph(cell, g - vec2(uSplit, 0.0));

    vec3 colour = uBase * mix(0.6, 1.0, lit);
    colour += uInk * ink * shade * 1.25;
    colour += vec3(1.0, 0.157, 0.306) * max(red - ink, 0.0) * 0.85 * shade;
    colour += vec3(0.424, 0.965, 1.0) * max(cyan - ink, 0.0) * 0.85 * shade;

    // A thin bright rim on every face edge, so each slab reads as a solid object.
    vec2 edgeDist = min(vUv, 1.0 - vUv) * vFace;
    vec2 px = fwidth(vUv * vFace);
    float rim = 1.0 - smoothstep(px.x * 0.35, px.x * 1.1, edgeDist.x);
    rim = max(rim, 1.0 - smoothstep(px.y * 0.35, px.y * 1.1, edgeDist.y));
    colour += uInk * rim * mix(0.18, 0.5, lit);

    // Slabs in flight burn slightly brighter.
    colour *= 1.0 + vFlight * 0.35;

    float fog = smoothstep(uFog.x, uFog.y, -vView.z);
    colour = mix(colour, vec3(0.0), fog);
    gl_FragColor = vec4(colour, uOpacity * (1.0 - fog * 0.6));
  }
`;
