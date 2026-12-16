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
    phantom: false,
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

  function locate(
    { camera, size }: PointerFrame,
    x: number,
    y: number,
    curvature: number,
  ) {
    if (!size.width || !size.height) return null;
    const u = (x - size.left) / size.width - 0.5;
    const v = 0.5 - (y - size.top) / size.height;
    const warp = 1 + (u * u + v * v) * MathUtils.clamp(curvature, 0, 0.2);
    ray.setFromCamera(screen.set(u * warp * 2, v * warp * 2), camera);
    return ray.ray.intersectPlane(plane, hit);
  }

  function push(strength: number, speed?: Vector3, phantom = false) {
    const sample = samples[head];
    sample.position.copy(hit);
    if (speed) sample.velocity.copy(speed).clampLength(0, 5);
    else sample.velocity.set(0, 0, 0);
    sample.strength = strength;
    sample.phantom = phantom;
    head = (head + 1) % trailLength;
  }

  return {
    packed,
    velocities,
    pulse(frame: PointerFrame, x: number, y: number, curvature: number) {
      if (active && locate(frame, x, y, curvature)) push(1);
    },
    phantom(frame: PointerFrame, x: number, y: number, curvature: number) {
      if (active && locate(frame, x, y, curvature)) push(0.25, undefined, true);
    },
    clearPhantom() {
      for (const sample of samples) if (sample.phantom) sample.strength = 0;
    },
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
        if (!locate(frame(), event.clientX, event.clientY, curvature())) return;
        const dt = (event.timeStamp - lastTime) / 1000;
        lastTime = event.timeStamp;
        if (dt >= 0 && dt < 0.17) {
          velocity.subVectors(hit, previous).divideScalar(Math.max(0.008, dt));
          const speed = velocity.length();
          if (speed > 0.035) push(Math.min(1, speed / 4.5), velocity);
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
