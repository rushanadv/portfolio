export type DotsEventName = "formed" | "morph" | "burst";

export interface DotsEventPayloads {
  formed: { id: string };
  morph: { from: string; to: string; t: number; crossesSection: boolean };
  burst: { x: number; y: number; strength: number };
}

type DotsListener<K extends DotsEventName> = (
  payload: DotsEventPayloads[K],
) => void;

export type DotsMorphOptions = {
  duration?: number;
  holdMs?: number;
  cancelOnScroll?: boolean;
};

export interface DotsController {
  listFormations: () => string[];
  morphTo: (id: string, opts?: DotsMorphOptions) => Promise<void>;
  previewMorph: (id: string | null, t: number) => void;
  showText: (text: string, opts?: DotsMorphOptions) => Promise<void>;
  resume: (id?: string) => void;
  emit: (character: string, x: number, y: number) => void;
  burst: (x?: number, y?: number, strength?: number) => void;
  attract: (x?: number, y?: number) => void;
  release: () => void;
  pulse: () => void;
  getState: () => { from: string; to: string; t: number };
}

let controller: DotsController | null = null;
const listeners: { [K in DotsEventName]: Set<DotsListener<K>> } = {
  formed: new Set(),
  morph: new Set(),
  burst: new Set(),
};

export function attachDotsController(next: DotsController | null) {
  controller = next;
}

export function emitDotsEvent<K extends DotsEventName>(
  event: K,
  payload: DotsEventPayloads[K],
) {
  for (const cb of listeners[event]) {
    try {
      cb(payload);
    } catch {}
  }
}

export const dots = {
  morphTo(id: string, opts?: DotsMorphOptions): Promise<void> {
    if (!controller) return Promise.resolve();
    return controller.morphTo(id, opts);
  },

  previewMorph(id: string | null, t = 0) {
    controller?.previewMorph(id, t);
  },

  showText(text: string, opts?: DotsMorphOptions): Promise<void> {
    return controller?.showText(text, opts) ?? Promise.resolve();
  },

  resume(id?: string) {
    controller?.resume(id);
  },

  emit(character: string, x: number, y: number) {
    controller?.emit(character, x, y);
  },

  burst(x?: number, y?: number, strength?: number) {
    controller?.burst(x, y, strength);
  },

  attract(x?: number, y?: number) {
    controller?.attract(x, y);
  },

  release() {
    controller?.release();
  },

  pulse() {
    controller?.pulse();
  },

  on<K extends DotsEventName>(event: K, cb: DotsListener<K>): () => void {
    listeners[event].add(cb);
    return () => {
      listeners[event].delete(cb);
    };
  },

  listFormations() {
    return controller?.listFormations() ?? [];
  },

  getState() {
    return controller?.getState() ?? { from: "portrait", to: "portrait", t: 0 };
  },
};

export function exposeDotsGlobal() {
  if (typeof window !== "undefined") {
    (window as unknown as { dots?: typeof dots }).dots = dots;
  }
}
