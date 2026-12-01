export const asciiVertex = /* glsl */ `
  attribute vec2 aCell;
  attribute float aLight;
  attribute float aSeed;
  uniform vec2 uScale;
  uniform vec2 uOffset;
  uniform vec2 uCellSize;
  uniform float uTime;
  uniform float uSection;
  uniform float uVelocity;
  uniform float uBoot;
  uniform float uHandoff;
  varying vec2 vUv;
  varying float vLight;
  varying float vSeed;

  float shape(float section, vec2 p) {
    float radius = length(p);
    if (section < 0.5) return aLight;
    if (section < 1.5) {
      return exp(-abs(radius - 0.53 - 0.09 * sin(atan(p.y,p.x) * 5.0)) * 28.0) * 0.68
        + exp(-abs(p.y + sin(p.x * 8.0) * 0.14) * 28.0) * 0.26;
    }
    if (section < 2.5) {
      vec2 block = abs(fract((p + 1.0) * 1.35) - 0.5);
      return exp(-abs(max(block.x, block.y) - 0.35) * 40.0) * 0.69 * (1.0 - smoothstep(0.73, 1.0, radius));
    }
    if (section < 3.5) {
      float line = abs(p.y - sin(p.x * 4.0) * 0.17);
      return exp(-abs(fract(line * 6.0) - 0.5) * 14.0) * exp(-radius * 2.0) * 2.0;
    }
    if (section < 4.5) {
      float nodes = exp(-length(vec2(p.x * 2.0, (fract((p.y + 1.0) * 2.4) - 0.5) * 0.7)) * 12.0);
      return (exp(-abs(p.x) * 38.0) * 0.42 + nodes) * (1.0 - smoothstep(0.65, 0.95, abs(p.y)));
    }
    return exp(-abs(p.y - sin(p.x * 12.0) * exp(-abs(p.x * 3.0)) * 0.38) * 30.0)
      * (1.0 - smoothstep(0.7, 1.0, abs(p.x)));
  }

  void main() {
    vUv = uv;
    vSeed = aSeed;
    float base = floor(uSection);
    float blend = smoothstep(0.12, 0.88, fract(uSection));
    float signal = mix(shape(base, aCell), shape(base + 1.0, aCell), blend);
    float transition = sin(blend * 3.14159);
    vec2 point = aCell;
    float slice = step(0.93, fract(sin(floor(point.y * 33.0) + floor(uTime * 12.0)) * 43758.5453));
    point.x += slice * (0.022 + uVelocity * 0.12) * sin(uTime * 8.0);
    point += vec2(sin(aSeed * 29.0), cos(aSeed * 17.0)) * transition * 0.043;
    point.x += sin(uTime * 0.7 + point.y * 4.5) * signal * 0.012;
    float rain = 0.33 + 0.48 * smoothstep(0.53, 0.98, fract(aSeed + uTime * 0.91 + point.y * 0.45));
    signal = mix(signal, rain, uHandoff);
    point.y -= uHandoff * 0.05 * sin(aSeed * 13.0 + uTime * 8.0);
    vLight = (0.035 + signal * 0.90 + transition * aSeed * 0.12) * mix(0.28, 1.0, uBoot);
    vec2 scale = mix(uScale, vec2(1.04, 1.03), uHandoff);
    vec2 xy = point * scale + uOffset * (1.0 - uHandoff) + position.xy * uCellSize * mix(1.0, 1.28, uHandoff);
    gl_Position = vec4(xy, 0.0, 1.0);
  }
`;

export const asciiFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uGlyphCount;
  uniform vec3 uPhosphor;
  uniform vec3 uGlow;
  uniform float uTime;
  varying vec2 vUv;
  varying float vLight;
  varying float vSeed;

  void main() {
    float activity = step(0.982, fract(vSeed * 19.0 + uTime * 0.19));
    float index = floor(clamp(vLight * 0.7 + vSeed * 0.32 + activity * 0.29, 0.0, 0.999) * uGlyphCount);
    float glyph = texture2D(uAtlas, vec2((index + vUv.x) / uGlyphCount, vUv.y)).a;
    float scan = 0.89 + 0.11 * sin(gl_FragCoord.y * 0.63 + uTime * 1.3);
    vec3 color = mix(uGlow, uPhosphor, smoothstep(0.1, 0.83, vLight));
    gl_FragColor = vec4(color, glyph * min(1.0, vLight * 1.42) * scan);
    #include <colorspace_fragment>
  }
`;
