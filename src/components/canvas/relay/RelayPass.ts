import { Pass } from "postprocessing";
import type { WebGLRenderer, WebGLRenderTarget } from "three";
import { relayState } from "@/lib/relayState";

/**
 * Draws the Relay scene with its own camera on top of the current composer
 * buffer (no clear, fresh depth). Costs nothing while the relay is hidden.
 */
export class RelayPass extends Pass {
  constructor() {
    super("RelayPass");
    this.needsSwap = false;
  }

  render(renderer: WebGLRenderer, inputBuffer: WebGLRenderTarget | null) {
    const { scene, camera, visible } = relayState;
    if (!visible || !scene || !camera) return;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : inputBuffer);
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = autoClear;
  }
}
