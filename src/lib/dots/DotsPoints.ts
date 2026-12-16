import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  NormalBlending,
  PerspectiveCamera,
  Points,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderer,
} from "three";
import { dotsConfig } from "./config";
import { pointsFragmentShader, pointsVertexShader } from "./shaders";
import type { TierSpec } from "./tiers";

export class DotsPoints {
  readonly mesh: Points<BufferGeometry, ShaderMaterial>;
  private geometry: BufferGeometry;
  private material: ShaderMaterial;
  private bufferSize = new Vector2();

  constructor(tier: TierSpec, renderer: WebGLRenderer, colTex: DataTexture) {
    const { size, count } = tier;
    this.geometry = new BufferGeometry();

    const positions = new Float32Array(count * 3);
    const simUvs = new Float32Array(count * 2);

    let ptr = 0;
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;
        simUvs[ptr++] = u;
        simUvs[ptr++] = v;
      }
    }

    this.geometry.setAttribute("position", new BufferAttribute(positions, 3));
    this.geometry.setAttribute("aSimUv", new BufferAttribute(simUvs, 2));

    const gl = renderer.getContext();
    const pointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as
      Float32Array | number[];
    const maxPointSize = Math.min(pointRange?.[1] ?? 64, 48);

    const display = (hex: number) => new Color(hex).convertLinearToSRGB();

    this.material = new ShaderMaterial({
      vertexShader: pointsVertexShader,
      fragmentShader: pointsFragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      uniforms: {
        uPosTex: { value: null },
        uVelTex: { value: null },
        uColTexA: { value: colTex },
        uColTexB: { value: colTex },
        uMorph: { value: 0 },
        uPointSize: { value: dotsConfig.pointSize * tier.pointScale },
        uPointScale: { value: 1 },
        uMaxPointSize: { value: maxPointSize },
        uAlphaScale: { value: tier.alphaScale },
        uBoneMixA: { value: dotsConfig.boneMix },
        uBoneMixB: { value: dotsConfig.boneMix },
        uTone: { value: 0 },
        uReducedMotion: { value: 0 },
        uReveal: { value: 0 },
        uOpacity: { value: 1 },
        uBone: { value: display(0xece9e2) },
        uInk: { value: display(0x0b0b0c) },
        uAccent: { value: display(0xff4f1f) },
      },
    });

    this.mesh = new Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  setColorTextures(colA: DataTexture, colB: DataTexture = colA) {
    this.material.uniforms.uColTexA.value = colA;
    this.material.uniforms.uColTexB.value = colB;
  }

  update(params: {
    renderer: WebGLRenderer;
    camera: PerspectiveCamera;
    posTex: Texture;
    velTex: Texture;
    tier: TierSpec;
    morph: number;
    reveal: number;
    anchorWidth: number;
    attractBlend: number;
    boneMixA: number;
    boneMixB: number;
    tone: number;
    reducedMotion: boolean;
    opacity?: number;
  }) {
    const {
      renderer,
      camera,
      posTex,
      velTex,
      tier,
      morph,
      reveal,
      anchorWidth,
      attractBlend,
      boneMixA,
      boneMixB,
      tone,
      reducedMotion,
      opacity = 1,
    } = params;

    renderer.getDrawingBufferSize(this.bufferSize);
    const projY = camera.projectionMatrix.elements[5];
    const sizeAdapt = Math.max(0.58, Math.min(1.12, anchorWidth / 6.2));
    const attractAlpha = 1 - attractBlend * 0.55;

    this.material.blending = tone >= 0.45 ? NormalBlending : AdditiveBlending;

    const u = this.material.uniforms;
    u.uPosTex.value = posTex;
    u.uVelTex.value = velTex;
    u.uMorph.value = morph;
    u.uPointSize.value = dotsConfig.pointSize * tier.pointScale * sizeAdapt;
    u.uPointScale.value = this.bufferSize.y * projY * 0.5;
    u.uAlphaScale.value = tier.alphaScale * attractAlpha;
    u.uBoneMixA.value = boneMixA;
    u.uBoneMixB.value = boneMixB;
    u.uTone.value = tone;
    u.uReducedMotion.value = reducedMotion ? 1 : 0;
    u.uReveal.value = reveal;
    u.uOpacity.value = opacity;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
