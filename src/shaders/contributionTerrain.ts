export const terrainLayerStep = 0.92;

export const terrainVertex = /* glsl */ `
  attribute vec4 aTile;
  attribute vec4 aGlyph;
  uniform float uProgress;
  uniform float uHovered;
  uniform float uHoverLift;
  uniform float uPulseAge;
  varying vec2 vUv;
  varying vec4 vInk;
  varying float vVisible;

  void main() {
    vUv = uv;
    float column = (aTile.x + 26.0) / 52.0;
    float wave = smoothstep(0.0, 1.0, (uProgress - 0.30 - column * 0.23) / 0.17);
    float hit = 1.0 - step(0.5, abs(aTile.w - uHovered));
    vec3 local = vec3(aTile.xy, aTile.z * ${terrainLayerStep} * wave + hit * uHoverLift);
    vec3 quad = position;
    if (aGlyph.w > 0.5) {
      local.y -= 0.455;
      local.z -= 0.5 * ${terrainLayerStep} * wave;
      quad = vec3(position.x, 0.0, position.y * wave);
    }
    vVisible = aTile.z < 0.5 || wave > 0.015 ? 1.0 : 0.0;
    float shine = aGlyph.y * (0.62 + wave * 0.38) + hit * 0.27;
    if (aGlyph.z >= 0.0) {
      float angle = aGlyph.z * 2.399963;
      float phase = clamp(uPulseAge, 0.0, 1.0);
      local += vec3(cos(angle), sin(angle) * 0.72, 0.9) * phase * (2.0 + mod(aGlyph.z, 4.0));
      shine = (1.0 - phase) * 0.92;
      vVisible = 1.0 - step(0.995, phase);
    }
    vInk = vec4(aGlyph.x, shine, aTile.z, aGlyph.w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local + quad * (aGlyph.z < 0.0 ? 1.0 : 0.68), 1.0);
  }
`;

export const terrainFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform vec3 uPhosphor;
  varying vec2 vUv;
  varying vec4 vInk;
  varying float vVisible;

  void main() {
    if (vVisible < 0.5) discard;
    vec2 atlasCell = vec2(mod(vInk.x, uGrid.x), floor(vInk.x / uGrid.x));
    float glyph = texture2D(uAtlas, (atlasCell + vec2(vUv.x, 1.0 - vUv.y)) / uGrid).a;
    vec2 edge = abs(vUv - 0.5);
    float trace = smoothstep(0.43, 0.5, max(edge.x, edge.y));
    if (vInk.z > 0.5 && vInk.w < 0.5 && glyph < 0.17 && trace < 0.25) discard;
    float energy = vInk.y * (0.15 + vInk.w * 0.15 + glyph * 1.65 + trace * 0.38);
    gl_FragColor = vec4(uPhosphor * energy, 1.0);
  }
`;
