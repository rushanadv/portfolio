import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Box3,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Matrix4,
  PlaneGeometry,
  Ray,
  Raycaster,
  ShaderMaterial,
  Vector2,
  Vector3,
  type PerspectiveCamera,
  type Texture,
} from "three";
import { defaultAsciiCharset } from "@/lib/asciiControls";
import {
  calendarIndex,
  contributionGlyphs,
  glyphLevel,
  type ContributionCalendar,
} from "@/lib/contributionData";
import { acquireGlyphAtlas } from "@/lib/glyphAtlas";
import { terrainSignal } from "@/lib/terrainSignal";
import {
  terrainFragment,
  terrainLayerStep,
  terrainVertex,
} from "@/shaders/contributionTerrain";
import { useSiteStore } from "@/store/useSiteStore";
import { themes } from "@/lib/themes";

const labels = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const maxLayers = 9;
const distance = 7.3;

export function ContributionTerrain({
  calendar,
}: {
  calendar: ContributionCalendar;
}) {
  const root = useRef<Group>(null);
  const stage = useRef<Group>(null);
  const theme = useSiteStore((state) => state.theme);
  const { days, busiestDay } = calendar;
  const data = useMemo(
    () =>
      days.map((day) => {
        const index = calendarIndex(day.date, days[0].date);
        const level = glyphLevel(day, busiestDay);
        const layers = day.count
          ? Math.ceil(
              Math.sqrt(day.count / (busiestDay?.count || 1)) * maxLayers,
            )
          : 0;
        return {
          index,
          day,
          level,
          layers,
          x: Math.floor(index / 7) - 26,
          y: 3 - (index % 7),
        };
      }),
    [days, busiestDay],
  );
  const uniforms = useMemo(
    () => ({
      uAtlas: { value: null as Texture | null },
      uGrid: { value: new Vector2() },
      uPhosphor: { value: new Color() },
      uProgress: { value: 0 },
      uHovered: { value: -1 },
      uHoverLift: { value: 0 },
      uPulseAge: { value: 1 },
    }),
    [],
  );
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms,
        vertexShader: terrainVertex,
        fragmentShader: terrainFragment,
        side: DoubleSide,
      }),
    [uniforms],
  );
  const { geometry, glyphLevels } = useMemo(() => {
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(0.91, 0.91);
    geometry.setIndex(plane.index);
    geometry.setAttribute("position", plane.getAttribute("position"));
    geometry.setAttribute("uv", plane.getAttribute("uv"));
    const tile: number[] = [];
    const glyph: number[] = [];
    for (const item of data) {
      for (let floor = 0; floor <= item.layers; floor++) {
        tile.push(item.x, item.y, floor, item.index);
        glyph.push(item.level, 0.085 + item.level * 0.24, -1, 0);
        if (floor) {
          tile.push(item.x, item.y, floor, item.index);
          glyph.push(item.level, 0.1 + item.level * 0.24, -1, 1);
        }
      }
      if (item.day.date === busiestDay?.date) {
        for (let spark = 0; spark < 18; spark++) {
          tile.push(item.x, item.y, 1, -2);
          glyph.push(1 + (spark % 5), 0, spark, 0);
        }
      }
    }
    geometry.setAttribute(
      "aTile",
      new InstancedBufferAttribute(new Float32Array(tile), 4),
    );
    geometry.setAttribute(
      "aGlyph",
      new InstancedBufferAttribute(new Float32Array(glyph), 4),
    );
    geometry.instanceCount = tile.length / 4;
    return { geometry, glyphLevels: glyph.filter((_, i) => i % 4 === 0) };
  }, [data, busiestDay]);

  useEffect(() => {
    const { atlas, release } = acquireGlyphAtlas(defaultAsciiCharset);
    const lookup = contributionGlyphs.map((glyph) =>
      atlas.characters.indexOf(glyph),
    );
    const indices = geometry.getAttribute("aGlyph");
    for (let i = 0; i < indices.count; i++)
      indices.setX(i, lookup[glyphLevels[i]]);
    indices.needsUpdate = true;
    uniforms.uAtlas.value = atlas.texture;
    uniforms.uGrid.value.copy(atlas.grid);
    return release;
  }, [geometry, glyphLevels, uniforms]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    uniforms.uPhosphor.value.set(themes[theme].phosphor);
  }, [theme, uniforms]);

  useEffect(
    () => () => {
      if (terrainSignal.tooltip) terrainSignal.tooltip.hidden = true;
      terrainSignal.hovered = -1;
      terrainSignal.frame.ready = false;
    },
    [],
  );

  const cache = useMemo(
    () => ({
      pulse: terrainSignal.pulse,
      frame: null as DOMRect | null,
      canvasPointer: new Vector2(),
      forward: new Vector3(),
      right: new Vector3(),
      up: new Vector3(),
      hit: new Vector3(),
      box: new Box3(),
      inverse: new Matrix4(),
      localRay: new Ray(),
      raycaster: new Raycaster(),
      sampled: {
        x: -1,
        y: -1,
        progress: -1,
        top: -1,
        left: -1,
        width: -1,
        height: -1,
      },
    }),
    [],
  );

  useFrame(({ camera, size }, dt) => {
    const group = root.current;
    const model = stage.current;
    const { plot, tooltip, progress, pointerX, pointerY, pulse } =
      terrainSignal;
    if (!group || !model || !plot || !uniforms.uAtlas.value) return;
    if (terrainSignal.measure || !cache.frame) {
      cache.frame = plot.getBoundingClientRect();
      terrainSignal.measure = false;
    }
    const frame = cache.frame;
    if (!frame.width || !size.height) return;
    const target = terrainSignal.frame;
    target.left = frame.left / size.width;
    target.bottom = 1 - frame.bottom / size.height;
    target.width = frame.width / size.width;
    target.height = frame.height / size.height;
    target.ready = true;
    const move = MathUtils.smoothstep(progress, 0.3, 0.7);
    const dolly = MathUtils.smoothstep(progress, 0.7, 1);
    const unitsPerPixel =
      (2 *
        distance *
        Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov / 2))) /
      size.height;

    camera.getWorldDirection(cache.forward);
    cache.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    cache.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    group.quaternion.copy(camera.quaternion);
    group.position
      .copy(camera.position)
      .addScaledVector(cache.forward, distance)
      .addScaledVector(
        cache.right,
        (frame.left + frame.width / 2 - size.width / 2) * unitsPerPixel,
      )
      .addScaledVector(
        cache.up,
        (size.height / 2 - frame.top - frame.height * (0.49 + move * 0.16)) *
          unitsPerPixel,
      );
    group.scale.setScalar((frame.width * unitsPerPixel) / 58);
    model.rotation.x = -1.01 * move;
    model.rotation.z = -0.085 * move + 0.15 * dolly;
    model.position.x = 1.35 * move - 2.7 * dolly;
    group.updateMatrixWorld(true);

    const old = cache.sampled;
    if (
      old.x !== pointerX ||
      old.y !== pointerY ||
      old.progress !== progress ||
      old.top !== frame.top ||
      old.left !== frame.left ||
      old.width !== frame.width ||
      old.height !== frame.height
    ) {
      old.x = pointerX;
      old.y = pointerY;
      old.progress = progress;
      old.top = frame.top;
      old.left = frame.left;
      old.width = frame.width;
      old.height = frame.height;
      let closest: (typeof data)[number] | undefined;
      let depth = Infinity;
      if (
        pointerX >= frame.left &&
        pointerX <= frame.right &&
        pointerY >= frame.top &&
        pointerY <= frame.bottom
      ) {
        cache.canvasPointer.set(
          (pointerX / size.width) * 2 - 1,
          1 - (pointerY / size.height) * 2,
        );
        cache.raycaster.setFromCamera(cache.canvasPointer, camera);
        cache.localRay
          .copy(cache.raycaster.ray)
          .applyMatrix4(cache.inverse.copy(model.matrixWorld).invert());
        for (const item of data) {
          const wave = MathUtils.smoothstep(
            progress,
            0.3 + ((item.x + 26) / 52) * 0.23,
            0.47 + ((item.x + 26) / 52) * 0.23,
          );
          cache.box.min.set(item.x - 0.48, item.y - 0.48, -0.04);
          cache.box.max.set(
            item.x + 0.48,
            item.y + 0.48,
            item.layers * terrainLayerStep * wave + 0.05,
          );
          if (!cache.localRay.intersectBox(cache.box, cache.hit)) continue;
          const hitDepth = cache.hit.distanceToSquared(cache.localRay.origin);
          if (hitDepth < depth) {
            depth = hitDepth;
            closest = item;
          }
        }
      }
      if (tooltip) {
        tooltip.hidden = !closest;
        if (closest) {
          if (terrainSignal.hovered !== closest.index) {
            const count = closest.day.count;
            tooltip.textContent = `${labels.format(new Date(closest.day.date))} · ${count} contribution${count === 1 ? "" : "s"}`;
          }
          tooltip.style.left = `${MathUtils.clamp(pointerX - frame.left + 12, 8, Math.max(8, frame.width - tooltip.offsetWidth - 8))}px`;
          tooltip.style.top = `${Math.max(6, pointerY - frame.top - 34)}px`;
        }
      }
      terrainSignal.hovered = closest?.index ?? -1;
    }
    uniforms.uProgress.value = progress;
    uniforms.uHovered.value = terrainSignal.hovered;
    uniforms.uHoverLift.value = terrainSignal.hovered < 0 ? 0 : 0.24;
    if (cache.pulse !== pulse) {
      cache.pulse = pulse;
      uniforms.uPulseAge.value = 0;
    }
    uniforms.uPulseAge.value = Math.min(1, uniforms.uPulseAge.value + dt * 1.7);
  });

  return (
    <group ref={root}>
      <group ref={stage}>
        <mesh geometry={geometry} material={material} frustumCulled={false} />
      </group>
    </group>
  );
}
