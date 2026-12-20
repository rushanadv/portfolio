import { portraitTransition } from "@/lib/portraitTransition";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  MathUtils,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector4,
  Vector2,
  VideoTexture,
  type Mesh,
  type Texture,
} from "three";
import { features } from "@/lib/features";
import { projectCover } from "@/lib/projectMedia";
import { projectFrame, workSignal } from "@/lib/workSignal";
import { projectFragment, projectVertex } from "@/shaders/projectMedia";
import { site } from "@/content/site";
import { useSiteStore } from "@/store/useSiteStore";
import type { AsciiProjectSignal } from "./AsciiEffect";

export function ProjectWorld({ display }: { display: AsciiProjectSignal }) {
  const mesh = useRef<Mesh>(null);
  const images = useRef(new Map<number, Texture>());
  const videos = useRef(
    new Map<string, { element: HTMLVideoElement; texture: VideoTexture }>(),
  );
  const current = useRef<HTMLVideoElement | null>(null);
  const index = useRef(-1);
  const uniforms = useMemo(
    () => ({
      frame: { value: new Vector4() },
      media: { value: null as Texture | null },
      mediaAspect: { value: 1 },
      frameAspect: { value: 1 },
      strength: { value: 0 },
      wipe: { value: 0 },
      tilt: { value: new Vector2() },
      elapsed: { value: 0 },
    }),
    [],
  );
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms,
        vertexShader: projectVertex,
        fragmentShader: projectFragment,
        depthTest: false,
        depthWrite: false,
      }),
    [uniforms],
  );
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    let active = true;
    const textures = images.current;
    const videoCache = videos.current;
    if (!features.workDeck) {
      const loader = new TextureLoader();
      site.projects.forEach((project, i) =>
        loader.load(
          projectCover(project, i),
          (texture) => {
            if (!active) {
              texture.dispose();
              return;
            }
            texture.colorSpace = SRGBColorSpace;
            textures.set(i, texture);
          },
          undefined,
          () => {},
        ),
      );
    }
    const pause = () => {
      if (document.hidden) {
        current.current?.pause();
        current.current = null;
      }
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", pause);
      textures.forEach((texture) => texture.dispose());
      textures.clear();
      videoCache.forEach(({ element, texture }) => {
        element.pause();
        element.removeAttribute("src");
        element.load();
        texture.dispose();
      });
      videoCache.clear();
    };
  }, []);

  function getVideo(url: string) {
    const existing = videos.current.get(url);
    if (existing) return existing;
    const element = document.createElement("video");
    element.crossOrigin = "anonymous";
    element.muted = true;
    element.playsInline = true;
    element.loop = true;
    element.preload = "auto";
    element.src = url;
    const texture = new VideoTexture(element);
    texture.colorSpace = SRGBColorSpace;
    const video = { element, texture };
    videos.current.set(url, video);
    return video;
  }

  useFrame(({ size, clock }, dt) => {
    const live = useSiteStore.getState().introState === "live";
    const next = live ? workSignal.index : -1;
    const project = site.projects[next];
    const step = Math.min(dt, 0.08);
    const held = Boolean(project && next === workSignal.held);
    if (next !== index.current) {
      if (index.current >= 0) display.reveal = 0;
      index.current = next;
    }
    const videoUrl =
      project &&
      (held ? project.previewVideo || project.coverVideo : project.coverVideo);
    const video = videoUrl ? getVideo(videoUrl) : null;
    const nextVideo = video?.element ?? null;
    if (current.current !== nextVideo) {
      current.current?.pause();
      current.current = nextVideo;
      if (nextVideo && !document.hidden) void nextVideo.play().catch(() => {});
    }
    const readyVideo = video && video.element.readyState >= 2;
    const texture = readyVideo ? video.texture : images.current.get(next);
    const active = Boolean(project && texture);
    if (mesh.current) mesh.current.visible = active;
    document.documentElement.toggleAttribute("data-work-webgl", active);
    const target =
      active && held
        ? 0.86
        : active
          ? Math.max(workSignal.lock, next === workSignal.hovered ? 0.96 : 0)
          : 0;
    display.reveal = MathUtils.damp(display.reveal, target, 5.5, step);
    display.theme = project?.accentTheme;
    display.scramble = Math.max(
      Math.min(0.72, Math.abs(workSignal.velocity) / 2700),
      workSignal.wipe * 0.8,
    );
    display.wipe = workSignal.wipe;
    workSignal.velocity = MathUtils.damp(workSignal.velocity, 0, 8, step);
    display.cellSize = held ? 5.3 : undefined;
    workSignal.wipe = MathUtils.damp(workSignal.wipe, 0, 8.3, step);
    if (!active || !texture) return;
    const frame = projectFrame(size.width <= 760 || size.height <= 560);
    display.frame.set(frame[0], frame[1], frame[2], frame[3]);
    uniforms.frame.value.copy(display.frame);
    uniforms.media.value = texture;
    uniforms.mediaAspect.value = readyVideo
      ? video.element.videoWidth / video.element.videoHeight
      : texture.image.width / texture.image.height;
    uniforms.frameAspect.value =
      (frame[2] * size.width) / Math.max(1, frame[3] * size.height);
    uniforms.strength.value = 1;
    const tilt = uniforms.tilt.value;
    const tilting = portraitTransition.enabled && next === workSignal.hovered;
    tilt.x = MathUtils.damp(
      tilt.x,
      tilting ? workSignal.tiltX * 0.022 : 0,
      10,
      step,
    );
    tilt.y = MathUtils.damp(
      tilt.y,
      tilting ? workSignal.tiltY * 0.022 : 0,
      10,
      step,
    );
    uniforms.wipe.value = workSignal.wipe;
    uniforms.elapsed.value = clock.elapsedTime;
  });

  useEffect(
    () => () => document.documentElement.removeAttribute("data-work-webgl"),
    [],
  );

  return (
    <mesh
      material={material}
      ref={mesh}
      frustumCulled={false}
      renderOrder={5}
      visible={false}
    >
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
