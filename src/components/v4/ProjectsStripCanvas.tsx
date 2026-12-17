"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Group,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import { getProjectMedia, showcaseProjects } from "@/lib/v4/projectMedia";
import type { DotsTier } from "@/lib/dots/tiers";
import { createProjectPosterTexture } from "@/lib/v4/projectPoster";
import { v4Signal } from "@/lib/v4/store";
import { stageState } from "./stage/stageState";

const STRIP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uPlaneSize;
  uniform vec2 uTargetSize;
  uniform float uWorldX;
  uniform float uOffsetY;
  uniform float uTargetY;
  uniform float uRadius;
  uniform float uBend;
  uniform float uScale;
  uniform float uSkew;
  uniform vec2 uTilt;
  uniform float uExpand;

  void main() {
    vUv = uv;
    vec2 size = mix(uPlaneSize * uScale, uTargetSize, uExpand);
    vec3 local = vec3(position.x * size.x, position.y * size.y, 0.0);
    local.y += (position.x * size.x) * uSkew * (1.0 - uExpand);

    vec2 tilt = uTilt * (1.0 - uExpand);
    float sx = sin(tilt.x), cx = cos(tilt.x);
    float sy = sin(tilt.y), cy = cos(tilt.y);
    local.yz = mat2(cx, sx, -sx, cx) * local.yz;
    local.xz = mat2(cy, -sy, sy, cy) * local.xz;

    float worldX = local.x + mix(uWorldX, 0.0, uExpand);
    float radius = max(5.0, uRadius);
    float angle = worldX / radius;

    float curvedX = sin(angle) * radius;
    float curvedZ = radius * (1.0 - cos(angle));

    float x = mix(worldX, curvedX, uBend * (1.0 - uExpand));
    float z = local.z + mix(0.0, curvedZ, uBend * (1.0 - uExpand));
    float y = local.y + mix(uOffsetY, uTargetY, uExpand);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, z, 1.0);
  }
`;

const STRIP_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform vec2 uMapAspect;
  uniform float uRgbShift;
  uniform float uHover;
  uniform float uDim;
  uniform float uExpand;
  uniform float uOpacity;
  uniform float uReducedMotion;
  uniform vec2 uTargetFit;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 uv = vUv;
    float imgA = max(0.01, uMapAspect.x);
    float boxA = max(0.01, uMapAspect.y);
    vec2 coverScale = vec2(max(1.0, boxA / imgA), max(1.0, imgA / boxA));
    vec2 fitScale = mix(coverScale, 1.0 / uTargetFit, uExpand);
    uv = (vUv - 0.5) * fitScale + 0.5;
    float inside = step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5);

    float edgeX = pow(abs(vUv.x - 0.5) * 2.0, 1.5);
    float shift = (1.0 - uReducedMotion) * (1.0 - uExpand) * edgeX * uRgbShift;
    vec2 uvR = clamp(uv + vec2(shift, 0.0), 0.002, 0.998);
    vec2 uvG = clamp(uv, 0.002, 0.998);
    vec2 uvB = clamp(uv - vec2(shift, 0.0), 0.002, 0.998);

    float r = texture2D(uMap, uvR).r;
    float g = texture2D(uMap, uvG).g;
    float b = texture2D(uMap, uvB).b;
    vec3 col = vec3(r, g, b);

    col = clamp((col - 0.5) * 1.08 + 0.5, 0.0, 1.0);
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float sat = mix(0.84, 1.04, clamp(uHover + uExpand, 0.0, 1.0));
    col = mix(vec3(luma), col, sat);

    vec2 centered = (vUv - 0.5) * 2.0;
    float vig = 1.0 - dot(centered * vec2(0.75, 0.9), centered * vec2(0.75, 0.9)) * 0.22;
    col *= mix(vig, 1.0, uExpand * 0.5);

    float edgeMask = smoothstep(0.62, 1.02, max(abs(centered.x), abs(centered.y))) * (1.0 - uExpand);
    vec2 cell = fract(gl_FragCoord.xy / 4.5) - 0.5;
    float dotScreen = 1.0 - smoothstep(0.18, 0.42, length(cell));
    col *= mix(1.0, mix(0.82, 1.02, dotScreen), edgeMask * 0.34);

    float lumBoost = mix(1.0, 1.09, uHover) * mix(1.0, 0.72, uDim * (1.0 - uHover));
    col *= lumBoost;

    float radius = mix(0.036, 0.0, uExpand);
    float dist = sdRoundBox(vUv - 0.5, vec2(0.5), radius);
    float aa = max(0.0005, fwidth(dist));
    float mask = 1.0 - smoothstep(-aa, aa, dist);
    if (mask < 0.01) discard;

    float border = smoothstep(-0.0055, -0.001, dist) * (1.0 - uExpand);
    vec3 borderCol = mix(
      vec3(0.925, 0.914, 0.886) * 0.32,
      vec3(1.0, 0.31, 0.12),
      uHover
    );
    col = mix(col, borderCol, border * mix(0.35, 0.85, uHover));

    // At the handoff, use the same sRGB contrast and saturation as the DOM banner.
    vec3 linearRgb = vec3(r, g, b);
    vec3 srgb = mix(12.92 * linearRgb, 1.055 * pow(linearRgb, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), linearRgb));
    vec3 graded = (srgb - 0.5) * 1.08 + 0.5;
    graded = mix(vec3(dot(graded, vec3(0.213, 0.715, 0.072))), graded, 1.04);
    col = mix(col, graded, smoothstep(0.45, 1.0, uExpand));
    col = mix(vec3(0.043, 0.043, 0.047), col, inside);

    gl_FragColor = vec4(col, mask * uOpacity);
  }
`;

function createFallbackTexture(): Texture {
  const tex = new Texture();
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function ProjectsStripCanvas({ tier }: { tier: DotsTier }) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const touchPrimary = useMemo(() => matchMedia("(pointer: coarse)"), []);

  const panelsRef = useRef<
    Array<{
      material: ShaderMaterial;
      hoverValue: number;
      tiltX: number;
      tiltY: number;
      mesh: Mesh;
      naturalSize: Vector2 | null;
    }>
  >([]);
  const smoothState = useRef({
    dim: 0,
    velEase: 0,
    projL: new Vector3(),
    projR: new Vector3(),
    projT: new Vector3(),
    projB: new Vector3(),
  });

  const geometry = useMemo(() => {
    const segs = tier === "low" ? 20 : 32;
    return new PlaneGeometry(1, 1, segs, 1);
  }, [tier]);

  useEffect(() => {
    let disposed = false;
    const loader = new TextureLoader();
    const total = showcaseProjects.length;
    const posterRedraws: Array<() => void> = [];

    const maxAniso = Math.min(4, gl.capabilities.getMaxAnisotropy());
    const group = new Group();
    group.renderOrder = 2;

    const panels = showcaseProjects.map((project, index) => {
      const material = new ShaderMaterial({
        vertexShader: STRIP_VERTEX,
        fragmentShader: STRIP_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uMap: { value: createFallbackTexture() },
          uMapAspect: { value: new Vector2(1.6, 1.6) },
          uPlaneSize: { value: new Vector2(7.2, 4.5) },
          uTargetSize: { value: new Vector2(17.15, 10.72) },
          uWorldX: { value: 0 },
          uOffsetY: { value: 0 },
          uTargetY: { value: 0 },
          uTargetFit: { value: new Vector2(1, 1) },
          uRadius: { value: 22 },
          uBend: { value: 1 },
          uScale: { value: 1 },
          uSkew: { value: 0 },
          uTilt: { value: new Vector2() },
          uExpand: { value: 0 },
          uRgbShift: { value: 0 },
          uHover: { value: 0 },
          uDim: { value: 0 },
          uOpacity: { value: 0 },
          uReducedMotion: { value: 0 },
        },
      });

      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 2;
      group.add(mesh);

      const panel = {
        material,
        hoverValue: 0,
        tiltX: 0,
        tiltY: 0,
        mesh,
        naturalSize: null as Vector2 | null,
      };
      const installTexture = (texture: Texture, aspect: number) => {
        (material.uniforms.uMap.value as Texture).dispose();
        material.uniforms.uMap.value = texture;
        material.uniforms.uMapAspect.value.x = aspect;
      };

      const showPoster = () => {
        if (disposed) return;
        const { texture, redraw } = createProjectPosterTexture(
          project,
          index,
          total,
        );
        installTexture(texture, 1.6);
        posterRedraws.push(redraw);
      };

      const src = getProjectMedia(project)?.src;
      if (src) {
        loader.load(
          src,
          (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            texture.colorSpace = SRGBColorSpace;
            texture.minFilter = LinearFilter;
            texture.magFilter = LinearFilter;
            texture.anisotropy = maxAniso;
            texture.generateMipmaps = false;
            texture.needsUpdate = true;
            const image = texture.image as HTMLImageElement;
            panel.naturalSize = new Vector2(
              image.naturalWidth,
              image.naturalHeight,
            );
            installTexture(texture, image.naturalWidth / image.naturalHeight);
          },
          undefined,
          showPoster,
        );
      } else {
        showPoster();
      }

      return panel;
    });
    panelsRef.current = panels;

    scene.add(group);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (disposed) return;
        for (const fn of posterRedraws) fn();
      });
    }

    return () => {
      disposed = true;
      scene.remove(group);
      for (const { material } of panels) {
        (material.uniforms.uMap.value as Texture).dispose();
        material.dispose();
      }
      geometry.dispose();
      panelsRef.current = [];
    };
  }, [geometry, gl, scene]);

  useFrame(({ size }, rawDelta) => {
    const panels = panelsRef.current;
    if (!panels.length) return;

    const dt = Math.min(rawDelta, 0.05);
    const strip = v4Signal.strip;
    const viewW = stageState.view.x;
    const viewH = stageState.view.y;
    const aspect = viewW / Math.max(0.001, viewH);
    const isPhone = aspect < 0.78 || touchPrimary.matches;
    const compactBanner = size.width <= 767;
    const bannerH = viewH * (compactBanner ? 0.44 : 1);

    const panelW = viewW * (isPhone ? 0.79 : 0.59);
    const panelH = panelW / 1.76;
    const gap = isPhone ? panelW * 0.12 : panelW * 0.14;
    const stride = panelW + gap;
    if (strip.stride !== stride) {
      const ratio = stride / strip.stride;
      strip.scrollOffset *= ratio;
      strip.targetOffset *= ratio;
      strip.stride = stride;
    }

    const total = panels.length;
    const calm = strip.reducedMotion ? 1 : 0;

    // Velocity drives bend intensification, RGB edge split, and slight skew (~400ms ease back).
    const motionVelocity = strip.velocity / Math.max(0.001, stride);
    const rawVel = calm ? 0 : Math.min(1, Math.abs(motionVelocity) / 3.6);
    const st = smoothState.current;
    st.velEase +=
      (rawVel - st.velEase) *
      (1 - Math.exp(-dt * (rawVel > st.velEase ? 19 : 12)));
    if (calm || st.velEase < 0.003) st.velEase = 0;
    const response = st.velEase * (isPhone ? 0.62 : 1);
    const signedVel = calm
      ? 0
      : Math.max(-1, Math.min(1, motionVelocity / 3.6));
    const restRadius = isPhone
      ? Math.max(9, viewW * 1.85)
      : Math.max(13, viewW * 0.92);
    const activeRadius = restRadius * (1 - response * 0.37);
    const skewAmount = signedVel * response * 0.069;
    const rgbAmount = response * 0.019;
    const offsetY = isPhone ? viewH * 0.045 : viewH * 0.06;

    const ptr = v4Signal.pointer;
    let nextHover = -1;
    let bestCenterDist = Infinity;
    let closestIndex = 0;

    const expanding = strip.expanding;
    const expandIdx = strip.expandIndex;
    const expandP = strip.expandProgress;

    for (let i = 0; i < total; i++) {
      const panel = panels[i];
      const mat = panel.material;
      const u = mat.uniforms;

      const rawDeltaX = i * stride - strip.scrollOffset;

      const absDist = Math.abs(rawDeltaX);
      if (absDist < bestCenterDist) {
        bestCenterDist = absDist;
        closestIndex = i;
      }

      const isExpandingThis = expanding && i === expandIdx;
      const visibleLimit = viewW * 0.92 + panelW;
      const isVisible = absDist <= visibleLimit || isExpandingThis;

      panel.mesh.visible = isVisible;
      panel.mesh.renderOrder = isExpandingThis ? 10 : 2;
      if (!isVisible) {
        panel.hoverValue = panel.tiltX = panel.tiltY = 0;
        continue;
      }

      let hoverX = 0;
      let hoverY = 0;
      // Compute bent screen-space bounding box for accurate ray-free pointer picking.
      if (!expanding && ptr.active && !isPhone) {
        const radius = activeRadius;
        const leftX = rawDeltaX - panelW * 0.5;
        const rightX = rawDeltaX + panelW * 0.5;
        const angL = leftX / radius;
        const angR = rightX / radius;
        const angC = rawDeltaX / radius;

        st.projL
          .set(Math.sin(angL) * radius, offsetY, radius * (1 - Math.cos(angL)))
          .project(camera);
        st.projR
          .set(Math.sin(angR) * radius, offsetY, radius * (1 - Math.cos(angR)))
          .project(camera);
        st.projT
          .set(
            Math.sin(angC) * radius,
            offsetY + panelH * 0.5,
            radius * (1 - Math.cos(angC)),
          )
          .project(camera);
        st.projB
          .set(
            Math.sin(angC) * radius,
            offsetY - panelH * 0.5,
            radius * (1 - Math.cos(angC)),
          )
          .project(camera);

        if (
          ptr.x >= st.projL.x &&
          ptr.x <= st.projR.x &&
          ptr.y >= st.projB.y &&
          ptr.y <= st.projT.y
        ) {
          nextHover = i;
          hoverX =
            (2 * (ptr.x - st.projL.x)) /
              Math.max(0.001, st.projR.x - st.projL.x) -
            1;
          hoverY =
            (2 * (ptr.y - st.projB.y)) /
              Math.max(0.001, st.projT.y - st.projB.y) -
            1;
        }
      }

      const tiltWeight = !calm && !expanding ? 1 - response : 0;
      const tiltEase = 1 - Math.exp(-dt * 12);
      panel.tiltX += (hoverY * tiltWeight * 0.118 - panel.tiltX) * tiltEase;
      panel.tiltY += (hoverX * tiltWeight * 0.144 - panel.tiltY) * tiltEase;

      const isHighlighted =
        (!isPhone && i === nextHover) ||
        i === strip.focusIndex ||
        (isPhone && i === closestIndex);

      const targetHover = isHighlighted ? 1 : 0;
      panel.hoverValue +=
        (targetHover - panel.hoverValue) * (1 - Math.exp(-dt * 12));

      const scale = 1.0 + panel.hoverValue * 0.03;
      const opacity = expanding
        ? isExpandingThis
          ? 1
          : Math.max(0, 1 - expandP * 2.6)
        : 1;

      u.uPlaneSize.value.set(panelW, panelH);
      u.uTargetSize.value.set(viewW, bannerH);
      u.uTargetY.value = (viewH - bannerH) * 0.5;
      const expand = isExpandingThis ? expandP : 0;
      const width = panelW * scale * (1 - expand) + viewW * expand;
      const height = panelH * scale * (1 - expand) + bannerH * expand;
      const bannerAspect = viewW / bannerH;
      const imageAspect = u.uMapAspect.value.x;
      const nativeWidth = panel.naturalSize
        ? panel.naturalSize.x / size.width
        : 1;
      const nativeHeight = panel.naturalSize
        ? panel.naturalSize.y / (size.height * (compactBanner ? 0.44 : 1))
        : 1;
      u.uTargetFit.value.set(
        Math.min(1, imageAspect / bannerAspect, nativeWidth),
        Math.min(1, bannerAspect / imageAspect, nativeHeight),
      );
      u.uMapAspect.value.y = width / height;
      u.uWorldX.value = rawDeltaX;
      u.uOffsetY.value = offsetY;
      u.uRadius.value = activeRadius;
      u.uBend.value = 1;
      u.uScale.value = scale;
      u.uSkew.value = skewAmount;
      u.uTilt.value.set(calm ? 0 : panel.tiltX, calm ? 0 : panel.tiltY);
      u.uExpand.value = isExpandingThis ? expandP : 0;
      u.uRgbShift.value = rgbAmount;
      u.uHover.value = panel.hoverValue;
      u.uOpacity.value = opacity;
      u.uReducedMotion.value = calm;
    }

    strip.hoverIndex = nextHover;
    strip.activeIndex = closestIndex;

    const anyFocused = (!isPhone && nextHover >= 0) || strip.focusIndex >= 0;
    st.dim += ((anyFocused ? 1 : 0) - st.dim) * (1 - Math.exp(-dt * 10));
    for (let i = 0; i < total; i++) {
      panels[i].material.uniforms.uDim.value = st.dim;
    }
  });

  return null;
}
