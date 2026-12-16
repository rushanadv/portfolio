export const signalObjectVertex = /* glsl */ `
  attribute vec3 aShape0, aShape1, aShape2, aShape3;
  attribute float aSeed;
  uniform float uMorph, uTime, uPointSize;
  uniform vec4 uBounds;
  uniform float uScrollVelocity, uStreakHeight, uLockLight;
  uniform int uTrailCount;
  uniform float uTrailRadius;
  uniform vec4 uTrailSamples[8];
  uniform vec2 uTrailVelocity[8];
  varying float vEnergy, vEdge;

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
    float stirred = 0.0;
    vec2 displacement = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uTrailCount) break;
      vec4 samplePoint = uTrailSamples[i];
      vec2 center = (viewMatrix * vec4(samplePoint.xy, 0.0, 1.0)).xy;
      vec2 radial = eye.xy - center;
      float distanceSq = dot(radial, radial);
      if (distanceSq >= uTrailRadius * uTrailRadius) continue;
      float falloff = 1.0 - smoothstep(0.0, uTrailRadius, sqrt(distanceSq));
      float weight = falloff * pow(clamp(samplePoint.z, 0.0, 1.0), 0.85);
      float angle = 1.1 * weight;
      float s = sin(angle);
      float c = cos(angle);
      vec2 rotated = mat2(c, s, -s, c) * radial;
      vec2 flow = (viewMatrix * vec4(uTrailVelocity[i], 0.0, 0.0)).xy;
      displacement += rotated - radial + flow * (0.044 * weight * uTrailRadius);
      stirred += weight;
    }
    // Keep overlapping samples from pulling points beyond the reserved layout space.
    eye.xy += displacement * min(1.0, uTrailRadius * 0.44 / max(length(displacement), 0.00001));
    gl_Position = projectionMatrix * eye;
    float trail = uScrollVelocity * mix(0.25, 1.0, aSeed);
    gl_Position.y -= trail * uStreakHeight * gl_Position.w;
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 edge = min(ndc - uBounds.xy, uBounds.zw - ndc);
    vEdge = smoothstep(0.0, 0.055, min(edge.x, edge.y));
    gl_PointSize = clamp(uPointSize * 6.65 / -eye.z, 1.0, 10.0);
    vEnergy = (0.32 + 0.17 * aSeed) * mix(0.52, 1.45, smoothstep(-0.65, 0.65, facing.z))
      + min(0.46, stirred * 0.27) + abs(trail) * 0.13 + uLockLight;
  }
`;

export const signalObjectFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vEnergy, vEdge;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    float ink = 1.0 - smoothstep(0.07, 0.5, r);
    gl_FragColor = vec4(vec3(vEnergy), ink * uOpacity * vEdge);
  }
`;
