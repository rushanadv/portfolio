const SIMPLEX_NOISE_3D = /* glsl */ `
vec4 permute(vec4 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}
vec4 taylorInvSqrt(vec4 r) {
  return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 snoiseVec3(vec3 x) {
  float s  = snoise(x);
  float s1 = snoise(vec3(x.y - 19.1, x.z + 33.4, x.x + 47.2));
  float s2 = snoise(vec3(x.z + 74.2, x.x - 124.5, x.y + 99.4));
  return vec3(s, s1, s2);
}

vec3 curlNoise(vec3 p) {
  const float e = 0.08;
  vec3 dx = vec3(e, 0.0, 0.0);
  vec3 dy = vec3(0.0, e, 0.0);
  vec3 dz = vec3(0.0, 0.0, e);

  vec3 p_x0 = snoiseVec3(p - dx);
  vec3 p_x1 = snoiseVec3(p + dx);
  vec3 p_y0 = snoiseVec3(p - dy);
  vec3 p_y1 = snoiseVec3(p + dy);
  vec3 p_z0 = snoiseVec3(p - dz);
  vec3 p_z1 = snoiseVec3(p + dz);

  float x = (p_y1.z - p_y0.z) - (p_z1.y - p_z0.y);
  float y = (p_z1.x - p_z0.x) - (p_x1.z - p_x0.z);
  float z = (p_x1.y - p_x0.y) - (p_y1.x - p_y0.x);

  return normalize(vec3(x, y, z) + vec3(1e-5));
}
`;

const TARGET_HELPER = /* glsl */ `
vec3 applyTilt(vec3 local, vec2 tilt) {
  float cy = cos(tilt.y);
  float sy = sin(tilt.y);
  local.xz = mat2(cy, -sy, sy, cy) * local.xz;

  float cx = cos(tilt.x);
  float sx = sin(tilt.x);
  local.yz = mat2(cx, -sx, sx, cx) * local.yz;
  return local;
}

float staggeredMorph(float morph, float seed) {
  float m = clamp((morph - seed * 0.36) / 0.64, 0.0, 1.0);
  return m * m * (3.0 - 2.0 * m);
}

vec3 computeHomeTarget(
  vec4 tA,
  vec4 tB,
  float morph,
  float seed,
  vec3 anchorPosA,
  vec2 anchorScaleA,
  vec3 anchorPosB,
  vec2 anchorScaleB,
  vec2 tilt,
  float reducedMotion
) {
  vec3 localA = applyTilt(tA.xyz, tilt);
  vec3 localB = applyTilt(tB.xyz, tilt);

  vec3 worldA = vec3(
    anchorPosA.x + localA.x * anchorScaleA.x,
    anchorPosA.y + localA.y * anchorScaleA.y,
    anchorPosA.z + localA.z * anchorScaleA.x
  );
  vec3 worldB = vec3(
    anchorPosB.x + localB.x * anchorScaleB.x,
    anchorPosB.y + localB.y * anchorScaleB.y,
    anchorPosB.z + localB.z * anchorScaleB.x
  );

  if (reducedMotion > 0.5) {
    return morph < 0.5 ? worldA : worldB;
  }

  float mt = staggeredMorph(morph, seed);
  return mix(worldA, worldB, mt);
}
`;

export const velocityFragmentShader = /* glsl */ `
uniform sampler2D uTargetPosA;
uniform sampler2D uTargetPosB;
uniform float uMorph;
uniform vec3 uAnchorPosA;
uniform vec2 uAnchorScaleA;
uniform vec3 uAnchorPosB;
uniform vec2 uAnchorScaleB;
uniform vec2 uTilt;

uniform float uDt;
uniform float uTime;
uniform float uSpring;
uniform float uDamping;
uniform float uCurlAmp;
uniform float uCurlFreq;

uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPointerActive;
uniform float uRepelRadius;
uniform float uRepelForce;
uniform float uSwirlForce;

uniform vec4 uShock0;
uniform vec4 uShock1;
uniform float uShockSpeed;
uniform float uShockWidth;

uniform vec2 uAttractPos;
uniform float uAttract;
uniform float uAttractRadius;
uniform float uAttractForce;
uniform float uOrbitForce;

uniform float uScrollVel;
uniform float uScrollForce;
uniform float uReducedMotion;

${SIMPLEX_NOISE_3D}
${TARGET_HELPER}

vec3 applyShockwave(vec4 shock, vec3 pos, float seed) {
  float age = shock.z;
  float strength = shock.w;
  if (age < 0.0 || age > 1.35 || strength <= 0.001) return vec3(0.0);

  vec2 d = pos.xy - shock.xy;
  float dist = length(d);
  float ringR = age * uShockSpeed;
  float dr = abs(dist - ringR);
  float ring = exp(-(dr * dr) / max(0.002, uShockWidth * uShockWidth));
  float decay = exp(-age * 2.5);
  vec2 dir = dist > 1e-4 ? d / dist : vec2(cos(seed * 6.2831), sin(seed * 6.2831));
  vec2 tang = vec2(-dir.y, dir.x) * (fract(seed * 19.1) > 0.5 ? 1.0 : -1.0);
  float zKick = (seed - 0.5) * 0.75;
  return vec3(dir * 1.15 + tang * 0.35, zKick) * (ring * decay * strength * 4.5);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 pos = texture2D(texturePosition, uv);
  vec4 vel = texture2D(textureVelocity, uv);

  if (uReducedMotion > 0.5) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float seed = pos.w;
  vec4 tA = texture2D(uTargetPosA, uv);
  vec4 tB = texture2D(uTargetPosB, uv);
  vec3 home = computeHomeTarget(
    tA,
    tB,
    uMorph,
    seed,
    uAnchorPosA,
    uAnchorScaleA,
    uAnchorPosB,
    uAnchorScaleB,
    uTilt,
    uReducedMotion
  );

  vec3 toHome = home - pos.xyz;
  float distHome = length(toHome);

  float springK = uSpring * (0.76 + 0.48 * seed);
  float damp = uDamping * (0.88 + 0.24 * fract(seed * 17.31));

  // Suppress spring inside the attract vortex so particles stream smoothly to the cursor.
  float attractSuppression = 0.0;
  vec3 attractForceVec = vec3(0.0);
  if (uAttract > 0.005) {
    vec2 ad = pos.xy - uAttractPos;
    float aDist = length(ad);
    float aq = clamp(1.0 - aDist / max(uAttractRadius, 0.001), 0.0, 1.0);
    float aFalloff = smoothstep(0.0, 1.0, aq);
    attractSuppression = uAttract * aFalloff;

    vec2 aDir = aDist > 1e-4 ? ad / aDist : vec2(cos(seed * 6.2831), sin(seed * 6.2831));
    vec2 aTang = vec2(-aDir.y, aDir.x);
    float orbitR = 0.28 + 0.95 * fract(seed * 11.43) + sin(seed * 18.0 + uTime * 3.0) * 0.14;

    vec2 radial = aDir * (orbitR - aDist) * uAttractForce;
    vec2 orbital = aTang * uOrbitForce;
    float zSwirl = (sin(seed * 6.2831 + uTime * 2.6) * 0.55 - pos.z) * 6.0;
    attractForceVec = vec3(radial + orbital, zSwirl) * (aFalloff * uAttract);
  }

  float effectiveSpring = springK * mix(1.0, 0.05, attractSuppression);
  float nearRest = (1.0 - smoothstep(0.0, 0.045, distHome)) * (1.0 - smoothstep(0.15, 0.45, length(vel.xyz)));
  float restBoost = 1.0 + 0.9 * nearRest * (1.0 - uAttract);
  vec3 acc = toHome * effectiveSpring - vel.xyz * (damp * restBoost);
  acc += attractForceVec;

  // Curl noise breathing + scroll turbulence + mid-morph swarm detour.
  float mt = staggeredMorph(uMorph, seed);
  float pMid = sin(mt * 3.14159265);
  float scrollTurb = min(abs(uScrollVel), 80.0) * 0.08 * uScrollForce;
  float totalCurl = uCurlAmp * (0.45 + 0.55 * fract(seed * 7.13)) + scrollTurb + pMid * 6.5;
  if (totalCurl > 0.001) {
    vec3 curl = curlNoise(pos.xyz * uCurlFreq + vec3(0.0, uTime * 0.16, seed * 0.7));
    acc += curl * totalCurl;
    acc.z += sin(seed * 6.2831) * pMid * 3.2;
  }

  // Pointer hover repel with tangential sand swirl.
  if (uPointerActive > 0.5 && uAttract < 0.5) {
    vec2 d = pos.xy - uPointer;
    float dist = length(d);
    if (dist < uRepelRadius) {
      float q = 1.0 - dist / max(uRepelRadius, 0.001);
      float falloff = q * q * (3.0 - 2.0 * q);
      vec2 dir = dist > 1e-4 ? d / dist : vec2(cos(seed * 6.2831), sin(seed * 6.2831));
      vec2 tang = vec2(-dir.y, dir.x) * (fract(seed * 31.7) > 0.5 ? 1.0 : -1.0);
      vec2 drag = clamp(uPointerVel, vec2(-8.0), vec2(8.0)) * 0.55;
      float zLift = (seed - 0.5) * 0.55 * uRepelForce;
      acc += vec3(dir * uRepelForce + tang * uSwirlForce + drag, zLift) * falloff;
    }
  }

  // Expanding click shockwave rings.
  acc += applyShockwave(uShock0, pos.xyz, seed);
  acc += applyShockwave(uShock1, pos.xyz, seed);

  vec3 nextVel = vel.xyz + acc * uDt;
  float mag = length(nextVel);
  if (mag > 18.0) {
    nextVel = nextVel * (18.0 / mag);
    mag = 18.0;
  }

  float speedNorm = clamp(mag / 6.0, 0.0, 1.0);
  float energy = mix(vel.w, speedNorm, clamp(uDt * 12.0, 0.0, 1.0));
  gl_FragColor = vec4(nextVel, energy);
}
`;

export const positionFragmentShader = /* glsl */ `
uniform sampler2D uTargetPosA;
uniform sampler2D uTargetPosB;
uniform float uMorph;
uniform vec3 uAnchorPosA;
uniform vec2 uAnchorScaleA;
uniform vec3 uAnchorPosB;
uniform vec2 uAnchorScaleB;
uniform vec2 uTilt;
uniform float uDt;
uniform float uReducedMotion;

${TARGET_HELPER}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 pos = texture2D(texturePosition, uv);
  vec4 vel = texture2D(textureVelocity, uv);

  if (uReducedMotion > 0.5) {
    vec4 tA = texture2D(uTargetPosA, uv);
    vec4 tB = texture2D(uTargetPosB, uv);
    vec3 home = computeHomeTarget(
      tA,
      tB,
      uMorph,
      pos.w,
      uAnchorPosA,
      uAnchorScaleA,
      uAnchorPosB,
      uAnchorScaleB,
      uTilt,
      uReducedMotion
    );
    gl_FragColor = vec4(home, pos.w);
    return;
  }

  vec3 nextPos = pos.xyz + vel.xyz * uDt;
  gl_FragColor = vec4(nextPos, pos.w);
}
`;

export const pointsVertexShader = /* glsl */ `
attribute vec2 aSimUv;

uniform sampler2D uPosTex;
uniform sampler2D uVelTex;
uniform sampler2D uColTexA;
uniform sampler2D uColTexB;
uniform float uMorph;

uniform float uPointSize;
uniform float uPointScale;
uniform float uMaxPointSize;
uniform float uAlphaScale;
uniform float uBoneMixA;
uniform float uBoneMixB;
uniform float uTone;
uniform float uReducedMotion;
uniform float uReveal;
uniform float uOpacity;
uniform vec3 uBone;
uniform vec3 uInk;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 posData = texture2D(uPosTex, aSimUv);
  vec4 velData = texture2D(uVelTex, aSimUv);
  vec4 colA = texture2D(uColTexA, aSimUv);
  vec4 colB = texture2D(uColTexB, aSimUv);

  float seed = posData.w;
  float speed = velData.w;

  float m = clamp((uMorph - seed * 0.36) / 0.64, 0.0, 1.0);
  float mt = uReducedMotion > 0.5 ? (uMorph < 0.5 ? 0.0 : 1.0) : m * m * (3.0 - 2.0 * m);
  vec4 colData = mix(colA, colB, mt);
  float boneMix = mix(uBoneMixA, uBoneMixB, mt);

  vec4 mvPosition = modelViewMatrix * vec4(posData.xyz, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float sizeJitter = 0.72 + 0.62 * fract(seed * 13.73);
  float speedScale = 1.0 + 0.45 * speed;
  float textScale = mix(1.0, 0.90, smoothstep(0.6, 1.0, boneMix));
  float worldSize = uPointSize * 0.032 * textScale * sizeJitter * speedScale;
  gl_PointSize = clamp(worldSize * uPointScale / max(0.5, -mvPosition.z), 1.5, uMaxPointSize);

  vec3 baseCol = mix(colData.rgb, uBone, boneMix);
  float isSpark = step(0.97, seed);
  vec3 col = mix(baseCol, uAccent, isSpark * (0.86 + 0.14 * speed));
  col = mix(col, mix(uBone, uAccent, isSpark), speed * 0.38);
  col = mix(col, uInk, uTone * (1.0 - isSpark * 0.92));

  float fade = uReducedMotion > 0.5 ? abs(uMorph * 2.0 - 1.0) : 1.0;
  float formMask = smoothstep(0.12, 0.35, colData.a);
  float toneAlphaBoost = mix(1.0, mix(0.35, 2.2, formMask), uTone);

  vColor = col;
  vAlpha = colData.a * uAlphaScale * toneAlphaBoost * uOpacity * uReveal * fade * (0.86 + 0.34 * speed) * (1.0 + isSpark * 0.35);
}
`;

export const pointsFragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.002) discard;

  vec2 p = gl_PointCoord - vec2(0.5);
  float r2 = dot(p, p);
  if (r2 > 0.25) discard;

  float d = sqrt(r2) * 2.0;
  float core = 1.0 - smoothstep(0.0, 0.52, d);
  float glow = exp(-d * d * 4.0) * 0.48;
  float alpha = clamp((core * 0.78 + glow) * vAlpha, 0.0, 1.0);

  gl_FragColor = vec4(vColor, alpha);
}
`;
