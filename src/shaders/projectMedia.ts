export const projectVertex = /* glsl */ `
  uniform vec4 frame;
  varying vec2 mediaUv;
  void main() {
    mediaUv = uv;
    gl_Position = vec4((frame.xy + uv * frame.zw) * 2.0 - 1.0, 0.0, 1.0);
  }
`;

export const projectFragment = /* glsl */ `
  uniform sampler2D media;
  uniform float mediaAspect;
  uniform float frameAspect;
  uniform float strength;
  uniform float wipe;
  uniform float elapsed;
  uniform vec2 tilt;
  varying vec2 mediaUv;
  void main() {
    vec2 uv = mediaUv - 0.5;
    uv *= 1.0 + dot(uv, tilt);
    uv += tilt.yx * 0.08;
    if (mediaAspect > frameAspect) uv.x *= frameAspect / mediaAspect;
    else uv.y *= mediaAspect / frameAspect;
    float row = floor(mediaUv.y * 49.0);
    float r = fract(sin(row * 32.83 + floor(elapsed * 27.0) * 9.80) * 43172.1);
    uv.x += (r - 0.5) * 0.27 * wipe;
    vec3 color = texture2D(media, uv + 0.5).rgb;
    color += vec3(r * 0.105 * wipe);
    gl_FragColor = vec4(color * strength, 1.0);
  }
`;
