import type { Group, PerspectiveCamera } from "three";
import { v4Signal } from "@/lib/v4/store";
import { cameraZ, stageFov } from "./stageState";

// Each station is a chapter in the same world. Match focal distance to focal
// length at the station so the viewport-sized DOM anchors retain their scale.
const stations = [
  { x: 0, y: 0, z: 0, fov: 30, push: 0, sweep: 0 },
  { x: 8, y: 1, z: -26, fov: 34, push: 7.6, sweep: -2.0 },
  { x: 15, y: -2, z: -55, fov: 32, push: 6.1, sweep: 2.9 },
  { x: 1, y: 6, z: -78, fov: 28, push: 2.3, sweep: 8.9 },
  { x: -10, y: 1, z: -106, fov: 34, push: 7.1, sweep: 2.2 },
  { x: 9, y: -4, z: -130, fov: 31, push: 5.4, sweep: -3.0 },
  { x: 0, y: 0, z: -158, fov: 36, push: 9.2, sweep: 2.7 },
] as const;

const focusScale = Math.tan((stageFov * Math.PI) / 360) * cameraZ;

function blend(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function ringEnvelope(progress: number) {
  return ease((progress - 0.17) / 0.23) * (1 - ease((progress - 0.61) / 0.27));
}

export function applyCameraRig(
  camera: PerspectiveCamera,
  group: Group,
  sectionIndex: number,
  transitionId: number,
  progress: number,
  reducedMotion: boolean,
  compact: boolean,
) {
  const entering =
    !reducedMotion && transitionId >= 2 && progress > 0.002 && progress < 0.998;
  const active = stations[sectionIndex] ?? stations[0];
  const a = entering ? stations[transitionId - 2] : active;
  const b = entering ? stations[transitionId - 1] : active;
  const t = entering ? ease(progress) : 1;
  const x = reducedMotion ? 0 : blend(a.x, b.x, t);
  const y = reducedMotion ? 0 : blend(a.y, b.y, t);
  const z = reducedMotion ? 0 : blend(a.z, b.z, t);
  const travel = entering ? Math.sin(Math.PI * t) ** 2 : 0;
  const flight = travel * (compact ? 0.54 : 1);
  const fov = reducedMotion ? stageFov : blend(a.fov, b.fov, t) + flight * 9;
  const distance = focusScale / Math.tan((fov * Math.PI) / 360);

  group.position.set(x, y, z);
  camera.position.set(
    x + b.sweep * flight,
    y + Math.sin(t * Math.PI * 2) * flight * 1.45,
    z + distance - b.push * flight,
  );
  v4Signal.guide.x = flight * b.sweep * -2;
  v4Signal.guide.y = Math.sin(t * Math.PI * 2) * flight * -7;
  camera.lookAt(x - b.sweep * flight * 0.06, y, z - flight * 0.85);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
