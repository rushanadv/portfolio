export const tunnelVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float progress;
  uniform float elapsed;
  varying vec2 glyphUv;
  varying float code;
  varying float energy;
  void main() {
    glyphUv = uv;
    float emitter = step(0.5, seed.z);
    code = fract(seed.x * 41.3 + floor(elapsed * (0.7 + seed.y * 1.3)) * 0.235);
    vec4 world = instanceMatrix * vec4(position, 1.0);
    float wave = sin(world.z * 0.37 + progress * 11.0);
    world.xy *= 1.0 + wave * 0.06 * (1.0 - emitter);
    world.z += emitter * progress * (11.0 + 16.0 * seed.x);
    world.xy += emitter * (seed.xy - 0.5) * progress * 3.75;
    float corridor = smoothstep(0.09, 0.34, progress) * (1.0 - smoothstep(0.77, 0.95, progress));
    float burst = smoothstep(0.015, 0.08, progress) * (1.0 - smoothstep(0.24, 0.57, progress));
    energy = mix(corridor, burst, emitter) * (0.44 + seed.x * 0.80);
    gl_Position = projectionMatrix * modelViewMatrix * world;
  }
`;

export const tunnelFragment = /* glsl */ `
  uniform sampler2D atlas;
  uniform vec2 atlasGrid;
  uniform vec2 atlasInset;
  uniform float totalGlyphs;
  uniform float firstGlyph;
  varying vec2 glyphUv;
  varying float code;
  varying float energy;
  void main() {
    float index = firstGlyph + floor(code * totalGlyphs);
    vec2 tile = vec2(mod(index, atlasGrid.x), floor(index / atlasGrid.x));
    vec2 cell = mix(atlasInset, 1.0 - atlasInset, vec2(glyphUv.x, 1.0 - glyphUv.y));
    float ink = texture2D(atlas, (tile + cell) / atlasGrid).a;
    gl_FragColor = vec4(vec3(energy * 1.52), ink * min(1.0, energy));
  }
`;
