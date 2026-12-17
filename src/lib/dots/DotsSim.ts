import {
  DataTexture,
  FloatType,
  HalfFloatType,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import {
  GPUComputationRenderer,
  type Variable,
} from "three/examples/jsm/misc/GPUComputationRenderer.js";
import { dotsConfig } from "./config";
import { positionFragmentShader, velocityFragmentShader } from "./shaders";

export interface SimAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SimStepParams {
  dt: number;
  time: number;
  anchorA: SimAnchor;
  anchorB: SimAnchor;
  tiltX: number;
  tiltY: number;
  pointerX: number;
  pointerY: number;
  pointerVx: number;
  pointerVy: number;
  pointerActive: boolean;
  pinMix: number;
  pinSpan: number;
  solidMix: number;
  gridSettle: number;
  shiftX: number;
  shiftY: number;
  ring: number;
  attractX: number;
  attractY: number;
  attract: number;
  scrollVel: number;
  viewHeight: number;
  morph: number;
  lens: number;
  txId: number;
  txProgress: number;
  txVariant: number;
  txSimple: number;
  txAnchorX: number;
  txAnchorY: number;
  reducedMotion: boolean;
}

export class DotsSim {
  readonly size: number;
  readonly count: number;
  private gpu: GPUComputationRenderer;
  private velVar: Variable;
  private posVar: Variable;
  private shockSlot = 0;

  // Pre-allocated uniforms to ensure zero per-frame allocations.
  private uAnchorPosA = new Vector3();
  private uAnchorScaleA = new Vector2(1, 1);
  private uAnchorPosB = new Vector3();
  private uAnchorScaleB = new Vector2(1, 1);
  private uTilt = new Vector2(0, 0);
  private uAnchorShift = new Vector2();
  private uPointer = new Vector2(0, 0);
  private uPointerVel = new Vector2(0, 0);
  private uAttractPos = new Vector2(0, 0);
  private uTxAnchor = new Vector2(0, 0);
  readonly impactA = new Vector4(0, 0, -1, 0);
  readonly impactB = new Vector4(0, 0, -1, 0);

  constructor(
    size: number,
    renderer: WebGLRenderer,
    initialPosData: Float32Array,
    initialAnchor: SimAnchor,
    targetPosTex: DataTexture,
    reducedMotion: boolean,
  ) {
    this.size = size;
    this.count = size * size;
    this.gpu = new GPUComputationRenderer(size, size, renderer);

    const gl = renderer.getContext();
    const supportsFloat = Boolean(gl.getExtension("EXT_color_buffer_float"));
    this.gpu.setDataType(supportsFloat ? FloatType : HalfFloatType);

    const pos0 = this.gpu.createTexture();
    const vel0 = this.gpu.createTexture();
    const posArr = pos0.image.data as Float32Array;
    const velArr = vel0.image.data as Float32Array;

    for (let i = 0; i < this.count; i++) {
      const p4 = i * 4;
      const seed = initialPosData[p4 + 3];
      const tx = initialAnchor.x + initialPosData[p4] * initialAnchor.width;
      const ty =
        initialAnchor.y + initialPosData[p4 + 1] * initialAnchor.height;
      const tz = initialPosData[p4 + 2] * initialAnchor.width;

      if (reducedMotion) {
        posArr[p4] = tx;
        posArr[p4 + 1] = ty;
        posArr[p4 + 2] = tz;
      } else {
        const angle = seed * Math.PI * 2;
        const spread =
          (0.04 + (0.14 * ((i * 7) % 13)) / 13) * initialAnchor.width;
        posArr[p4] = tx + Math.cos(angle) * spread;
        posArr[p4 + 1] = ty + Math.sin(angle) * spread;
        posArr[p4 + 2] = tz + (seed - 0.5) * 0.45;
      }
      posArr[p4 + 3] = seed;

      velArr[p4] = 0;
      velArr[p4 + 1] = 0;
      velArr[p4 + 2] = 0;
      velArr[p4 + 3] = 0;
    }

    this.uAnchorPosA.set(initialAnchor.x, initialAnchor.y, 0);
    this.uAnchorScaleA.set(initialAnchor.width, initialAnchor.height);
    this.uAnchorPosB.set(initialAnchor.x, initialAnchor.y, 0);
    this.uAnchorScaleB.set(initialAnchor.width, initialAnchor.height);

    this.velVar = this.gpu.addVariable(
      "textureVelocity",
      velocityFragmentShader,
      vel0,
    );
    this.posVar = this.gpu.addVariable(
      "texturePosition",
      positionFragmentShader,
      pos0,
    );

    this.gpu.setVariableDependencies(this.velVar, [this.velVar, this.posVar]);
    this.gpu.setVariableDependencies(this.posVar, [this.velVar, this.posVar]);

    this.velVar.material.uniforms = {
      uTargetPosA: { value: targetPosTex },
      uTargetPosB: { value: targetPosTex },
      uMorph: { value: 0 },
      uAnchorPosA: { value: this.uAnchorPosA },
      uAnchorScaleA: { value: this.uAnchorScaleA },
      uAnchorPosB: { value: this.uAnchorPosB },
      uAnchorScaleB: { value: this.uAnchorScaleB },
      uTilt: { value: this.uTilt },
      uAnchorShift: { value: this.uAnchorShift },
      uDt: { value: 0.016 },
      uTime: { value: 0 },
      uSpring: { value: dotsConfig.spring },
      uDamping: { value: dotsConfig.damping },
      uCurlAmp: { value: dotsConfig.curlAmp },
      uCurlFreq: { value: dotsConfig.curlFreq },
      uPointer: { value: this.uPointer },
      uPointerVel: { value: this.uPointerVel },
      uPointerActive: { value: 0 },
      uPinMix: { value: 0 },
      uPinSpan: { value: 1 },
      uSolidMix: { value: 0 },
      uRing: { value: 0 },
      uRepelRadius: { value: 1.2 },
      uRepelForce: { value: dotsConfig.repelForce },
      uSwirlForce: { value: dotsConfig.swirlForce },
      uShock0: { value: this.impactA },
      uShock1: { value: this.impactB },
      uShockSpeed: { value: dotsConfig.shockSpeed },
      uShockWidth: { value: dotsConfig.shockWidth },
      uAttractPos: { value: this.uAttractPos },
      uAttract: { value: 0 },
      uAttractRadius: { value: 5.5 },
      uAttractForce: { value: dotsConfig.attractForce },
      uOrbitForce: { value: dotsConfig.orbitForce },
      uScrollVel: { value: 0 },
      uScrollForce: { value: dotsConfig.scrollForce },
      uLens: { value: 0 },
      uViewHeight: { value: 10 },
      uTxId: { value: 0 },
      uTxProgress: { value: 0 },
      uTxVariant: { value: 0 },
      uTxSimple: { value: 0 },
      uTxAnchor: { value: this.uTxAnchor },
      uReducedMotion: { value: reducedMotion ? 1 : 0 },
    };

    this.posVar.material.uniforms = {
      uTargetPosA: { value: targetPosTex },
      uTargetPosB: { value: targetPosTex },
      uMorph: { value: 0 },
      uAnchorPosA: { value: this.uAnchorPosA },
      uAnchorScaleA: { value: this.uAnchorScaleA },
      uAnchorPosB: { value: this.uAnchorPosB },
      uAnchorScaleB: { value: this.uAnchorScaleB },
      uTilt: { value: this.uTilt },
      uAnchorShift: { value: this.uAnchorShift },
      uDt: { value: 0.016 },
      uGridSettle: { value: 0 },
      uReducedMotion: { value: reducedMotion ? 1 : 0 },
    };

    const err = this.gpu.init();
    if (err) {
      this.dispose();
      throw new Error(`GPUComputationRenderer init failed: ${err}`);
    }
  }

  get positionTexture(): Texture {
    return this.gpu.getCurrentRenderTarget(this.posVar).texture;
  }

  get velocityTexture(): Texture {
    return this.gpu.getCurrentRenderTarget(this.velVar).texture;
  }

  setTargets(posA: DataTexture, posB: DataTexture = posA) {
    this.velVar.material.uniforms.uTargetPosA.value = posA;
    this.velVar.material.uniforms.uTargetPosB.value = posB;
    this.posVar.material.uniforms.uTargetPosA.value = posA;
    this.posVar.material.uniforms.uTargetPosB.value = posB;
  }

  triggerShockwave(
    worldX: number,
    worldY: number,
    strength = dotsConfig.shockStrength,
  ) {
    const slot = this.shockSlot === 0 ? this.impactA : this.impactB;
    slot.set(worldX, worldY, 0, strength);
    this.shockSlot = 1 - this.shockSlot;
  }

  step(params: SimStepParams) {
    const dt = Math.min(params.dt, 0.033);
    if (dt <= 0) return;

    this.uAnchorPosA.set(params.anchorA.x, params.anchorA.y, 0);
    this.uAnchorScaleA.set(params.anchorA.width, params.anchorA.height);
    this.uAnchorPosB.set(params.anchorB.x, params.anchorB.y, 0);
    this.uAnchorScaleB.set(params.anchorB.width, params.anchorB.height);
    this.uTilt.set(params.tiltX, params.tiltY);
    this.uAnchorShift.set(params.shiftX, params.shiftY);
    this.uPointer.set(params.pointerX, params.pointerY);
    this.uPointerVel.set(params.pointerVx, params.pointerVy);
    this.uAttractPos.set(params.attractX, params.attractY);

    if (this.impactA.z >= 0) {
      this.impactA.z += dt;
      if (this.impactA.z > 1.4) this.impactA.z = -1;
    }
    if (this.impactB.z >= 0) {
      this.impactB.z += dt;
      if (this.impactB.z > 1.4) this.impactB.z = -1;
    }

    const vu = this.velVar.material.uniforms;
    vu.uMorph.value = params.morph;
    vu.uDt.value = dt;
    vu.uTime.value = params.time;
    vu.uSpring.value = dotsConfig.spring;
    vu.uDamping.value = dotsConfig.damping;
    vu.uCurlAmp.value = dotsConfig.curlAmp;
    vu.uCurlFreq.value = dotsConfig.curlFreq;
    vu.uPointerActive.value = params.pointerActive ? 1 : 0;
    vu.uPinMix.value = params.pinMix;
    vu.uPinSpan.value = params.pinSpan;
    vu.uSolidMix.value = params.solidMix;
    vu.uRing.value = params.ring;
    vu.uRepelRadius.value = params.viewHeight * dotsConfig.repelRadiusPct;
    vu.uRepelForce.value = dotsConfig.repelForce;
    vu.uSwirlForce.value = dotsConfig.swirlForce;
    vu.uShockSpeed.value = dotsConfig.shockSpeed;
    vu.uShockWidth.value = dotsConfig.shockWidth;
    vu.uAttract.value = params.attract;
    vu.uAttractRadius.value = params.viewHeight * dotsConfig.attractRadiusPct;
    vu.uAttractForce.value = dotsConfig.attractForce;
    vu.uOrbitForce.value = dotsConfig.orbitForce;
    vu.uScrollVel.value = params.scrollVel;
    vu.uScrollForce.value = dotsConfig.scrollForce;
    vu.uLens.value = params.lens;
    vu.uViewHeight.value = params.viewHeight;
    vu.uTxId.value = params.txId;
    vu.uTxProgress.value = params.txProgress;
    vu.uTxVariant.value = params.txVariant;
    vu.uTxSimple.value = params.txSimple;
    this.uTxAnchor.set(params.txAnchorX, params.txAnchorY);
    vu.uReducedMotion.value = params.reducedMotion ? 1 : 0;

    const pu = this.posVar.material.uniforms;
    pu.uMorph.value = params.morph;
    pu.uDt.value = dt;
    pu.uReducedMotion.value = params.reducedMotion ? 1 : 0;
    pu.uGridSettle.value = params.gridSettle;

    this.gpu.compute();
  }

  dispose() {
    this.velVar.material.dispose();
    this.posVar.material.dispose();
    this.gpu.dispose();
  }
}
