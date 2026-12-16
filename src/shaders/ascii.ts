export const asciiEffectFragment = /* glsl */ `
  uniform sampler2D glyphAtlas;
  uniform vec4 heroFace;
  uniform vec4 heroDetail;
  uniform vec2 heroCursor;
  uniform float heroTime;
  uniform float heroBreathSpeed;
  uniform float heroSweep;
  uniform vec2 atlasGrid;
  uniform vec2 atlasInset;
  uniform vec2 viewportSize;
  uniform vec2 mousePosition;
  uniform vec2 mouseVelocity;
  uniform vec2 wakeTail;
  uniform vec2 shockOrigin;
  uniform float shockAge;
  uniform float mousePresence;
  uniform float cellHeight;
  uniform float editStage;
  uniform float velocitySmear;
  uniform float invertMix;
  uniform float crashHeat, crashPhase;
  uniform float supersample;
  uniform float rampLength;
  uniform float codeLength;
  uniform float elapsed;
  uniform float sceneColorMix;
  uniform float lensRadius;
  uniform float lensStrength;
  uniform float wakeStrength;
  uniform vec3 phosphor;
  uniform vec3 phosphorGlow;
  uniform vec2 leftEye;
  uniform vec2 rightEye;
  uniform float eyeScramble;
  uniform float eyeWink;
  uniform float godMode;
  uniform float fireworksAge;
  uniform float sceneReveal;
  uniform vec4 projectFrame;
  uniform float scrollScramble;
  uniform float alertAmount;
  uniform vec3 alertTint;
  uniform float handoffAmount;

  float hashCell(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float glyphInk(float index, vec2 local) {
    vec2 tile = vec2(mod(index, atlasGrid.x), floor(index / atlasGrid.x));
    vec2 glyphUv = mix(atlasInset, 1.0 - atlasInset, vec2(local.x, 1.0 - local.y));
    return texture2D(glyphAtlas, (tile + glyphUv) / atlasGrid).a;
  }

  vec3 drawCell(vec2 pixel, vec2 cell, float scramble, float alert) {
    vec2 address = floor(pixel / cell);
    vec2 center = clamp((address + 0.5) * cell / viewportSize, 0.001, 0.999);
    vec2 offset = cell * 0.21 / viewportSize;
    vec3 source = texture2D(inputBuffer, center).rgb;
    if (supersample > 0.5) {
      source = source * 0.48
        + texture2D(inputBuffer, clamp(center + offset, 0.001, 0.999)).rgb * 0.26
        + texture2D(inputBuffer, clamp(center - offset, 0.001, 0.999)).rgb * 0.26;
    }

    bool selected = editStage > .10 && editStage < .395 && source.r > .32 && source.b > source.g*2.4;
    if(selected) source = vec3(max(.04,(source.r-source.b*.46)*.91));
    float light = dot(max(source, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
    float level = clamp(sqrt(light / (1.0 + light * 0.3)), 0.0, 1.0);
    float seed = hashCell(address + 17.0);
    float cycle = elapsed * mix(0.45, 1.15, seed) + seed * 91.0;
    float change = hashCell(address + floor(cycle) * 5.13);
    float flicker = mix(0.82, 1.13, smoothstep(0.12, 0.8, fract(cycle)));
    float localContrast = smoothstep(0.045, 0.28, level);
    vec2 local = fract(pixel / cell);
    float layers = 0.0;
    if (heroFace.x > 0.5 && !selected && (editStage < .395 || editStage > .98)) {
      float depth = smoothstep(.12, .78, level);
      float region = sin(floor(center.x * 7.) * 1.3 + floor(center.y * 9.) * 2.1);
      float pulse = sin(heroTime * heroBreathSpeed + region * 1.6);
      float lightSpot = 1.0 - smoothstep(0.025, .235,
        length((center - mousePosition) * vec2(viewportSize.x / viewportSize.y, 1.0)));
      float scan = heroSweep >= 0.0
        ? 1.0 - smoothstep(0.0, .035, abs(1.0 - center.y - heroSweep)) : 0.0;
      level = clamp(level + depth * (pulse * heroFace.z
        + lightSpot * lightSpot * heroDetail.x * mousePresence
        + scan * heroDetail.w), 0.0, 1.0);
      float dissolving = heroFace.w * depth * smoothstep(.15, .9, seed);
      vec2 shift = heroCursor * depth * heroFace.y;
      shift.y += scan * heroDetail.w * depth * .3 + dissolving * (seed - .5);
      local = clamp(local - shift, 0.0, 1.0);
      level *= 1.0 - dissolving;
      if (heroDetail.y + heroDetail.z > 0.0) {
        vec2 back = pixel / cell - vec2(heroTime * .19, heroTime * .34) - heroCursor * .24;
        vec2 front = pixel / (cell * 1.3) - vec2(heroTime * .72, heroTime * 1.31) - heroCursor * .72;
        float b = hashCell(floor(back) + 31.);
        float f = hashCell(floor(front) + 73.);
        if (b > .86) layers += glyphInk(rampLength + floor(b * codeLength), fract(back))
          * heroDetail.y * (1.0 - depth);
        if (f > .984) layers += glyphInk(rampLength + floor(f * codeLength), fract(front) * .88 + .06)
          * heroDetail.z * .7;
      }
    }
    float ramp = floor(clamp(level + (change - 0.5) * 0.17, 0.0, 0.9999) * rampLength);
    float scrambled = hashCell(address + floor(elapsed * 23.0) * 3.07);
    float code = rampLength + floor(mix(change, scrambled, scramble) * codeLength);
    float codeInk = glyphInk(code, local);
    float rampInk = glyphInk(ramp, local);
    float ink = mix(codeInk, rampInk, localContrast * (1.0 - scramble * 0.93));
    if(selected) return mix(phosphor*1.2,vec3(.003,.005,.006),ink);
    float energy = (0.012 + seed * 0.01 + pow(level, 1.55) * 1.92 + scramble * 0.18) * flicker;
    vec3 tint = mix(phosphorGlow, phosphor, smoothstep(0.0, 0.76, level));
    // True scene colors preserve hue on lit glyphs while shadows retain a readable phosphor field.
    if (godMode > 0.5) {
      float hue = elapsed * 1.4 + center.x * 7.0 + center.y * 4.5;
      tint = 0.57 + 0.43 * cos(hue + vec3(0.0, 2.0944, 4.1888));
      energy += 0.11;
    }
    tint = mix(tint, alertTint, alert);
    energy += alert * (0.062 + seed * 0.10);
    energy += handoffAmount * seed * 0.25;
    vec3 glyphColor = mix(tint * energy, max(source, vec3(0.0)) * flicker,
      sceneColorMix * smoothstep(0.03, 0.25, level));
    vec3 positive = vec3(0.0015, 0.0023, 0.0031) + glyphColor * ink + phosphor * layers;
    if (heroFace.x > 0.5 || invertMix <= 0.0) return positive;
    vec3 negative = mix(phosphor, vec3(0.00152, 0.00182, 0.00212), ink * mix(0.2, 1.0, localContrast));
    return mix(positive, negative, invertMix);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 pixel = uv * viewportSize;
    vec2 cursor = mousePosition * viewportSize;
    vec2 tail = wakeTail * viewportSize;
    vec2 toTail = tail - cursor;
    float nearest = clamp(dot(pixel - cursor, toTail) / max(dot(toTail, toTail), 1.0), 0.0, 1.0);
    vec2 fromWake = pixel - (cursor + toTail * nearest);
    float speed = length(mouseVelocity);
    float moving = smoothstep(110.0, 1050.0, speed);
    float wakeWidth = mix(16.0, 52.0, moving);
    float wake = (1.0 - smoothstep(0.0, wakeWidth, length(fromWake)))
      * moving * (1.0 - nearest * 0.68) * mousePresence * wakeStrength;
    vec2 bent = pixel + fromWake / max(length(fromWake), 5.0) * wake * 32.0;
    bent -= mouseVelocity / max(speed, 1.0) * wake * 9.0;

    float ring = 0.0;
    if (shockAge < 2.6) {
      vec2 fromHit = pixel - shockOrigin * viewportSize;
      float distanceToHit = length(fromHit);
      float front = distanceToHit - shockAge * 640.0;
      float pulse = exp(-abs(front) * 0.047) * exp(-shockAge * 1.72);
      ring = pulse * cos(front * 0.19);
      bent += fromHit / max(distanceToHit, 1.0) * ring * 25.0;
    }

    bent.y += velocitySmear * 11.0 * sin(uv.x * 20.0);
    vec2 cell = vec2(cellHeight * 0.69, cellHeight * (1.0 + abs(velocitySmear) * .7));
    if (crashHeat > .001) {
      float column = floor(pixel.x / cell.x);
      float run = hashCell(vec2(column,17.));
      float streak = step(.33,run) * crashHeat;
      bent.y = clamp(bent.y + (1. + run*13.) * cell.y * streak * crashPhase, 0., viewportSize.y - 1.);
    }
    float leftDist = length(pixel - leftEye * viewportSize);
    float rightDist = length(pixel - rightEye * viewportSize);
    float blink = max(
      (1.0 - smoothstep(8.0, 25.0, leftDist)) * max(eyeScramble, eyeWink),
      (1.0 - smoothstep(8.0, 25.0, rightDist)) * eyeScramble
    );
    float row = (floor((1.0 - uv.y) * viewportSize.y / cellHeight) + 0.5) * cellHeight / viewportSize.y;
    float alert = step(row, alertAmount);
    float scatter = scrollScramble * smoothstep(0.33, 0.82,
      hashCell(floor(pixel / cell) + floor(elapsed * 18.0)));
    float scramble = max(scatter, max(max(wake, blink), max(alert * 0.58, handoffAmount * 0.69)));
    vec3 color = drawCell(bent, cell, scramble, alert);
    float lens = (1.0 - smoothstep(lensRadius * 0.55, lensRadius, length(pixel - cursor)))
      * mousePresence * lensStrength;
    if (lens > 0.015) {
      vec3 detail = drawCell(bent, cell * 0.54, scramble * 0.5, alert);
      color = mix(color, detail * 1.46 + phosphorGlow * 0.008, lens);
    }

    color += phosphor * max(ring, 0.0) * 0.052;
    vec2 media = uv - projectFrame.xy;
    if (sceneReveal > 0.001 && all(greaterThanEqual(media, vec2(0.0))) &&
        all(lessThanEqual(media, projectFrame.zw))) {
      color = mix(color, texture2D(inputBuffer, uv).rgb, sceneReveal);
    }
    if (fireworksAge < 1.4) {
      vec2 unit = vec2(1.0, viewportSize.y / viewportSize.x);
      for (int burst = 0; burst < 3; burst++) {
        float n = float(burst);
        float age = fireworksAge - n * 0.11;
        if (age > 0.0) {
          vec2 address = floor(pixel / cell);
          vec2 center = (address + 0.5) * cell / viewportSize;
          vec2 origin = vec2(0.34 + n * 0.16, 0.48 + sin(n * 2.5) * 0.16);
          vec2 delta = (center - origin) * unit;
          float angle = atan(delta.y, delta.x);
          float spoke = floor(angle * (4.5 + n));
          float seed = hashCell(vec2(spoke, n + 4.0));
          float radius = sqrt(age) * mix(0.08, 0.23, seed);
          float flare = (1.0 - smoothstep(0.003, 0.025, abs(length(delta) - radius)))
            * smoothstep(0.45, 0.81, hashCell(address + seed))
            * (1.0 - smoothstep(0.42, 1.3, age));
          float index = rampLength + floor(hashCell(address) * codeLength);
          color += mix(phosphor, vec3(1.0, 0.34, 0.67), n * 0.45)
            * flare * glyphInk(index, fract(pixel / cell)) * 2.4;
        }
      }
    }
    if(editStage >= .395 && editStage < 1.) {
      vec3 letters = texture2D(inputBuffer,uv).rgb;
      float mark = smoothstep(.035,.3,letters.b-letters.r*2.);
      color = mix(color,phosphor * (.3+letters.g*1.7),mark);
    }
    color = mix(color, vec3(dot(color,vec3(.4,.42,.18))*2.1,color.r*.06,color.r*.09),step(.001,crashHeat));
    outputColor = vec4(color, 1.0);
  }
`;
