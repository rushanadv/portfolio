import {
  DoubleSide,
  Group,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import { mesh, type Sculpture } from "./parts";

const R = 0.6;
const flat = 0.91;

const common = /* glsl */ `
  uniform float time;
  varying vec3 here;
  varying vec3 sun;
  varying vec3 eye;
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
  float line(float r) { return noise(vec3(r, 3.7, 1.3)); }
  // How much dust there is at a distance from the middle: three rings and the gaps between them.
  float dust(float r) {
    float c = smoothstep(.735, .75, r) * (1. - smoothstep(.9, .915, r)) * (.16 + .16 * line(r * 90.));
    float b = smoothstep(.905, .93, r) * (1. - smoothstep(1.155, 1.165, r)) * (.68 + .3 * line(r * 46.) - .22 * line(r * 170.));
    float a = smoothstep(1.205, 1.212, r) * (1. - smoothstep(1.36, 1.37, r)) * (.52 + .14 * line(r * 60.)) * (1. - .85 * smoothstep(.006, .003, abs(r - 1.332)));
    return clamp(c + b + a, 0., 1.);
  }`;
const vertex = /* glsl */ `
  varying vec3 here;
  varying vec3 sun;
  varying vec3 eye;
  void main() {
    here = position;
    vec4 world = modelMatrix * vec4(position, 1.);
    // The sun stands still while the planet is turned.
    sun = normalize(transpose(mat3(modelMatrix)) * vec3(-.72, .42, .55));
    eye = normalize(transpose(mat3(modelMatrix)) * (cameraPosition - world.xyz));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/** A real planet: bands of cloud, rings of dust, and the shadows they throw on each other. */
export function planet(): Sculpture {
  const root = new Group();
  const uniforms = { time: { value: 0 } };
  const clouds = new ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      void main() {
        vec3 p = here / vec3(${R}, ${R * flat}, ${R});
        vec3 n = normalize(here / vec3(1., ${(flat * flat).toFixed(4)}, 1.));
        float turn = time * .05;
        vec3 q = vec3(p.x * cos(turn) - p.z * sin(turn), p.y, p.x * sin(turn) + p.z * cos(turn));
        // Winds pull the edges of the bands into waves.
        float curl = fbm(q * vec3(3., 9., 3.) + fbm(q * vec3(5., 14., 5.)) * 1.6);
        float lat = p.y + (curl - .5) * .075;
        float wide = noise(vec3(lat * 7., 1., 4.));
        float fine = noise(vec3(lat * 26., 8., 2.));
        float hair = fbm(vec3(q.x * 4., lat * 70., q.z * 4.));
        vec3 colour = mix(vec3(.035, .10, .36), vec3(.16, .36, .82), smoothstep(.2, .75, wide));
        colour = mix(colour, vec3(.62, .78, 1.), smoothstep(.45, .9, fine) * .55);
        colour = mix(colour, vec3(.012, .035, .16), smoothstep(.62, .3, fine) * .3);
        colour *= .84 + .32 * hair;
        // One old storm.
        vec2 storm = vec2(atan(q.z, q.x) - 1.1, (p.y + .3) * 2.6);
        float swirl = length(storm * vec2(1., 1.5));
        colour = mix(colour, vec3(.78, .88, 1.) * (.8 + .4 * fbm(vec3(swirl * 26., storm * 5.))), smoothstep(.3, .16, swirl) * .8);
        colour = mix(colour, vec3(.02, .05, .2), smoothstep(.74, 1., abs(p.y)) * .55);
        float day = dot(n, sun);
        float light = smoothstep(-.09, .95, day) * 1.5;
        // The shadow of the rings.
        float far = -here.y / sun.y;
        if (far > 0.) light *= 1. - .82 * dust(length((here + sun * far).xz));
        float rim = pow(1. - max(0., dot(n, eye)), 3.);
        vec3 seen = colour * light * (1. - .45 * rim) + colour * vec3(.018, .022, .035);
        seen += vec3(.35, .6, 1.) * rim * smoothstep(-.1, .7, day) * .32;
        gl_FragColor = vec4(seen, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dust = new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      ${common}
      void main() {
        float r = length(here.xz);
        // Far away the fine lines would flicker, so they are averaged there.
        float w = fwidth(r) * .5;
        float d = (dust(r - w) + dust(r) + dust(r + w)) / 3.;
        vec3 colour = mix(vec3(.26, .34, .52), vec3(.86, .92, 1.), smoothstep(.2, .9, d));
        colour *= .82 + .3 * line(r * 120.);
        // The shadow of the planet.
        vec3 o = here / vec3(1., ${flat}, 1.), s = normalize(sun / vec3(1., ${flat}, 1.));
        float b = dot(o, s);
        float miss = sqrt(max(0., dot(o, o) - b * b));
        float light = b < 0. ? smoothstep(${R} - .012, ${R} + .012, miss) : 1.;
        light *= sign(eye.y) == sign(sun.y) ? 1.05 : .5;
        gl_FragColor = vec4(colour * (light + .02), d * .96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const world = new Group();
  world.rotation.set(0.24, 0, -0.3);
  root.add(world);
  const ball = new SphereGeometry(R, 128, 96);
  ball.scale(1, flat, 1);
  mesh(world, ball, clouds);
  const rings = new RingGeometry(0.73, 1.38, 256, 1);
  rings.rotateX(-Math.PI / 2);
  mesh(world, rings, dust);
  return {
    root,
    tick(time) {
      uniforms.time.value = time;
    },
  };
}
