export const signalObjectVertex = /* glsl */ `
  attribute vec3 aShape0, aShape1, aShape2, aShape3;
  attribute float aSeed;
  uniform float uMorph, uTime, uPointSize;
  varying float vEnergy;

  vec3 shape(float index) {
    if (index < 0.5) return aShape0;
    if (index < 1.5) return aShape1;
    if (index < 2.5) return aShape2;
    return aShape3;
  }

  void main() {
    float base = floor(uMorph);
    float blend = fract(uMorph);
    float travel = smoothstep(0.24 * aSeed, 0.76 + 0.24 * aSeed, blend);
    vec3 p = mix(shape(base), shape(ceil(uMorph)), travel);
    float drift = sin(3.14159 * travel) * 0.16;
    p += vec3(
      sin(7.0 * p.y + aSeed * 4.0 + uTime),
      cos(6.0 * p.z + aSeed * 8.0 + uTime),
      sin(6.0 * p.x - aSeed * 5.0 + uTime)
    ) * drift;
    vec3 facing = mat3(modelViewMatrix) * p;
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * eye;
    gl_PointSize = clamp(uPointSize * 6.65 / -eye.z, 1.0, 10.0);
    vEnergy = (0.17 + 0.11 * aSeed) * (0.72 + 0.44 * smoothstep(-0.55, 0.55, facing.z));
  }
`;

export const signalObjectFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vEnergy;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    float ink = 1.0 - smoothstep(0.07, 0.5, r);
    gl_FragColor = vec4(vec3(vEnergy), ink * uOpacity);
  }
`;
