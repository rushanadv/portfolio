import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { site } from "@/content/site";
import { avatarLuminance } from "./Avatar";
import { asciiFragment, asciiVertex } from "@/shaders/portfolioGlyphs";
import { finishBootAsset } from "@/lib/bootPreload";
import { scrollSignal } from "@/lib/lenis";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";

const characters = "·.:;i+10x%#@";

function makeAtlas() {
  const atlas = document.createElement("canvas");
  const cellWidth = 32;
  atlas.width = cellWidth * characters.length;
  atlas.height = 48;
  const context = atlas.getContext("2d")!;
  context.font = "36px monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "white";
  Array.from(characters, (glyph, index) =>
    context.fillText(glyph, index * cellWidth + cellWidth / 2, 25),
  );
  return new CanvasTexture(atlas);
}

function makeField(light: boolean) {
  const cols = light ? 45 : 85;
  const rows = light ? 34 : 60;
  const count = cols * rows;
  const geometry = new InstancedBufferGeometry();
  const plane = new PlaneGeometry();
  geometry.index = plane.index;
  geometry.attributes = plane.attributes;
  const positions = new Float32Array(count * 2);
  const intensity = new Float32Array(count);
  const seeds = new Float32Array(count);
  for (let index = 0; index < count; index++) {
    const x = ((index % cols) / (cols - 1)) * 2 - 1;
    const y = (Math.floor(index / cols) / (rows - 1)) * 2 - 1;
    positions[index * 2] = x;
    positions[index * 2 + 1] = -y;
    intensity[index] = avatarLuminance(x, y);
    seeds[index] = MathUtils.euclideanModulo(
      Math.sin((index + 1) * 127.1) * 43758.5453,
      1,
    );
  }
  geometry.setAttribute("aCell", new InstancedBufferAttribute(positions, 2));
  geometry.setAttribute("aLight", new InstancedBufferAttribute(intensity, 1));
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
  geometry.instanceCount = count;
  return { geometry, cols, rows };
}

export function PortfolioGlyphField({ light }: { light: boolean }) {
  const renderedFrames = useRef(0);
  const { width, height } = useThree((state) => state.size);
  const { geometry, cols, rows } = useMemo(() => makeField(light), [light]);
  const atlas = useMemo(makeAtlas, []);
  const theme = useSiteStore((state) => state.theme);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: asciiVertex,
        fragmentShader: asciiFragment,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uAtlas: { value: atlas },
          uGlyphCount: { value: characters.length },
          uTime: { value: 0 },
          uScale: { value: [0.5, 0.7] },
          uOffset: { value: [0.44, -0.02] },
          uCellSize: { value: [0.01, 0.02] },
          uPhosphor: { value: new Color(themes.ice.phosphor) },
          uGlow: { value: new Color(themes.ice.glow) },
          uSection: { value: 0 },
          uVelocity: { value: 0 },
          uBoot: { value: 0 },
          uHandoff: { value: 0 },
        },
      }),
    [atlas],
  );

  useEffect(() => {
    const narrow = width <= 760;
    const sx = narrow ? 0.94 : 0.53;
    const sy = Math.min(narrow ? 0.48 : 0.79, (sx * width * 1.12) / height);
    material.uniforms.uScale.value = [sx, sy];
    material.uniforms.uOffset.value = [
      narrow ? 0.01 : 0.43,
      narrow ? 0.2 : -0.015,
    ];
    material.uniforms.uCellSize.value = [(sx * 1.87) / cols, (sy * 1.9) / rows];
  }, [material, width, height, cols, rows]);

  useEffect(() => {
    material.uniforms.uPhosphor.value.set(themes[theme].phosphor);
    material.uniforms.uGlow.value.set(themes[theme].glow);
  }, [material, theme]);

  useEffect(() => {
    if (!site.portraitImage) return;
    const image = new Image();
    const markPortraitFallback = () => finishBootAsset("portrait", "fallback");
    image.onerror = markPortraitFallback;
    image.onload = () => {
      const sampler = document.createElement("canvas");
      sampler.width = cols;
      sampler.height = rows;
      const context = sampler.getContext("2d");
      if (!context) return markPortraitFallback();
      const targetAspect = 0.9;
      const sourceAspect = image.width / image.height;
      const width =
        sourceAspect > targetAspect ? image.height * targetAspect : image.width;
      const height =
        sourceAspect < targetAspect ? image.width / targetAspect : image.height;
      context.drawImage(
        image,
        (image.width - width) / 2,
        (image.height - height) / 2,
        width,
        height,
        0,
        0,
        cols,
        rows,
      );
      let pixels: Uint8ClampedArray;
      try {
        pixels = context.getImageData(0, 0, cols, rows).data;
      } catch {
        return markPortraitFallback();
      }
      const light = geometry.getAttribute("aLight");
      for (let index = 0; index < light.count; index++) {
        const pixel = index * 4;
        const luma =
          (pixels[pixel] * 0.2126 +
            pixels[pixel + 1] * 0.7152 +
            pixels[pixel + 2] * 0.0722) /
          255;
        light.setX(index, luma * (pixels[pixel + 3] / 255));
      }
      light.needsUpdate = true;
      finishBootAsset("portrait");
    };
    image.src = site.portraitImage;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [geometry, cols, rows]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      material.dispose();
      atlas.dispose();
    },
    [material, atlas],
  );

  useFrame(({ clock }, dt) => {
    // The previous frame uploaded the atlas and rendered the field.
    if (renderedFrames.current < 2 && ++renderedFrames.current === 2) {
      finishBootAsset("scene");
    }
    const { uniforms } = material;
    const phase = useSiteStore.getState().introState;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uSection.value = MathUtils.damp(
      uniforms.uSection.value,
      scrollSignal.section,
      7,
      dt,
    );
    uniforms.uVelocity.value = MathUtils.damp(
      uniforms.uVelocity.value,
      scrollSignal.velocity,
      8,
      dt,
    );
    uniforms.uBoot.value = MathUtils.damp(
      uniforms.uBoot.value,
      Number(phase !== "boot"),
      5,
      dt,
    );
    uniforms.uHandoff.value = MathUtils.damp(
      uniforms.uHandoff.value,
      Number(phase === "gate"),
      phase === "gate" ? 6 : 3,
      dt,
    );
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      dispose={null}
    />
  );
}
