import { slabRingTarget } from "./slabShaders";

// Each component depends only on the other two axes: a bounded, divergence-free flow.
const FLOW_FIELD = /* glsl */ `
vec3 curlField(vec3 p) {
  return 0.41 * vec3(
    sin(p.y * 1.9) + cos(p.z * 1.3 + 0.9),
    sin(p.z * 1.7 - 1.2) + cos(p.x * 1.45),
    sin(p.x * 1.6 + 1.8) + cos(p.y * 1.25)
  );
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
uniform vec2 uAnchorShift;

uniform float uDt;
uniform float uTime;
uniform float uSpring;
uniform float uDamping;
uniform float uCurlAmp;
uniform float uCurlFreq;

uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPointerActive;
uniform float uPinMix;
uniform float uPinSpan;
uniform float uSolidMix;
uniform float uRing;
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
uniform float uLens;
uniform float uViewHeight;
uniform float uTxId;
uniform float uTxProgress;
uniform float uTxVariant;
uniform float uTxSimple;
uniform vec2 uTxAnchor;

${FLOW_FIELD}
${TARGET_HELPER}
${slabRingTarget}

vec3 computeTransitionTarget(
  vec3 home,
  float seed,
  float viewH,
  float txId,
  float p,
  float variant,
  float simple,
  vec2 txAnchor
) {
  if (txId < 0.5 || p <= 0.001 || p >= 0.999) return home;
  float h1 = fract(seed * 41.31);
  float h2 = fract(seed * 93.71);
  float ang = h1 * 6.2831853;
  vec2 dir = vec2(cos(ang), sin(ang));

  // 01 Me: Hourglass sand stream pouring from upper funnel down through waist into portrait.
  if (txId < 1.5) {
    float settle = clamp(p / 0.86, 0.0, 1.0);
    float order = clamp((home.y - (txAnchor.y - 2.4)) * 0.14 + (h2 - 0.5) * 0.16, 0.0, 0.58);
    float fall = smoothstep(order, min(0.99, order + 0.34), settle);
    float waistY = txAnchor.y + viewH * 0.08;
    float topY = txAnchor.y + viewH * 0.32;
    float bulbH = mix(waistY + 0.25, topY, h1);
    float funnelW = mix(0.10, 1.45, clamp((bulbH - waistY) / max(0.4, topY - waistY), 0.0, 1.0));
    vec3 bulbPos = vec3(txAnchor.x + (h2 - 0.5) * funnelW * 1.5, bulbH, (seed - 0.5) * 0.22);
    float midPinch = sin(fall * 3.14159265);
    vec3 midPos = mix(bulbPos, home, fall);
    midPos.x = mix(midPos.x, txAnchor.x + (h2 - 0.5) * 0.18, midPinch * 0.88);
    return midPos;
  }

  // 02 Projects: Warp tunnel into the spotlight point (Variant A: Z-streaks, B: Helix funnel).
  if (txId < 2.5) {
    vec2 radialVec = home.xy - txAnchor;
    float rLen = length(radialVec);
    vec2 rDir = rLen > 0.01 ? radialVec / rLen : dir;
    if (variant < 0.5) {
      float explode = smoothstep(0.0, 0.45, p) * (1.0 - smoothstep(0.52, 0.92, p));
      float pinch = smoothstep(0.45, 0.82, p) * (1.0 - smoothstep(0.86, 1.0, p));
      float bloom = smoothstep(0.72, 1.0, p);
      float zFlight = simple > 0.5 ? 0.0 : sin(smoothstep(0.04, 0.58, p) * 3.14159) * (6.5 + h1 * 8.5);
      vec2 streakPos = mix(home.xy, rDir * (2.6 + h2 * 7.5), explode);
      vec2 converge = mix(streakPos, rDir * 0.14, pinch);
      vec3 target = vec3(converge, home.z + zFlight);
      return mix(target, home, bloom);
    } else {
      float env = sin(p * 3.14159265);
      float spin = ang + p * 11.0 * (0.65 + h1 * 0.7);
      float rad = mix(rLen + 2.8, 0.18, smoothstep(0.25, 0.78, p));
      float zH = simple > 0.5 ? 0.0 : (1.0 - p) * 7.0 * h2 * env;
      vec3 helix = vec3(vec2(cos(spin), sin(spin)) * rad * env, home.z + zH);
      return mix(home, helix, env * 0.92);
    }
  }

  // 03 Certificates: Spotlight collapses to horizontal equator, rains down into card wall.
  if (txId < 3.5) {
    float flatten = smoothstep(0.02, 0.28, p) * (1.0 - smoothstep(0.45, 0.88, p));
    float rain = smoothstep(0.24, 0.92, p);
    float lineY = 1.65;
    if (variant < 0.5) {
      float col = floor(h1 * 5.0) - 2.0;
      float beamX = mix((h2 - 0.5) * 8.2, col * 1.45 + (h2 - 0.5) * 0.5, smoothstep(0.2, 0.65, p));
      vec3 linePos = vec3(beamX, lineY + (seed - 0.5) * 0.08, 0.0);
      vec3 dropTarget = mix(linePos, home, smoothstep(0.25 + h1 * 0.35, 0.96, p));
      return mix(home, mix(linePos, dropTarget, rain), flatten);
    } else {
      float tilt = -0.32;
      float bx = (h2 - 0.5) * 8.0;
      vec3 fanLine = vec3(bx * cos(tilt), lineY + bx * sin(tilt) * 0.55, (h1 - 0.5) * 0.5);
      return mix(home, fanLine, flatten * (1.0 - rain * 0.65));
    }
  }

  // 04 Robotics: Accent scanline sweeps top->bottom; wireframe snap -> joint-by-joint arm lock.
  if (txId < 4.5) {
    float scanY = mix(3.8, -3.8, p);
    float passed = smoothstep(scanY + 0.55, scanY - 0.55, home.y);
    float snapBand = exp(-pow((home.y - scanY) / 0.65, 2.0));
    vec3 quantized = vec3(floor(home.x * 3.5 + 0.5) / 3.5, floor(home.y * 3.5 + 0.5) / 3.5, 0.0);
    vec3 preScan = vec3(txAnchor.x + (h1 - 0.5) * 6.0, mix(3.2, scanY, h2), (seed - 0.5) * 0.3);
    vec3 state = mix(preScan, mix(home, quantized, snapBand * 0.72), passed);
    return mix(state, home, smoothstep(0.84, 1.0, p));
  }

  // 05 Open source: Contribution grid forms early and ripples cleanly left-to-right.
  if (txId < 5.5) {
    float settleGrid = smoothstep(0.0, 0.32, p);
    vec3 scatter = vec3(txAnchor.x + (h1 - 0.5) * 9.0, txAnchor.y + (h2 - 0.5) * 4.5, (seed - 0.5) * 0.4);
    float rippleLift = exp(-pow(((home.x - txAnchor.x) * 0.22 + 0.5 - p * 1.15) * 5.0, 2.0));
    vec3 target = mix(scatter, home, settleGrid);
    target.z += rippleLift * (1.0 - simple * 0.7) * 0.45;
    return mix(target, home, smoothstep(0.82, 1.0, p));
  }

  // 06 Track record: Count-up pours dots downward in discrete rhythmic beats.
  if (txId < 6.5) {
    float stepBeat = fract(p * 5.0);
    float cascade = (1.0 - smoothstep(0.0, 0.85, p));
    vec3 funnel = vec3(home.x * (0.45 + 0.55 * p) + (h1 - 0.5) * 0.5 * cascade, home.y + cascade * (2.6 * h2 + stepBeat * 0.35), home.z);
    return mix(funnel, home, smoothstep(0.76, 1.0, p));
  }

  // 07 Contact: Black-hole singularity collapse (0..0.48), hold (0.48..0.68), release flash -> hello.
  float collapse = smoothstep(0.0, 0.44, p);
  float release = smoothstep(0.68, 0.98, p);
  float pull = collapse * (1.0 - release);
  float spinAng = atan(home.y, home.x + 0.0001) + pull * 10.5 + uTime * 0.4 * pull;
  float coreR = mix(length(home.xy), 0.10 + h1 * 0.16, pull);
  vec3 blackHole = vec3(cos(spinAng) * coreR, sin(spinAng) * coreR, (seed - 0.5) * 0.15);
  return mix(home, blackHole, pull);
}

vec3 applyShockwave(vec4 shock, vec3 pos, float seed) {
  float age = shock.z;
  float strength = shock.w;
  if (age < 0.0 || age > 1.35 || strength <= 0.001) return vec3(0.0);

  vec2 d = pos.xy - shock.xy;
  float dist = length(d);
  float ringR = age * uShockSpeed;
  float dr = abs(dist - ringR);
  float ring = exp(-(dr * dr) / max(0.002, uShockWidth * uShockWidth));
  float decay = exp(-age * 2.25);
  float core = (1.0 - smoothstep(0.0, 0.20, age)) * exp(-dist * 0.56);
  vec2 dir = dist > 1e-4 ? d / dist : vec2(cos(seed * 6.2831), sin(seed * 6.2831));
  vec2 tang = vec2(-dir.y, dir.x) * (fract(seed * 19.1) > 0.5 ? 1.0 : -1.0);
  float zKick = (seed - 0.47) * 1.45;
  float debris = smoothstep(0.52, 0.93, fract(seed * 31.17));
  return vec3(dir * (1.10 + debris * 1.15) + tang * 0.29, zKick)
    * ((ring * decay * 6.4 + core * 2.15) * strength);
}

float pinShock(vec4 hit, vec2 home) {
  if (hit.z < 0.0 || hit.z > 0.9) return 0.0;
  float offset = length(home - hit.xy) - hit.z * uShockSpeed;
  float edge = max(0.04, uShockWidth * 0.55);
  float band = 1.0 - smoothstep(0.0, edge, abs(offset));
  return band * (1.0 - hit.z) * hit.w * 9.0;
}

vec3 pinSpring(vec3 pos, vec3 velocity, vec3 home) {
  float span = max(0.1, uPinSpan);
  vec2 d = home.xy - uPointer;
  float radius = length(d) / span;
  float press = (1.0 - smoothstep(0.015, 0.22, radius)) * uPointerActive;
  float ripple = sin(radius * 94.0 - uTime * 11.0) *
    smoothstep(0.045, 0.14, radius) * (1.0 - smoothstep(0.14, 0.31, radius));
  home.z -= press * span * 0.22 * uRepelForce / 20.0 * (1.0 - uAttract);
  home.z += ripple * span * 0.032 * uPointerActive * (1.0 - uAttract);

  vec2 pullDelta = home.xy - uAttractPos;
  float cone = 1.0 - smoothstep(0.0, 0.32, length(pullDelta) / span);
  home.xy -= pullDelta * cone * uAttract * 0.34;
  home.z += cone * uAttract * span * 0.54 * uAttractForce / 22.0;
  vec3 acceleration = (home - pos) * uSpring * 2.25 - velocity * uDamping * 2.35;

  acceleration.z += pinShock(uShock0, home.xy);
  acceleration.z += pinShock(uShock1, home.xy);
  return acceleration;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 pos = texture2D(texturePosition, uv);
  pos.xy += uAnchorShift;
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

  home = computeTransitionTarget(
    home,
    seed,
    uViewHeight,
    uTxId,
    uTxProgress,
    uTxVariant,
    uTxSimple,
    uTxAnchor
  );

  if (uSolidMix > 0.001) {
    float arc = sin(staggeredMorph(uMorph, seed) * 3.14159265) * uSolidMix;
    float phase = seed * 6.2831853;
    home += vec3(cos(phase) * 0.65, sin(phase) * 0.58, 0.9 + seed * 1.5) * arc;
  }
  if (uRing > 0.001) {
    vec3 ringHome = slabRing(seed, uTxProgress, uViewHeight);
    home = mix(home, ringHome, uRing);
  }

  vec3 pinAcceleration = vec3(0.0);
  if (uPinMix > 0.001) pinAcceleration = pinSpring(pos.xyz, vel.xyz, home);
  if (uPinMix >= 0.999) {
    vec3 pinVelocity = clamp(vel.xyz + pinAcceleration * uDt, vec3(-18.0), vec3(18.0));
    float pinEnergy = mix(vel.w, min(length(pinVelocity) / 4.0, 1.0), min(uDt * 12.0, 1.0));
    gl_FragColor = vec4(pinVelocity, pinEnergy);
    return;
  }

  vec3 toHome = home - pos.xyz;
  float distHome = length(toHome);

  float txSpringBoost = (uTxId > 0.5 && uTxProgress > 0.001 && uTxProgress < 0.999) ? 2.4 : 1.0;
  float springK = uSpring * txSpringBoost * mix(1.0, 2.7, uSolidMix) * (0.76 + 0.48 * seed);
  float damp = uDamping * mix(1.0, 2.2, uSolidMix) * (0.88 + 0.24 * fract(seed * 17.31));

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
    float band = fract(seed * 113.43);
    float arm = floor(fract(seed * 7.13) * 2.0);
    float angle = atan(aDir.y, aDir.x);
    float spin = uTime * 1.72 + band * 5.9 + arm * 3.14159 + (fract(seed * 37.8) - 0.5) * 0.77;
    float error = atan(sin(spin - angle), cos(spin - angle));
    float orbitR = uAttractRadius * (0.018 + 0.29 * pow(band, 0.86));

    vec2 radial = aDir * (orbitR - aDist) * uAttractForce;
    vec2 orbital = aTang * (orbitR * (error * uOrbitForce * 1.65 + 1.72 * uDamping));
    float spiralDepth = sin(spin - uTime * 0.5) * (0.28 + band * 0.63);
    float zSwirl = (spiralDepth - pos.z) * 13.0;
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
  float totalCurl = (uCurlAmp * (0.45 + 0.55 * fract(seed * 7.13)) + scrollTurb + pMid * 6.5)
    * (1.0 - max(uSolidMix, uRing));
  if (totalCurl > 0.001) {
    vec3 curl = curlField(pos.xyz * uCurlFreq + vec3(0.0, uTime * 0.16, seed * 0.7));
    acc += curl * totalCurl;
    acc.z += sin(seed * 6.2831) * pMid * 3.2;
  }

  // Pointer hover repel with tangential sand swirl (or soft optical lens inside spotlight).
  if (uPointerActive > 0.5 && uAttract < 0.5) {
    vec2 d = pos.xy - uPointer;
    float dist = length(d);
    float effRadius = uRepelRadius * mix(1.0, 1.55, uLens);
    if (dist < effRadius) {
      float q = 1.0 - dist / max(effRadius, 0.001);
      float falloff = q * q * (3.0 - 2.0 * q);
      vec2 dir = dist > 1e-4 ? d / dist : vec2(cos(seed * 6.2831), sin(seed * 6.2831));
      vec2 tang = vec2(-dir.y, dir.x) * (fract(seed * 31.7) > 0.5 ? 1.0 : -1.0);
      vec2 drag = clamp(uPointerVel, vec2(-8.0), vec2(8.0)) * mix(0.55, 0.18, uLens);
      float zLift = (seed - 0.5) * 0.55 * uRepelForce;
      float radForce = uRepelForce * mix(1.0, 0.78, uLens);
      float swirlForce = uSwirlForce * mix(1.0, 0.12, uLens);
      acc += vec3(dir * radForce + tang * swirlForce + drag, zLift) * falloff;
    }
  }

  // Expanding click shockwave rings.
  acc += applyShockwave(uShock0, pos.xyz, seed);
  acc += applyShockwave(uShock1, pos.xyz, seed);

  vec3 nextVel = vel.xyz + mix(acc, pinAcceleration, uPinMix) * uDt;
  float mag = length(nextVel);
  float speedLimit = mix(18.0, 48.0, max(uSolidMix, uRing));
  if (mag > speedLimit) {
    nextVel = nextVel * (speedLimit / mag);
    mag = speedLimit;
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
uniform vec2 uAnchorShift;
uniform float uDt;
uniform float uReducedMotion;
uniform float uGridSettle;

${TARGET_HELPER}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 pos = texture2D(texturePosition, uv);
  pos.xy += uAnchorShift;
  vec4 vel = texture2D(textureVelocity, uv);

  vec3 nextPos = pos.xyz + vel.xyz * uDt;
  if (uReducedMotion > 0.5 || uGridSettle > 0.0) {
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
    // Recenter long anchor jumps promptly. At rest only correct slow pins,
    // so pointer forces and the spring's overshoot still show.
    float relax = (1.0 - exp(-uDt * 6.5)) * uGridSettle;
    float nearRest = 1.0 - smoothstep(0.3, 2.1, length(vel.xyz));
    float longJump = smoothstep(8.0, 30.0, length(home - pos.xyz));
    nextPos = uReducedMotion > 0.5 ? home : mix(nextPos, home, relax * max(nearRest, longJump));
  }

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
uniform float uAttractBlend;
uniform float uPointContrast;
uniform float uBoneMixA;
uniform float uBoneMixB;
uniform float uTone;
uniform vec3 uSpotDisc;
uniform vec2 uPointerWorld;
uniform float uPointerActive;
uniform float uLens;
uniform float uTxId;
uniform float uTxProgress;
uniform float uTxSimple;
uniform float uReducedMotion;
uniform float uReveal;
uniform float uOpacity;
uniform vec3 uBone;
uniform vec3 uInk;
uniform vec3 uAccent;

varying vec3 vColor;
varying float vAlpha;
varying float vStreak;
varying vec2 vVelDir;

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

  float sizeJitter = 0.72 + 0.54 * fract(seed * 13.73);
  float isSpark = step(0.968, seed);
  float highlight = max(isSpark, step(0.83, fract(seed * 53.31)));
  float pointContrast = uPointContrast * (1.0 - smoothstep(0.48, 0.85, boneMix));
  float speedScale = 1.0 + 0.45 * speed;
  float textScale = mix(1.0, 0.90, smoothstep(0.6, 1.0, boneMix));
  float lensDist = length(posData.xy - uPointerWorld);
  float lensRim = exp(-pow(lensDist / 0.85, 2.0)) * uLens * uPointerActive;
  float worldSize = uPointSize * 0.032 * textScale * sizeJitter * speedScale * (1.0 + lensRim * 0.36) * (1.0 + isSpark * 0.25) * mix(1.0, mix(0.72, 1.15, highlight), pointContrast);
  float isWarp = step(1.5, uTxId) * (1.0 - step(2.5, uTxId)) * (1.0 - uTxSimple);
  float warpMask = isWarp * sin(clamp(uTxProgress, 0.0, 1.0) * 3.14159265);
  float streakAmt = warpMask * clamp(speed * 1.15, 0.0, 1.0);
  worldSize *= (1.0 + streakAmt * 1.85);
  gl_PointSize = clamp(worldSize * uPointScale / max(0.5, -mvPosition.z), 1.5, uMaxPointSize);

  float hasDisc = step(0.01, uSpotDisc.z);
  float discDist = length(posData.xy - uSpotDisc.xy);
  float discMask = 1.0 - smoothstep(max(0.0, uSpotDisc.z - 0.14), uSpotDisc.z + 0.14, discDist);
  float localTone = uTone * mix(1.0, discMask, hasDisc);

  vec3 baseCol = mix(colData.rgb, uBone, boneMix);
  vec3 col = mix(baseCol, uAccent, isSpark * (0.86 + 0.14 * speed));
  col = mix(col, mix(uBone, uAccent, isSpark), speed * 0.38);

  // Transition visual highlights (04 scanner laser, 05 contribution wave, 07 black-hole rim).
  float txScanBand = step(3.5, uTxId) * (1.0 - step(4.5, uTxId)) * exp(-pow((posData.y - mix(3.8, -3.8, uTxProgress)) / 0.42, 2.0));
  float txWaveCell = step(4.5, uTxId) * (1.0 - step(5.5, uTxId));
  float waveLit = txWaveCell > 0.5 ? smoothstep(-0.18, 0.14, uTxProgress * 1.25 - (posData.x * 0.09 + 0.45)) : 1.0;
  float waveCrest = txWaveCell * exp(-pow((posData.x * 0.09 + 0.45 - uTxProgress * 1.15) * 6.0, 2.0));
  float txBlackHoleRim = step(6.5, uTxId) * smoothstep(0.2, 0.55, uTxProgress) * (1.0 - smoothstep(0.68, 0.92, uTxProgress)) * step(0.75, fract(seed * 29.3));

  col = mix(col, uAccent, clamp(txScanBand * 0.85 + waveCrest * 0.9 + txBlackHoleRim * 0.7, 0.0, 1.0));
  col = mix(col, uInk, localTone * (1.0 - isSpark * 0.90));

  float fade = uReducedMotion > 0.5 ? abs(uMorph * 2.0 - 1.0) : 1.0;
  float formMask = smoothstep(0.12, 0.35, colData.a);
  float toneAlphaBoost = mix(1.0, mix(0.32, 2.35, formMask), localTone);
  float waveDim = mix(0.24, 1.0, waveLit);

  vec2 vxy = length(velData.xy) > 0.001 ? normalize(velData.xy) : normalize(posData.xy + vec2(0.001, 0.0));
  vVelDir = vxy;
  vStreak = streakAmt;
  vColor = col;
  float grain = (0.64 + 0.50 * fract(seed * 92.31)) * mix(1.0, mix(0.39, 2.0, highlight), pointContrast);
  float vortexDim = mix(1.0, 0.34 + 0.28 * speed, uAttractBlend);
  vAlpha = colData.a * uAlphaScale * grain * vortexDim * toneAlphaBoost * waveDim * uOpacity * uReveal * fade * (0.86 + 0.34 * speed) * (1.0 + isSpark * 0.89);
}
`;

export const pointsFragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vStreak;
varying vec2 vVelDir;

void main() {
  if (vAlpha <= 0.002) discard;

  vec2 p = gl_PointCoord - vec2(0.5);
  if (vStreak > 0.02) {
    vec2 n = vec2(-vVelDir.y, vVelDir.x);
    float along = dot(p, vVelDir);
    float across = dot(p, n) * (1.0 + vStreak * 3.8);
    p = vec2(along, across);
  }
  float r2 = dot(p, p);
  if (r2 > 0.25) discard;

  float d = sqrt(r2) * 2.0;
  float core = 1.0 - smoothstep(0.14, 0.48, d);
  float glow = exp(-d * d * 6.0) * 0.28;
  float alpha = clamp((core * 0.78 + glow) * vAlpha, 0.0, 1.0);

  gl_FragColor = vec4(vColor, alpha);
}
`;

export const impactVertexShader = /* glsl */ `
varying vec2 vClip;
void main() {
  vClip = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const impactFragmentShader = /* glsl */ `
uniform vec2 uView;
uniform vec4 uImpactA, uImpactB;
uniform vec3 uTint;
uniform float uSpeed, uOpacity;
varying vec2 vClip;

float ring(vec4 impact, vec2 position) {
  if (impact.z < 0.0 || impact.z > 0.62) return 0.0;
  vec2 delta = position - impact.xy;
  float angle = atan(delta.y, delta.x + 0.0001);
  float front = impact.z * uSpeed;
  float offset = length(delta) - front;
  float fade = smoothstep(0.0, 0.044, impact.z) * (1.0 - smoothstep(0.11, 0.62, impact.z));
  float broken = 0.76 + 0.24 * sin(angle * 34.0 - impact.z * 11.0);
  float strength = smoothstep(0.0, 15.0, impact.w);
  return (0.25 * exp(-abs(offset) * 17.0) + 0.78 * exp(-abs(offset) * 83.0)) * fade * broken * strength;
}

void main() {
  vec2 position = vClip * uView * 0.5;
  float alpha = min(1.0, ring(uImpactA, position) + ring(uImpactB, position)) * uOpacity;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uTint, alpha);
}
`;
