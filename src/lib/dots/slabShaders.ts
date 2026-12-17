export const slabRingTarget = /* glsl */ `
vec3 slabRing(float seed, float progress, float height) {
  float angle = seed * 6.2831853 + progress * 3.6;
  float band = fract(seed * 151.7);
  float radius = height * (0.173 + 0.062 * band);
  return vec3(cos(angle) * radius, sin(angle) * radius * 0.86, (band - 0.5) * 3.0);
}
`;

export const slabVertexShader = /* glsl */ `
uniform sampler2D uPosTex;
uniform sampler2D uVelTex;
uniform sampler2D uColorA;
uniform sampler2D uColorB;
uniform vec2 uEligible;
uniform vec2 uPortrait;
uniform float uMorph;
uniform float uRing;
uniform float uViewHeight;
uniform float uTravel;
uniform int uSimSize;
uniform float uGridSide;
uniform float uPitch;
uniform float uDepth;
uniform float uWidth;
uniform vec2 uTilt;

varying vec2 vUv;
varying float vValue;
varying float vFace;
varying float vSpark;
varying float vEnergy;
varying float vMask;

vec3 turn(vec3 value) {
  float c = cos(uTilt.y);
  float s = sin(uTilt.y);
  value.xz = mat2(c, -s, s, c) * value.xz;
  c = cos(uTilt.x);
  s = sin(uTilt.x);
  value.yz = mat2(c, -s, s, c) * value.yz;
  return value;
}

${slabRingTarget}

void main() {
  ivec2 cell = ivec2(gl_InstanceID % uSimSize, gl_InstanceID / uSimSize);
  vec4 pin = texelFetch(uPosTex, cell, 0);
  vEnergy = texelFetch(uVelTex, cell, 0).w;
  vec4 inkA = texelFetch(uColorA, cell, 0);
  vec4 inkB = texelFetch(uColorB, cell, 0);
  float t = smoothstep(0.0, 1.0, clamp((uMorph - pin.w * 0.36) / 0.64, 0.0, 1.0));
  float portrait = mix(uPortrait.x, uPortrait.y, t);
  float ringPin = step(float(gl_InstanceID), 970.0) * uRing;
  vec2 coverage = step(vec2(0.16), vec2(inkA.a, inkB.a)) * uEligible;
  float formMask = mix(coverage.x, coverage.y, t);
  float visibility = max(formMask * (1.0 - uRing * 0.87), ringPin);
  if (visibility < 0.013) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    return;
  }
  vValue = mix(mix(inkA.r, inkB.r, t), 0.65 + 0.32 * pin.w, ringPin);
  vUv = uv;
  vSpark = step(pin.w, 0.03);
  float index = float(gl_InstanceID);
  vec2 grid = (vec2(mod(index, uGridSide), floor(index / uGridSide)) + 0.5) / uGridSide;
  vec2 border = min(grid, 1.0 - grid);
  vMask = visibility * mix(1.0, mix(
    smoothstep(0.0, 0.19, min(border.x, border.y)),
    1.0,
    smoothstep(0.025, 0.23, vValue)
  ), portrait * (1.0 - ringPin));

  vec3 shape = position;
  float flight = ringPin * step(0.92, fract(pin.w * 31.73));
  shape.xy *= uPitch * uWidth * (1.0 + ringPin * 1.45 + flight * 2.0);
  shape.y *= 1.0 + ringPin * 0.65;
  shape.z = (shape.z - 0.5) * uPitch *
    (0.75 + vValue * 3.6 + vEnergy * 4.0 + ringPin * 3.5) * uDepth;

  float twist = (fract(pin.w * 73.4) - 0.5) * (0.42 * vEnergy + uTravel * 3.0);
  float c = cos(twist);
  float s = sin(twist);
  mat2 pinTurn = mat2(c, -s, s, c);
  shape.xz = pinTurn * shape.xz;
  vec3 pinNormal = normal;
  pinNormal.xz = pinTurn * pinNormal.xz;
  vec3 facing = mat3(modelViewMatrix) * turn(pinNormal);
  vFace = normal.z > 0.5 ? 1.0 :
     0.32 + 0.28 * max(0.0, dot(facing, normalize(vec3(-0.6, 0.75, 0.42))));
  // Sample the same scroll-space ring as the sim. This prevents the approach
  // from briefly going blank when a fast scroll skips over a chapter.
  vec3 ringCenter = slabRing(pin.w, uMorph, uViewHeight);
  vec3 center = mix(pin.xyz, ringCenter, ringPin);
  if (flight > 0.001) {
    center.z += flight * (6.0 + 17.0 * fract(pin.w * 17.91));
    center.xy *= 1.0 + flight * 1.3;
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(center + turn(shape), 1.0);
}
`;

export const slabFragmentShader = /* glsl */ `
uniform float uAlpha;
uniform float uDotSpacing;
uniform float uTone;

varying vec2 vUv;
varying float vValue;
varying float vFace;
varying float vSpark;
varying float vEnergy;
varying float vMask;

float dotMask(vec2 cell, float aa) {
  return 1.0 - smoothstep(0.33 - aa, 0.33 + aa, length(cell));
}

void main() {
  float alpha = uAlpha * vMask;
  if (alpha < 0.012) discard;
  vec2 footprint = max(fwidth(vUv), vec2(0.001));
  vec2 cells = max(vec2(1.0), floor(1.0 / (footprint * uDotSpacing) + 0.5));
  vec2 sampleUv = vUv * cells;
  vec2 dotUv = fract(sampleUv) - 0.5;
  vec2 dotPx = footprint * cells;
  float aa = clamp(max(dotPx.x, dotPx.y) * 0.34, 0.065, 0.31);
  float dotFill = dotMask(dotUv, aa);

  vec2 edge = min(vUv, 1.0 - vUv) / footprint;
  float rim = 1.0 - smoothstep(0.15, 0.95, min(edge.x, edge.y));
  float resolved = smoothstep(1.6, 3.5, min(1.0 / footprint.x, 1.0 / footprint.y));
  vec2 fringe = vec2(dotPx.x * 0.44 * resolved, 0.0);
  float red = max(0.0, dotMask(dotUv + fringe, aa) - dotFill);
  float cyan = max(0.0, dotMask(dotUv - fringe, aa) - dotFill);

  float relief = smoothstep(0.006, 0.72, vValue);
  float luminosity = 0.043 + pow(relief, 0.76) * 0.82;
  float etched = mix(0.69, 1.08, mix(0.55, dotFill, resolved));
  vec3 bone = vec3(0.925, 0.914, 0.886);
  vec3 accent = vec3(1.0, 0.31, 0.122);
  vec3 light = bone * luminosity * vFace * etched;
  light += vEnergy * 0.22 * bone * vFace;
  light += rim * resolved * (0.017 + relief * 0.07) * bone;
  light += (vec3(0.78, 0.08, 0.12) * red + vec3(0.06, 0.60, 0.73) * cyan)
    * (0.045 + 0.20 * rim) * vFace * resolved;
  light = mix(light, mix(bone, accent, 0.76) * vFace * (0.38 + 0.37 * dotFill),
    vSpark * smoothstep(0.19, 0.40, vValue));
  light = mix(light, vec3(0.043, 0.043, 0.047) + (1.0 - light) * 0.08, uTone);
  gl_FragColor = vec4(light, alpha);
}
`;
