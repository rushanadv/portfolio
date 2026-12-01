export const crtFragment = /* glsl */ `
  void mainUv(inout vec2 uv) {
    vec2 p = uv - 0.5;
    uv += p * dot(p, p) * 0.055;
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 fringe = vec2(0.0007, 0.0);
    vec3 color = vec3(texture2D(inputBuffer, uv + fringe).r, inputColor.g, texture2D(inputBuffer, uv - fringe).b);
    float vignette = 1.0 - dot(uv - 0.5, uv - 0.5) * 0.42;
    outputColor = vec4(mix(inputColor.rgb, color, 0.26) * vignette, inputColor.a);
  }
`;
