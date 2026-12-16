import { PerspectiveCamera, Scene } from "three";

/**
 * Mutable bridge between the Relay sculpture (its own scene + camera, so the
 * hero/terrain camera never moves) and the ASCII composer, which draws the relay
 * between the ASCII pass and the CRT pass.
 */
export const relayState = {
  scene: null as Scene | null,
  camera: null as PerspectiveCamera | null,
  /** True while the relay should be drawn this frame. */
  visible: false,
  /** Current station name, for debugging and later prompts. */
  station: "rest" as string,
  /** Screen-space (CSS px) centre of the sculpture, for DOM effects. */
  centre: { x: 0, y: 0 },
};

export function getRelayStage() {
  if (!relayState.scene) {
    relayState.scene = new Scene();
    relayState.camera = new PerspectiveCamera(35, 1, 0.1, 140);
    relayState.camera.position.set(0, 0, 20);
  }
  return relayState as typeof relayState & {
    scene: Scene;
    camera: PerspectiveCamera;
  };
}
