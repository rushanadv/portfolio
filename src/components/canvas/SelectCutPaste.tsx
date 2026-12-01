import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector2,
} from "three";
import { createGlyphAtlas } from "@/lib/glyphAtlas";
import { editProgress, editSignal } from "@/lib/selectCutPaste";
import { PORTRAIT_CROP, portraitPoint } from "./PortraitMesh";
import type { LoadedAvatar } from "./AvatarAssetLoader";

type Portrait = Extract<LoadedAvatar, { kind: "portrait" }>;

export function SelectCutPaste({
  asset,
  light,
}: {
  asset: Portrait;
  light: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const updateTargets = useRef<(() => void) | null>(null);
  const wasPasting = useRef(false);
  const layout = useRef<{
    words: Text[];
    width: number;
    height: number;
    top: number;
    next: Float32Array;
    chars: Float32Array;
  } | null>(null);
  const geometry = useMemo(() => {
    const origin: number[] = [];
    const seeds: number[] = [];
    const rows = 80;
    const columns = 100;
    const [l, t, r, b] = PORTRAIT_CROP;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const u = l + ((r - l) * (x + 0.5)) / columns;
        const v = t + ((b - t) * (y + 0.5)) / rows;
        const d = asset.sampleDepth?.(u, v) ?? 0.55;
        if (d < 0.085) continue;
        origin.push(...portraitPoint(u, v, d));
        seeds.push(
          (Math.imul(y * columns + x + 17, 2654435761) >>> 0) / 4294967296,
        );
      }
    const g = new InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
        3,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = seeds.length;
    g.setAttribute(
      "origin",
      new InstancedBufferAttribute(new Float32Array(origin), 3),
    );
    g.setAttribute(
      "seed",
      new InstancedBufferAttribute(new Float32Array(seeds), 1),
    );
    g.setAttribute(
      "destination",
      new InstancedBufferAttribute(new Float32Array(seeds.length * 4), 4),
    );
    g.setAttribute(
      "letter",
      new InstancedBufferAttribute(new Float32Array(seeds.length).fill(-1), 1),
    );
    return g;
  }, [asset]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          atlas: { value: null },
          grid: { value: new Vector2() },
          progress: { value: 0 },
          pixel: { value: new Vector2() },
          cursor: { value: new Vector2() },
          start: { value: 0 },
          code: { value: 0 },
        },
        vertexShader: `
      attribute vec3 origin;
      attribute float seed,letter;
      attribute vec4 destination;
      uniform float progress,start,code;
      uniform vec2 pixel,cursor;
      varying vec2 glyph;
      varying float ink, slot, landed;
      void main(){
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(origin,1.);
        vec2 from=clip.xy/max(.01,clip.w);
        float orbit=smoothstep(.395,.52,progress);
        float angle=seed*43.+progress*17.;
        float radius=.13+.19*fract(seed*31.);
        vec2 spiral=vec2(.37+.26*sin(seed*11.+progress*16.), .9-(fract(seed*15.+progress*1.1))*1.8);
        spiral+=vec2(cos(angle)*radius,sin(angle)*radius*.82);
        vec2 delta=spiral-cursor;
        spiral+=normalize(delta+vec2(.0001))*max(0.,.31-length(delta))*.33;
        float when=.76+destination.z*.115;
        float land=smoothstep(when,when+.115,progress);
        float drop=smoothstep(.78,.98,progress);
        landed=step(0.,letter)*land;
        vec2 p=mix(from,spiral,orbit);
        p=mix(p,destination.xy,land*step(0.,letter));
        float size=mix(.8+fract(seed*19.)*.65,destination.w,landed);
        p+=position.xy*pixel*vec2(4.6,6.5)*size*vec2(1.,1.+(1.-land)*orbit*(1.+seed*2.));
        gl_Position=vec4(p,0.,1.);
        glyph=position.xy*.5+.5;
        slot=mix(start+floor(seed*code),max(0.,letter),step(.55,landed));
        ink=(.23+seed*.7)*(1.-mix(drop, smoothstep(.94,1.,land),step(0.,letter)));
      }`,
        fragmentShader: `
      uniform sampler2D atlas;
      uniform vec2 grid;
      varying vec2 glyph;
      varying float ink,slot,landed;
      void main(){
        vec2 cell=vec2(mod(slot,grid.x),floor(slot/grid.x));
        float mark=texture2D(atlas,(cell+vec2(glyph.x,1.-glyph.y))/grid).a;
        if(mark<.2) discard;
        gl_FragColor=vec4(vec3(.11,.79,.94),mark*ink);
      }`,
      }),
    [],
  );
  useEffect(() => {
    const atlas = createGlyphAtlas(
      "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,!?;:’'-/()[]",
    );
    material.uniforms.atlas.value = atlas.texture;
    material.uniforms.grid.value.copy(atlas.grid);
    material.uniforms.start.value = atlas.rampLength;
    material.uniforms.code.value = atlas.codeLength;
    editSignal.supported = true;
    editSignal.count = geometry.instanceCount;
    const words = [
      ...document.querySelectorAll("#about .decrypt-readable"),
    ].flatMap((node) =>
      node.firstChild instanceof Text ? [node.firstChild] : [],
    );
    layout.current = {
      words,
      width: 0,
      height: 0,
      top: Infinity,
      next: geometry.attributes.destination.array as Float32Array,
      chars: geometry.attributes.letter.array as Float32Array,
    };
    const range = document.createRange();
    const update = () => {
      const map = layout.current;
      const block = document.querySelector("#about .decrypt-text");
      if (!map || !block) return;
      const { width, height, top } = block.getBoundingClientRect();
      if (
        map.width === width &&
        map.height === height &&
        Math.abs(map.top - top) < 1
      )
        return;
      Object.assign(map, { width, height, top });
      let index = 0;
      const total = Math.max(
        1,
        map.words.reduce((sum, text) => sum + text.length, 0),
      );
      for (const word of map.words)
        for (
          let i = 0;
          i < word.length && index < map.chars.length;
          i++, index++
        ) {
          range.setStart(word, i);
          range.setEnd(word, i + 1);
          const rect = range.getBoundingClientRect();
          map.next.set(
            [
              ((rect.x + rect.width / 2) / innerWidth) * 2 - 1,
              1 - ((rect.y + rect.height / 2) / innerHeight) * 2,
              index / total,
              Math.max(0.72, rect.height / 15),
            ],
            index * 4,
          );
          map.chars[index] = atlas.characters.indexOf(word.data[i]);
        }
      geometry.attributes.destination.needsUpdate = true;
      geometry.attributes.letter.needsUpdate = true;
    };
    updateTargets.current = update;
    update();
    const listen = () => {
      if (editProgress() > 0.73) update();
    };
    window.addEventListener("scroll", listen, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", listen);
      window.removeEventListener("resize", update);
      updateTargets.current = null;
      atlas.texture.dispose();
      geometry.dispose();
      material.dispose();
      editSignal.supported = false;
      editSignal.count = 0;
    };
  }, [geometry, material]);
  useFrame(({ size, pointer }) => {
    const p = editProgress();
    const pasting = !light && p > 0.73 && p < 1;
    if (pasting && !wasPasting.current) updateTargets.current?.();
    wasPasting.current = pasting;
    if (mesh.current) mesh.current.visible = !light && p >= 0.395 && p < 1;
    material.uniforms.progress.value = p;
    material.uniforms.pixel.value.set(2 / size.width, 2 / size.height);
    material.uniforms.cursor.value.copy(pointer);
  });
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      visible={false}
      frustumCulled={false}
      renderOrder={20}
    />
  );
}
