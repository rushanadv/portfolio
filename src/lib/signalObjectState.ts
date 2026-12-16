import { MathUtils, Matrix4, Vector3, type Camera } from "three";
import { sampleSignalSurface } from "./signalShapes";

export type SignalSection = "about" | "work" | "experience" | "contact";
export type SignalShapePoint = { u: number; v: number };

export const signalObjectState = {
  visible: false,
  interactive: false,
  opacity: 0,
  section: null as SignalSection | null,
  rotationY: 0,
  scale: 0,
  position: new Vector3(),
  matrix: new Matrix4(),
  camera: null as Camera | null,
  viewport: null as {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null,
  anchor: null as DOMRect | null,
  curvature: 0,
  cardOpen: false,
  hotspotHover: false,
  pulse: null as ((x: number, y: number) => void) | null,
};

const listeners = new Set<() => void>();
const world = new Vector3();
const normal = new Vector3();
const view = new Vector3();
const cameraPosition = new Vector3();

export function subscribeSignalObject(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSignalObjectSection(
  section: SignalSection | null,
  interactive = false,
) {
  if (
    signalObjectState.section === section &&
    signalObjectState.interactive === interactive
  )
    return;
  signalObjectState.section = section;
  signalObjectState.interactive = interactive;
  for (const listener of listeners) listener();
}

export function projectSignalHotspot(
  section: SignalSection,
  point: SignalShapePoint,
  target: { x: number; y: number; facing: number },
) {
  const { camera, viewport, matrix, curvature } = signalObjectState;
  if (!camera || !viewport) return false;
  sampleSignalSurface(section, point.u, point.v, world, normal);
  world.applyMatrix4(matrix);
  normal.transformDirection(matrix);
  cameraPosition.setFromMatrixPosition(camera.matrixWorld);
  target.facing = normal.dot(view.copy(cameraPosition).sub(world).normalize());
  view.copy(world).project(camera);
  if (view.z < -1 || view.z > 1) return false;

  // The CRT maps displayed UVs to warped source UVs. Invert that radial factor.
  const strength = MathUtils.clamp(curvature, 0, 0.2) * 0.25;
  const radiusSq = view.x * view.x + view.y * view.y;
  let inverse = 1;
  for (let i = 0; i < 4; i++)
    inverse = 1 / (1 + strength * radiusSq * inverse * inverse);
  target.x = viewport.left + (view.x * inverse * 0.5 + 0.5) * viewport.width;
  target.y = viewport.top + (0.5 - view.y * inverse * 0.5) * viewport.height;
  return true;
}
