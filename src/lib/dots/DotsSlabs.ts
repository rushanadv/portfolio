import {
  BoxGeometry,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector2,
  type Texture,
} from "three";
import { dotsConfig } from "./config";
import { pinGridSide } from "./pinPortrait";
import { slabFragmentShader, slabVertexShader } from "./slabShaders";

export class DotsSlabs {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly count: number;
  private readonly side: number;

  constructor(simSize: number, portrait: Texture) {
    this.side = pinGridSide(simSize ** 2);
    this.count = this.side ** 2;

    const box = new BoxGeometry(1, 1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(box.index);
    for (const name of ["position", "normal", "uv"])
      geometry.setAttribute(name, box.getAttribute(name));
    geometry.instanceCount = this.count;
    box.dispose();

    const material = new ShaderMaterial({
      vertexShader: slabVertexShader,
      fragmentShader: slabFragmentShader,
      transparent: true,
      depthWrite: true,
      toneMapped: false,
      uniforms: {
        uPosTex: { value: null },
        uVelTex: { value: null },
        uPortraitTex: { value: portrait },
        uSimSize: { value: simSize },
        uGridSide: { value: this.side },
        uPitch: { value: 0 },
        uDepth: { value: 1 },
        uWidth: { value: 0.88 },
        uDotSpacing: { value: 3 },
        uTilt: { value: new Vector2() },
        uAlpha: { value: 0 },
        uTone: { value: 0 },
      },
    });

    this.mesh = new Mesh(geometry, material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }

  update(
    position: Texture,
    velocity: Texture,
    portrait: Texture,
    width: number,
    tiltX: number,
    tiltY: number,
    opacity: number,
    dpr: number,
    tone: number,
  ) {
    this.mesh.visible = opacity > 0.01;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms;
    u.uPosTex.value = position;
    u.uVelTex.value = velocity;
    u.uPortraitTex.value = portrait;
    u.uPitch.value = width / this.side;
    u.uWidth.value = dotsConfig.pinWidth;
    u.uDepth.value = dotsConfig.pinDepth;
    u.uDotSpacing.value = dotsConfig.pinDotSpacing * dpr;
    u.uTilt.value.set(tiltX, tiltY);
    u.uAlpha.value = opacity;
    u.uTone.value = tone;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
