export const slabVertexShader = /* glsl */ `
uniform sampler2D uPosTex;
uniform sampler2D uVelTex;
uniform sampler2D uPortraitTex;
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

void main() {
  ivec2 cell = ivec2(gl_InstanceID % uSimSize, gl_InstanceID / uSimSize);
  vec4 pin = texelFetch(uPosTex, cell, 0);
  vEnergy = texelFetch(uVelTex, cell, 0).w;
  vValue = texelFetch(uPortraitTex, cell, 0).r;
  vUv = uv;
  vSpark = step(pin.w, 0.03);
  float index = float(gl_InstanceID);
  vec2 grid = (vec2(mod(index, uGridSide), floor(index / uGridSide)) + 0.5) / uGridSide;
  vec2 border = min(grid, 1.0 - grid);
  vMask = mix(
    smoothstep(0.0, 0.19, min(border.x, border.y)),
    1.0,
    smoothstep(0.025, 0.23, vValue)
  );

  vec3 shape = position;
  shape.xy *= uPitch * uWidth;
  shape.z = (shape.z - 0.5) * uPitch *
    (0.75 + vValue * 3.6 + vEnergy * 4.0) * uDepth;

  float twist = (fract(pin.w * 73.4) - 0.5) * 0.42 * vEnergy;
  float c = cos(twist);
  float s = sin(twist);
  mat2 pinTurn = mat2(c, -s, s, c);
  shape.xz = pinTurn * shape.xz;
  vec3 pinNormal = normal;
  pinNormal.xz = pinTurn * pinNormal.xz;
  vec3 facing = mat3(viewMatrix) * turn(pinNormal);
  vFace = normal.z > 0.5 ? 1.0 :
     0.32 + 0.28 * max(0.0, dot(facing, normalize(vec3(-0.6, 0.75, 0.42))));
  gl_Position = projectionMatrix * viewMatrix * vec4(pin.xyz + turn(shape), 1.0);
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
