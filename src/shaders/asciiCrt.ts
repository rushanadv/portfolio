export const asciiCrtFragment = /* glsl */ `
  uniform vec2 viewportSize;
  uniform float elapsed;
  uniform float scrollSpeed;
  uniform float bloomStrength;
  uniform float curvature;
  uniform float scanlines;
  uniform float rgbSplit;
  uniform float tearAmount;
  uniform float crashHeat, crashPhase;
  uniform float rewindAmount;
  uniform vec2 screenScale;
  uniform float blackLevel;

  void mainUv(inout vec2 uv) {
    vec2 centered = uv - 0.5;
    float band = floor(uv.y * 33.0);
    float noise = fract(sin(band * 17.4 + floor(elapsed * 29.0) * 31.9) * 43758.54);
    float tear = (noise - 0.5) * step(0.20, noise) * tearAmount * 0.35;
    tear += sin(uv.y * 140.0 + elapsed * 90.0) * rewindAmount * 0.008;
    uv = (centered + vec2(tear, 0.0)) / max(screenScale, vec2(0.002)) + 0.5;
    uv += centered * dot(centered, centered) * curvature;
    if (crashHeat > .001) {
      float row = floor(uv.y*41.);
      float tick = floor(crashPhase*31.);
      float slice = fract(sin(row*61.7+tick*13.8)*43758.54);
      uv.x += (slice-.5)*step(.51,slice)*crashHeat*.24;
      uv += vec2(sin(tick*13.7),cos(tick*17.6))*crashHeat*8./viewportSize;
    }
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 px = 1.0 / viewportSize;
    float fringe = rgbSplit * (0.44 + 3.8 * clamp(abs(scrollSpeed) / 1900.0, 0.0, 1.0));
    fringe += crashHeat * 31. + tearAmount * 5.0 + rewindAmount * 12.0;
    vec3 color = inputColor.rgb;
    if (fringe > 0.01) {
      float red = texture2D(inputBuffer, uv + vec2(px.x * fringe, 0.0)).r;
      float blue = texture2D(inputBuffer, uv - vec2(px.x * fringe, 0.0)).b;
      color = mix(color, vec3(red, color.g, blue), 0.69);
    }

    // The halo samples the ASCII output so it follows the actual glyph strokes.
    if (bloomStrength > 0.001) {
      vec3 neighborhood = texture2D(inputBuffer, uv + px * vec2(2.5, 2.0)).rgb
        + texture2D(inputBuffer, uv + px * vec2(-2.5, 2.0)).rgb
        + texture2D(inputBuffer, uv + px * vec2(2.5, -2.0)).rgb
        + texture2D(inputBuffer, uv + px * vec2(-2.5, -2.0)).rgb;
      color += max(neighborhood * 0.25 - 0.052, vec3(0.0)) * bloomStrength;
    }

    color = mix(color,vec3(color.r+color.b*.35,color.r*.035,color.r*.075),step(.001,crashHeat));
    float line = 0.5 + 0.5 * cos(uv.y * viewportSize.y * 2.09);
    float barY = fract(elapsed * 0.094) * 1.24 - 0.12;
    float bar = (uv.y - barY) * 18.0;
    float roll = 1.0 + exp(-bar * bar) * 0.06;
    vec2 edge = abs(uv - 0.5) * 2.0;
    float vignette = 1.0 - smoothstep(0.38, 1.47, length(edge)) * 0.55;
    float bezel = 1.0 - smoothstep(0.984, 1.006, max(edge.x, edge.y));
    float beam = (1.0 - smoothstep(0.007, 0.07, screenScale.y)) * step(0.0021, screenScale.y);
    float streak = smoothstep(0.93, 1.0, cos(uv.y * 86.0 + elapsed * 70.0));
    color += vec3(0.42, 0.64, 0.93) * streak * rewindAmount * 0.19;
    color += vec3(0.78, 0.42, 0.62) * beam * 0.64;
    outputColor = vec4(color * (1.0 - scanlines * line) * roll * vignette * bezel * (1.0 - blackLevel), 1.0);
  }
`;
