// Luminance shapes sampled by the same ASCII pass that renders the bust.
export const sectionVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.97, 1.0);
  }
`;

export const sectionFragment = /* glsl */ `
  uniform float uSection;
  uniform float uTime;
  uniform float uVelocity;
  uniform float uMobile;
  uniform float uDim;
  varying vec2 vUv;

  float formation(float section, vec2 p) {
    float r = length(p);
    if (section < 1.5) {
      return exp(-abs(r - 0.58 - 0.085 * sin(atan(p.y,p.x) * 5.0)) * 28.0) * 0.73
        + exp(-abs(p.y + sin(p.x * 8.0) * 0.14) * 24.0) * 0.39;
    }
    if (section < 2.5) {
      vec2 block = abs(fract((p + 1.0) * 1.35) - 0.5);
      return exp(-abs(max(block.x, block.y) - 0.34) * 41.0) * 0.84 * (1.0 - smoothstep(0.73, 1.05, r));
    }
    if (section < 3.5) {
      float line = abs(p.y - sin(p.x * 4.0) * 0.17);
      return exp(-abs(fract(line * 6.0) - 0.5) * 16.0) * exp(-r * 2.0) * 2.0;
    }
    if (section < 4.5) {
      float nodes = exp(-length(vec2(p.x * 2.0, (fract((p.y + 1.0) * 2.4) - 0.5) * 0.7)) * 12.0);
      return (exp(-abs(p.x) * 38.0) * 0.46 + nodes) * (1.0 - smoothstep(0.65, 0.95, abs(p.y)));
    }
    return exp(-abs(p.y - sin(p.x * 12.0) * exp(-abs(p.x * 3.0)) * 0.38) * 30.0)
      * (1.0 - smoothstep(0.68, 1.0, abs(p.x)));
  }

  void main() {
    vec2 p = (vUv - mix(vec2(0.71, 0.51), vec2(0.50, 0.47), uMobile))
      / mix(vec2(0.24, 0.42), vec2(0.44, 0.26), uMobile);
    p.x += sin(p.y * 8.0 + uTime * 0.62) * 0.018;
    p *= 1.0 + uVelocity * .25;
    float section = max(1.0, uSection);
    float base = floor(section);
    float blend = smoothstep(0.12, 0.88, fract(section));
    float value = mix(formation(base, p), formation(base + 1.0, p), blend);
    value *= smoothstep(0.62, 1.04, uSection) * (1.0 - smoothstep(0.8, 1.18, length(p)));
    gl_FragColor = vec4(vec3(value * 0.42 * (1.0 - uDim)), 1.0);
  }
`;
