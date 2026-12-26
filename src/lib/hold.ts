/** Press and hold, for a mouse and for a finger that may only want to scroll. */
export function watchHold({
  hit,
  start,
  end,
}: {
  hit: (clientX: number, clientY: number) => boolean;
  start: () => void;
  end: () => void;
}) {
  const root = document.documentElement;
  let timer = 0;
  let pressed: { id: number; x: number; y: number } | null = null;
  let holding = false;

  const free = (target: EventTarget | null) =>
    !(target as Element | null)?.closest?.(
      "a, button, input, textarea, label, dialog",
    );
  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.button || !free(event.target)) return;
    if (!hit(event.clientX, event.clientY)) return;
    pressed = { id: event.pointerId, x: event.clientX, y: event.clientY };
    // Before the browser starts selecting text.
    root.classList.add("holding");
    // A finger may only be starting to scroll.
    timer = window.setTimeout(
      () => {
        holding = true;
        start();
      },
      event.pointerType === "mouse" ? 80 : 200,
    );
  };
  const stop = () => {
    clearTimeout(timer);
    pressed = null;
    root.classList.remove("holding");
    if (holding) end();
    holding = false;
  };
  const up = (event: PointerEvent) => {
    if (pressed?.id === event.pointerId) stop();
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && !pressed)
      root.classList.toggle(
        "can-hold",
        free(event.target) && hit(event.clientX, event.clientY),
      );
    if (
      pressed?.id === event.pointerId &&
      !holding &&
      event.pointerType !== "mouse" &&
      Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 10
    )
      stop();
  };
  // A long press on a phone would open the browser's own menu.
  const menu = (event: Event) => {
    if (pressed) event.preventDefault();
  };
  const listeners = [
    ["pointerdown", down],
    ["pointerup", up],
    ["pointercancel", up],
    ["pointermove", move],
    ["contextmenu", menu],
    ["blur", stop],
  ] as [string, EventListener][];
  for (const [name, listener] of listeners)
    window.addEventListener(name, listener);
  return {
    /** Lets go for the visitor, when the object leaves the stage. */
    stop,
    destroy() {
      stop();
      root.classList.remove("can-hold");
      for (const [name, listener] of listeners)
        window.removeEventListener(name, listener);
    },
  };
}
