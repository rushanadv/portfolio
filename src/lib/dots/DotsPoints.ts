import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  NormalBlending,
  PerspectiveCamera,
  Mesh,
  PlaneGeometry,
  Vector4,
  Points,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { dotsConfig } from "./config";
import {
  impactFragmentShader,
  impactVertexShader,
  pointsFragmentShader,
  pointsVertexShader,
} from "./shaders";
import type { TierSpec } from "./tiers";

export class DotsPoints {
  readonly mesh: Points<BufferGeometry, ShaderMaterial>;
  readonly impact: Mesh<PlaneGeometry, ShaderMaterial>;
  private geometry: BufferGeometry;
  private material: ShaderMaterial;
  private bufferSize = new Vector2();
  private spotDisc = new Vector3();
  private pointerWorld = new Vector2();
  private renderMode: "dark" | "light" = "dark";

  constructor(
    tier: TierSpec,
    renderer: WebGLRenderer,
    colTex: DataTexture,
    impactA: Vector4,
    impactB: Vector4,
  ) {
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
      blending: NormalBlending,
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
        uAttractBlend: { value: 0 },
        uPointContrast: { value: tier.id === "high" ? 1 : 0 },
        uBoneMixA: { value: dotsConfig.boneMix },
        uBoneMixB: { value: dotsConfig.boneMix },
        uTone: { value: 0 },
        uSpotDisc: { value: this.spotDisc },
        uPointerWorld: { value: this.pointerWorld },
        uPointerActive: { value: 0 },
        uLens: { value: 0 },
        uTxId: { value: 0 },
        uTxProgress: { value: 0 },
        uTxStrength: { value: 1 },
        uTxSimple: { value: 0 },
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
    this.impact = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: impactVertexShader,
        fragmentShader: impactFragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uImpactA: { value: impactA },
          uImpactB: { value: impactB },
          uView: { value: new Vector2() },
          uSpeed: { value: dotsConfig.shockSpeed },
          uTint: { value: display(0xff764a) },
          uOpacity: { value: 1 },
        },
      }),
    );
    this.impact.frustumCulled = false;
    this.impact.visible = false;
    this.impact.renderOrder = 1;
  }

  setColorTextures(colA: DataTexture, colB: DataTexture = colA) {
    this.material.uniforms.uColTexA.value = colA;
    this.material.uniforms.uColTexB.value = colB;
  }

  /** Track dark vs light mode (both use crisp NormalBlending to prevent additive white blowout). */
  setRenderMode(mode: "dark" | "light") {
    if (this.renderMode === mode) return;
    this.renderMode = mode;
    if (this.material.blending !== NormalBlending) {
      this.material.blending = NormalBlending;
      this.material.needsUpdate = true;
    }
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
    spotCx: number;
    spotCy: number;
    spotRadius: number;
    pointerX: number;
    pointerY: number;
    pointerActive: boolean;
    lens: number;
    txId: number;
    txProgress: number;
    txStrength: number;
    txSimple: number;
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
      spotCx,
      spotCy,
      spotRadius,
      pointerX,
      pointerY,
      pointerActive,
      lens,
      txId,
      txProgress,
      txStrength,
      txSimple,
      reducedMotion,
      opacity = 1,
    } = params;

    renderer.getDrawingBufferSize(this.bufferSize);
    const projY = camera.projectionMatrix.elements[5];
    const sizeAdapt = Math.max(0.58, Math.min(1.12, anchorWidth / 6.2));
    this.setRenderMode(tone >= 0.15 ? "light" : "dark");
    this.spotDisc.set(spotCx, spotCy, spotRadius);
    this.pointerWorld.set(pointerX, pointerY);

    const u = this.material.uniforms;
    u.uPosTex.value = posTex;
    u.uVelTex.value = velTex;
    u.uMorph.value = morph;
    u.uPointSize.value = dotsConfig.pointSize * tier.pointScale * sizeAdapt;
    u.uPointScale.value = this.bufferSize.y * projY * 0.5;
    u.uAlphaScale.value = tier.alphaScale;
    u.uAttractBlend.value = attractBlend;
    u.uBoneMixA.value = boneMixA;
    u.uBoneMixB.value = boneMixB;
    u.uTone.value = tone;
    u.uPointerActive.value = pointerActive ? 1 : 0;
    u.uLens.value = lens;
    u.uTxId.value = txId;
    u.uTxProgress.value = txProgress;
    u.uTxStrength.value = txStrength;
    u.uTxSimple.value = txSimple;
    u.uReducedMotion.value = reducedMotion ? 1 : 0;
    u.uReveal.value = reveal;
    u.uOpacity.value = opacity;
  }

  updateImpact(view: Vector2, opacity: number, reducedMotion: boolean) {
    const uniforms = this.impact.material.uniforms;
    const a = uniforms.uImpactA.value.z;
    const b = uniforms.uImpactB.value.z;
    this.impact.visible =
      !reducedMotion && ((a >= 0 && a < 0.62) || (b >= 0 && b < 0.62));
    if (this.impact.visible) {
      uniforms.uView.value.copy(view);
      uniforms.uSpeed.value = dotsConfig.shockSpeed;
      uniforms.uOpacity.value = opacity;
    }
  }

  dispose() {
    this.renderMode = "dark";
    this.spotDisc.set(0, 0, 0);
    this.pointerWorld.set(0, 0);
    this.impact.geometry.dispose();
    this.impact.material.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
