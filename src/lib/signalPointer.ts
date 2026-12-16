import {
  MathUtils,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  Vector4,
  type Camera,
} from "three";

const trailLength = 8;
const halfLife = 0.45;

type PointerFrame = {
  camera: Camera;
  size: { left: number; top: number; width: number; height: number };
};

export function createSignalPointer() {
  const samples = Array.from({ length: trailLength }, () => ({
    position: new Vector3(),
    velocity: new Vector3(),
    strength: 0,
  }));
  const packed = samples.map(() => new Vector4());
  const velocities = samples.map(() => new Vector2());
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const screen = new Vector2();
  const hit = new Vector3();
  const previous = new Vector3();
  const velocity = new Vector3();
  let active = false;
  let head = 0;
  let lastTime = -Infinity;

  function clear() {
    lastTime = -Infinity;
    for (const sample of samples) sample.strength = 0;
  }

  return {
    packed,
    velocities,
    setActive(value: boolean) {
      if (active && !value) clear();
      active = value;
    },
    update(dt: number) {
      let count = 0;
      const decay = 2 ** (-dt / halfLife);
      for (const sample of samples) {
        sample.strength *= decay;
        if (sample.strength < 0.025) {
          sample.strength = 0;
          continue;
        }
        packed[count].set(
          sample.position.x,
          sample.position.y,
          sample.strength,
          0,
        );
        velocities[count].set(sample.velocity.x, sample.velocity.y);
        count++;
      }
      return count;
    },
    listen(frame: () => PointerFrame, curvature: () => number) {
      const fine = matchMedia("(hover: hover) and (pointer: fine)");
      const move = (event: PointerEvent) => {
        if (
          !active ||
          !fine.matches ||
          event.pointerType === "touch" ||
          document.hidden
        )
          return;
        const { camera, size } = frame();
        if (!size.width || !size.height) return;
        const x = (event.clientX - size.left) / size.width - 0.5;
        const y = 0.5 - (event.clientY - size.top) / size.height;
        // The CRT pass samples the warped location, so the ray follows the visible pointer.
        const warp = 1 + (x * x + y * y) * MathUtils.clamp(curvature(), 0, 0.2);
        ray.setFromCamera(screen.set(x * warp * 2, y * warp * 2), camera);
        if (!ray.ray.intersectPlane(plane, hit)) return;
        const dt = (event.timeStamp - lastTime) / 1000;
        lastTime = event.timeStamp;
        if (dt >= 0 && dt < 0.17) {
          velocity.subVectors(hit, previous).divideScalar(Math.max(0.008, dt));
          const speed = velocity.length();
          if (speed > 0.035) {
            const sample = samples[head];
            sample.position.copy(hit);
            sample.velocity.copy(velocity).clampLength(0, 5);
            sample.strength = Math.min(1, speed / 4.5);
            head = (head + 1) % trailLength;
          }
        }
        previous.copy(hit);
      };
      const resetVelocity = () => {
        lastTime = -Infinity;
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("blur", resetVelocity);
      document.addEventListener("visibilitychange", clear);
      fine.addEventListener("change", clear);
      return () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("blur", resetVelocity);
        document.removeEventListener("visibilitychange", clear);
        fine.removeEventListener("change", clear);
        clear();
      };
    },
  };
}
