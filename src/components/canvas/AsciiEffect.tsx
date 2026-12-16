"use client";

import { heroFaceMotion } from "@/lib/heroFaceMotion";
import { scrollSignal } from "@/lib/lenis";
import { destructSignal } from "@/lib/selfDestruct";
import { crashEscalation } from "@/lib/crashSignal";
import { editProgress } from "@/lib/selectCutPaste";
import { portraitTransition } from "@/lib/portraitTransition";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BlendFunction,
  Effect,
  EffectAttribute,
  EffectComposer,
  EffectPass,
  RenderPass,
} from "postprocessing";
import {
  Color,
  HalfFloatType,
  MathUtils,
  Uniform,
  UnsignedByteType,
  Vector2,
  Vector4,
  type Texture,
} from "three";
import {
  createAsciiControls,
  createAsciiQualityMonitor,
  defaultAsciiCharset,
  type AsciiControls,
} from "@/lib/asciiControls";
import { acquireGlyphAtlas } from "@/lib/glyphAtlas";
import { terrainSignal } from "@/lib/terrainSignal";
import { themes, type Theme } from "@/lib/themes";
import { asciiEffectFragment } from "@/shaders/ascii";
import { asciiCrtFragment } from "@/shaders/asciiCrt";
import { terminalSignal } from "@/lib/terminalSignal";
import { useSiteStore } from "@/store/useSiteStore";
import { RelayPass } from "./relay/RelayPass";

export { createAsciiControls, type AsciiControls } from "@/lib/asciiControls";

const clamp01 = (value: number) => MathUtils.clamp(value, 0, 1);

export type AsciiQuality = "full" | "reduced";

interface AsciiSceneSignal {
  hover: number;
  handoff: number;
  alert: number;
  tear: number;
  screenX: number;
  screenY: number;
  blackout: number;
}

interface AsciiEyes {
  left: Vector2;
  right: Vector2;
  scramble: number;
  wink: number;
}

export interface AsciiProjectSignal {
  frame: Vector4;
  reveal: number;
  scramble: number;
  wipe: number;
  cellSize?: number;
  theme?: Theme;
}

export interface AsciiEffectProps {
  /** Glyph height in CSS pixels. */
  cellSize?: number;
  charset?: string;
  colorMix?: number;
  /** Cursor-lens radius in CSS pixels. */
  lensRadius?: number;
  /** When supplied, this object controls the tunable values in place of individual props. */
  controls?: AsciiControls;
  /** Return scroll velocity in CSS pixels per second. Native scrolling is observed by default. */
  getScrollVelocity?: () => number;
  enableBloom?: boolean;
  adaptQuality?: boolean;
  onQualityChange?: (quality: AsciiQuality) => void;
  sceneSignal?: AsciiSceneSignal;
  eyes?: AsciiEyes;
  onFirstFrame?: () => void;
  project?: AsciiProjectSignal;
  frameCapture?: { request?: (canvas: HTMLCanvasElement) => void };
}

function createUniforms() {
  const viewportSize = new Uniform(new Vector2(1, 1));
  const elapsed = new Uniform(0);
  return {
    ascii: {
      viewportSize,
      elapsed,
      heroFace: new Uniform(new Vector4()),
      heroDetail: new Uniform(new Vector4()),
      heroCursor: new Uniform(new Vector2()),
      heroTime: new Uniform(0),
      heroBreathSpeed: new Uniform(0),
      heroSweep: new Uniform(-1),
      glyphAtlas: new Uniform<Texture | null>(null),
      atlasGrid: new Uniform(new Vector2(1, 1)),
      atlasInset: new Uniform(new Vector2()),
      rampLength: new Uniform(1),
      codeLength: new Uniform(1),
      phosphor: new Uniform(new Color(themes.ice.phosphor)),
      phosphorGlow: new Uniform(new Color(themes.ice.glow)),
      cellHeight: new Uniform(12),
      editStage: new Uniform(0),
      velocitySmear: new Uniform(0),
      crashHeat: new Uniform(0),
      crashPhase: new Uniform(0),
      supersample: new Uniform(1),
      sceneColorMix: new Uniform(0),
      lensRadius: new Uniform(108),
      lensStrength: new Uniform(0.8),
      wakeStrength: new Uniform(0.8),
      mousePosition: new Uniform(new Vector2(0.5, 0.5)),
      mouseVelocity: new Uniform(new Vector2()),
      mousePresence: new Uniform(0),
      wakeTail: new Uniform(new Vector2(0.5, 0.5)),
      shockOrigin: new Uniform(new Vector2(0.5, 0.5)),
      shockAge: new Uniform(3),
      leftEye: new Uniform(new Vector2(-1, -1)),
      rightEye: new Uniform(new Vector2(-1, -1)),
      eyeScramble: new Uniform(0),
      eyeWink: new Uniform(0),
      godMode: new Uniform(0),
      fireworksAge: new Uniform(2),
      sceneReveal: new Uniform(0),
      projectFrame: new Uniform(new Vector4()),
      scrollScramble: new Uniform(0),
      alertAmount: new Uniform(0),
      alertTint: new Uniform(new Color("#ff2e88")),
      handoffAmount: new Uniform(0),
    },
    crt: {
      viewportSize,
      elapsed,
      scrollSpeed: new Uniform(0),
      bloomStrength: new Uniform(0.38),
      curvature: new Uniform(0.065),
      scanlines: new Uniform(0.12),
      rgbSplit: new Uniform(1),
      tearAmount: new Uniform(0),
      crashHeat: new Uniform(0),
      crashPhase: new Uniform(0),
      rewindAmount: new Uniform(0),
      screenScale: new Uniform(new Vector2(1, 1)),
      blackLevel: new Uniform(0),
    },
  };
}

export function AsciiEffect({
  cellSize = 12,
  charset = defaultAsciiCharset,
  colorMix = 0,
  lensRadius = 108,
  controls,
  getScrollVelocity,
  enableBloom = true,
  adaptQuality = true,
  onQualityChange,
  sceneSignal,
  eyes,
  onFirstFrame,
  project,
  frameCapture,
}: AsciiEffectProps) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const setDpr = useThree((state) => state.setDpr);
  const get = useThree((state) => state.get);
  const { width, height } = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  const palette = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(themes).map(([key, value]) => [
          key,
          [new Color(value.phosphor), new Color(value.glow)] as const,
        ]),
      ) as Record<Theme, readonly [Color, Color]>,
    [],
  );
  const rendered = useRef(false);
  const composer = useRef<EffectComposer | null>(null);
  const quality = useRef<AsciiQuality>("full");
  const measureQuality = useMemo(createAsciiQualityMonitor, []);
  const uniforms = useMemo(createUniforms, []);
  const settings = useMemo(
    () => controls ?? createAsciiControls({ cellSize, colorMix, lensRadius }),
    [cellSize, colorMix, controls, lensRadius],
  );
  const pointer = useMemo(
    () => ({
      position: new Vector2(0.5, 0.5),
      velocity: new Vector2(),
      inside: false,
    }),
    [],
  );
  const pulse = useRef(settings.pulse);
  const nativeScroll = useRef(0);
  const theme = useSiteStore((state) => state.theme);
  const { ascii, crt } = uniforms;

  useLayoutEffect(() => {
    const originalDpr = gl.getPixelRatio();
    const originalAutoClear = gl.autoClear;
    const pipeline = new EffectComposer(gl, {
      frameBufferType: gl.extensions.has("EXT_color_buffer_float")
        ? HalfFloatType
        : UnsignedByteType,
    });
    const asciiPass = new Effect("SignalASCII", asciiEffectFragment, {
      blendFunction: BlendFunction.SET,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map(Object.entries(ascii)),
    });
    const crtPass = new Effect("SignalASCII_CRT", asciiCrtFragment, {
      blendFunction: BlendFunction.SET,
      uniforms: new Map(Object.entries(crt)),
    });

    pipeline.addPass(new RenderPass(scene, camera));
    pipeline.addPass(new EffectPass(camera, asciiPass));
    // v3: the Relay sculpture draws sharp (not ASCII cells) on top of the ASCII
    // image, but still under the CRT pass so it gets the same curvature and scanlines.
    pipeline.addPass(new RelayPass());
    pipeline.addPass(new EffectPass(camera, crtPass));
    composer.current = pipeline;

    return () => {
      composer.current = null;
      pipeline.dispose();
      gl.autoClear = originalAutoClear;
      if (get().viewport.dpr !== originalDpr) setDpr(originalDpr);
    };
  }, [ascii, camera, crt, get, gl, scene, setDpr]);

  useLayoutEffect(() => {
    const cap = quality.current === "reduced" ? 1 : 1.5;
    if (dpr > cap) {
      setDpr(cap);
      return;
    }
    ascii.viewportSize.value.set(Math.max(width, 1), Math.max(height, 1));
    if (width && height) composer.current?.setSize(width, height, false);
  }, [ascii, camera, dpr, height, setDpr, width]);

  useLayoutEffect(() => {
    const { atlas, release } = acquireGlyphAtlas(charset);
    ascii.glyphAtlas.value = atlas.texture;
    ascii.atlasGrid.value.copy(atlas.grid);
    ascii.atlasInset.value.copy(atlas.inset);
    ascii.rampLength.value = atlas.rampLength;
    ascii.codeLength.value = atlas.codeLength;
    return release;
  }, [ascii, charset]);

  useLayoutEffect(() => {
    ascii.phosphor.value.set(themes[theme].phosphor);
    ascii.phosphorGlow.value.set(themes[theme].glow);
  }, [ascii, theme]);

  useLayoutEffect(() => {
    const canvas = gl.domElement;
    let eventTime = 0;
    let lastScroll = window.scrollY;
    let scrollTime = performance.now();
    const eventPosition = new Vector2();

    const locate = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x =
        MathUtils.clamp(
          (event.clientX - rect.left) / Math.max(rect.width, 1),
          0,
          1,
        ) - 0.5;
      const y =
        MathUtils.clamp(
          1 - (event.clientY - rect.top) / Math.max(rect.height, 1),
          0,
          1,
        ) - 0.5;
      // Keep lens and shockwave origins under the pointer after the CRT pass warps the image.
      const warp =
        1 + (x * x + y * y) * MathUtils.clamp(settings.curvature, 0, 0.2);
      eventPosition.set(x * warp + 0.5, y * warp + 0.5);
      return rect;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = locate(event);
      const sinceMove = (event.timeStamp - eventTime) / 1000;
      if (pointer.inside && sinceMove < 0.16) {
        const dt = Math.max(0.008, sinceMove);
        pointer.velocity
          .set(
            ((eventPosition.x - pointer.position.x) * rect.width) / dt,
            ((eventPosition.y - pointer.position.y) * rect.height) / dt,
          )
          .clampLength(0, 3300);
      } else {
        pointer.velocity.set(0, 0);
        ascii.mousePosition.value.copy(eventPosition);
        ascii.wakeTail.value.copy(eventPosition);
      }
      pointer.position.copy(eventPosition);
      pointer.inside = true;
      eventTime = event.timeStamp;
    };
    const leave = () => {
      pointer.inside = false;
      pointer.velocity.set(0, 0);
    };
    const hit = (event: MouseEvent) => {
      if (sceneSignal && !portraitTransition.enabled) return;
      locate(event);
      ascii.shockOrigin.value.copy(eventPosition);
      ascii.shockAge.value = 0;
    };
    const scroll = () => {
      const time = performance.now();
      const y = window.scrollY;
      const interval = MathUtils.clamp(time - scrollTime, 7, 64);
      nativeScroll.current = ((y - lastScroll) * 1000) / interval;
      lastScroll = y;
      scrollTime = time;
    };

    canvas.dataset.asciiQuality = quality.current;
    canvas.addEventListener("pointermove", move, { passive: true });
    canvas.addEventListener("pointerleave", leave);
    (sceneSignal ? window : canvas).addEventListener(
      "click",
      hit as EventListener,
    );
    window.addEventListener("blur", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      delete canvas.dataset.asciiQuality;
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      (sceneSignal ? window : canvas).removeEventListener(
        "click",
        hit as EventListener,
      );
      window.removeEventListener("blur", leave);
      window.removeEventListener("scroll", scroll);
    };
  }, [ascii, gl, pointer, sceneSignal, settings]);

  useFrame((state, dt) => {
    if (!composer.current || !width || !height) return;
    const visible = document.visibilityState === "visible";
    if (
      adaptQuality &&
      quality.current === "full" &&
      measureQuality(dt, visible)
    ) {
      quality.current = "reduced";
      gl.domElement.dataset.asciiQuality = quality.current;
      if (state.viewport.dpr > 1) setDpr(1);
      onQualityChange?.(quality.current);
    }
    const reduced = quality.current === "reduced";
    const step = Math.min(dt, 0.1);

    const intro = useSiteStore.getState();
    const safe = Boolean(sceneSignal && intro.noFlash);
    if (sceneSignal && !safe && crashEscalation.freeze) return;
    const heat = sceneSignal && !safe ? crashEscalation.heat : 0;
    ascii.crashHeat.value = crt.crashHeat.value = heat;
    ascii.crashPhase.value = crt.crashPhase.value = crashEscalation.phase;
    const cinematic = sceneSignal && !safe && portraitTransition.enabled;
    const velocity = cinematic ? portraitTransition.velocity : 0;
    const edit = sceneSignal && !safe ? editProgress() : 0;
    ascii.editStage.value = edit;
    ascii.velocitySmear.value = edit > 0 && edit < 1 ? 0 : velocity;
    ascii.elapsed.value +=
      (safe ? 0 : step) *
      (1 +
        Math.abs(velocity) * 1.7 +
        (sceneSignal?.hover ?? 0) * 3.9 +
        (sceneSignal?.alert ?? 0) * 1.3);
    if (edit > 0.001 && edit < 1) ascii.elapsed.value = edit * 12;
    ascii.alertAmount.value = safe ? 0 : (sceneSignal?.alert ?? 0);
    ascii.handoffAmount.value = sceneSignal?.handoff ?? 0;
    if (eyes) {
      ascii.leftEye.value.copy(eyes.left);
      ascii.rightEye.value.copy(eyes.right);
      ascii.eyeScramble.value = safe ? 0 : eyes.scramble;
      ascii.eyeWink.value = eyes.wink;
    }
    const capture = frameCapture?.request;
    const liveFace = Boolean(
      sceneSignal &&
      !safe &&
      !capture &&
      intro.introState === "live" &&
      scrollSignal.section < 1 &&
      !destructSignal.warning &&
      destructSignal.age < 0,
    );
    const richFace = liveFace && !reduced && enableBloom;
    const config = heroFaceMotion;
    if (liveFace && visible) ascii.heroTime.value += step;
    const faceTime = ascii.heroTime.value;
    const cycle = faceTime % config.sweepPeriod;
    ascii.heroSweep.value =
      richFace && cycle < config.sweepDuration && faceTime >= config.sweepPeriod
        ? cycle / config.sweepDuration
        : -1;
    ascii.heroBreathSpeed.value = config.breathSpeed;
    ascii.heroFace.value.set(
      Number(liveFace),
      config.parallaxCells,
      config.breathDensity,
      richFace && edit < 0.395
        ? config.scrollDissolve * MathUtils.smoothstep(edit, 0.05, 0.395)
        : 0,
    );
    ascii.heroDetail.value.set(
      richFace ? config.cursorLight : 0,
      richFace ? config.farField : 0,
      richFace ? config.foreground : 0,
      richFace ? config.sweepStrength : 0,
    );
    const follow = 1 - Math.exp(-config.damping * step);
    ascii.heroCursor.value.x = MathUtils.lerp(
      ascii.heroCursor.value.x,
      (pointer.position.x - 0.5) * 2 * Number(pointer.inside),
      follow,
    );
    ascii.heroCursor.value.y = MathUtils.lerp(
      ascii.heroCursor.value.y,
      (pointer.position.y - 0.5) * 2 * Number(pointer.inside),
      follow,
    );
    const god = Boolean(
      sceneSignal && !safe && terminalSignal.godMode && !capture,
    );
    ascii.godMode.value = Number(god);
    ascii.fireworksAge.value =
      sceneSignal && !safe && !capture
        ? Math.min(2, performance.now() / 1000 - terminalSignal.fireworksAt)
        : 2;
    ascii.cellHeight.value =
      MathUtils.clamp(
        god ? 4 : (project?.cellSize ?? settings.cellSize),
        4,
        64,
      ) * (reduced ? 1.45 : 1);
    if (project) {
      ascii.projectFrame.value.copy(project.frame);
      ascii.sceneReveal.value = capture || god ? 0 : clamp01(project.reveal);
      ascii.scrollScramble.value = safe ? 0 : project.scramble;
      const [phosphor, glow] = palette[project.theme ?? theme];
      const blend = 1 - Math.exp(-6 * step);
      ascii.phosphor.value.lerp(phosphor, blend);
      ascii.phosphorGlow.value.lerp(glow, blend);
    }
    const terrain = terrainSignal.frame;
    const terrainFrame =
      sceneSignal && intro.terrainActive && terrain.ready && !capture && !god;
    if (terrainFrame) {
      ascii.projectFrame.value.set(
        terrain.left,
        terrain.bottom,
        terrain.width,
        terrain.height,
      );
      // Retain the authored atlas shapes beneath the same ASCII and CRT passes.
      ascii.sceneReveal.value = 0.78;
      ascii.scrollScramble.value = 0;
    }
    ascii.supersample.value = reduced || !enableBloom ? 0 : 1;
    ascii.sceneColorMix.value =
      capture || god
        ? 0
        : clamp01(
            Math.max(
              settings.colorMix,
              project?.cellSize ? 1 : (project?.reveal ?? 0),
            ),
          );
    ascii.lensRadius.value = Math.max(1, settings.lensRadius);
    ascii.lensStrength.value =
      settings.lensRadius <= 0 ? 0 : clamp01(settings.lensStrength);
    ascii.wakeStrength.value = clamp01(settings.wakeStrength);
    ascii.mousePosition.value.lerp(pointer.position, 1 - Math.exp(-30 * step));
    ascii.mouseVelocity.value.lerp(pointer.velocity, 1 - Math.exp(-19 * step));
    ascii.wakeTail.value.lerp(pointer.position, 1 - Math.exp(-6 * step));
    ascii.mousePresence.value = MathUtils.damp(
      ascii.mousePresence.value,
      Number(pointer.inside),
      14,
      step,
    );
    pointer.velocity.multiplyScalar(Math.exp(-9 * step));

    if (pulse.current !== settings.pulse) {
      pulse.current = settings.pulse;
      ascii.shockOrigin.value.set(0.5, 0.5);
      ascii.shockAge.value = 0;
    }
    ascii.shockAge.value = Math.min(3, ascii.shockAge.value + step);

    if (!safe && destructSignal.age >= 3.6 && destructSignal.age <= 5.25) {
      ascii.shockOrigin.value.set(0.5, 0.5);
      ascii.shockAge.value = destructSignal.age - 3.6;
    }

    crt.scrollSpeed.value = MathUtils.damp(
      crt.scrollSpeed.value,
      MathUtils.clamp(
        (getScrollVelocity?.() ?? nativeScroll.current) + velocity * 800,
        -3600,
        3600,
      ),
      16,
      step,
    );
    nativeScroll.current *= Math.exp(-9 * step);
    crt.bloomStrength.value =
      reduced || !enableBloom
        ? 0
        : clamp01(
            settings.bloom +
              (cinematic
                ? Math.sin(Math.PI * portraitTransition.assembly) * 0.32
                : 0),
          );
    crt.curvature.value = MathUtils.clamp(settings.curvature, 0, 0.2);
    crt.scanlines.value = MathUtils.clamp(settings.scanlines, 0, 0.45);
    crt.rgbSplit.value = safe
      ? 0
      : MathUtils.clamp(settings.rgbSplit + destructSignal.shake, 0, 2.5);

    crt.rewindAmount.value = !safe
      ? Math.max(terminalSignal.rewind, destructSignal.rewind)
      : 0;
    crt.tearAmount.value = safe
      ? 0
      : Math.max(
          sceneSignal?.tear ?? 0,
          (project?.wipe ?? 0) * 0.62,
          destructSignal.shake * 0.72,
        );
    crt.screenScale.value.set(
      sceneSignal?.screenX ?? 1,
      sceneSignal?.screenY ?? 1,
    );
    crt.blackLevel.value = sceneSignal?.blackout ?? 0;

    if (visible) {
      composer.current.render(step);
      if (capture && frameCapture) {
        delete frameCapture.request;
        capture(gl.domElement);
      }
      if (!rendered.current) {
        rendered.current = true;
        onFirstFrame?.();
      }
    }
  }, 1);

  return null;
}
