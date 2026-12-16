import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Points,
  ShaderMaterial,
  Vector2,
} from "three";

const capacity = 768;
const lifetime = 0.9;

const vertexShader = `
  uniform vec2 uViewport;
  uniform float uTime;
  uniform float uDpr;
  attribute vec2 launch;
  varying float vAlpha;

  void main() {
    float age = uTime - position.z;
    vec2 pixel = position.xy + launch * age + vec2(0.0, 135.0 * age * age);
    vec2 screen = pixel / uViewport * 2.0 - 1.0;
    gl_Position = vec4(screen.x, -screen.y, 0.0, 1.0);
    gl_PointSize = 2.2 * uDpr;
    vAlpha = (1.0 - smoothstep(0.12, ${lifetime}, age)) * step(0.0, age);
  }
`;

const fragmentShader = `
  varying float vAlpha;

  void main() {
    float halo = 1.0 - smoothstep(0.1, 0.5, distance(gl_PointCoord, vec2(0.5)));
    gl_FragColor = vec4(1.0, 0.35, 0.16, halo * vAlpha);
  }
`;

export class DotsEmission {
  readonly mesh: Points<BufferGeometry, ShaderMaterial>;
  private readonly positions = new Float32Array(capacity * 3);
  private readonly launch = new Float32Array(capacity * 2);
  private readonly glyph: CanvasRenderingContext2D | null;
  private cursor = 0;
  private expires = 0;

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(this.positions, 3).setUsage(DynamicDrawUsage),
    );
    geometry.setAttribute(
      "launch",
      new BufferAttribute(this.launch, 2).setUsage(DynamicDrawUsage),
    );
    for (let i = 0; i < capacity; i++) this.positions[i * 3 + 2] = -10;
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uViewport: { value: new Vector2() },
        uTime: { value: 0 },
        uDpr: { value: 1 },
      },
    });

    this.mesh = new Points(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 10;

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 28;
    this.glyph = canvas.getContext("2d", { willReadFrequently: true });
    if (this.glyph) {
      this.glyph.font = "bold 23px monospace";
      this.glyph.textAlign = "center";
      this.glyph.textBaseline = "middle";
    }
  }

  emit(character: string, x: number, y: number, time: number) {
    const ctx = this.glyph;
    if (!ctx) return;
    ctx.clearRect(0, 0, 28, 28);
    ctx.fillText(character, 14, 15);
    const glyph = ctx.getImageData(0, 0, 28, 28).data;
    for (let row = 1; row < 28; row += 2) {
      for (let col = 1; col < 28; col += 2) {
        if (glyph[(row * 28 + col) * 4 + 3] < 95) continue;
        const i = this.cursor;
        this.positions[i * 3] = x + col - 14;
        this.positions[i * 3 + 1] = y + row - 14;
        this.positions[i * 3 + 2] = time;
        this.launch[i * 2] = (col - 14) * 3 + (Math.random() - 0.5) * 54;
        this.launch[i * 2 + 1] = -26 - Math.random() * 66;
        this.cursor = (i + 1) % capacity;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.launch.needsUpdate = true;
    this.expires = time + lifetime;
  }

  update(time: number, dpr: number) {
    this.mesh.visible = time < this.expires;
    if (!this.mesh.visible) return;
    const uniforms = this.mesh.material.uniforms;
    uniforms.uTime.value = time;
    uniforms.uDpr.value = dpr;
    uniforms.uViewport.value.set(innerWidth, innerHeight);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
