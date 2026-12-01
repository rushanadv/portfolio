let layer: HTMLImageElement | undefined;
let cleanupTimer: number | undefined;
export const projectFrameCapture: {
  request?: (source: HTMLCanvasElement) => void;
} = {};

export function finishProjectTransfer() {
  if (cleanupTimer !== undefined) window.clearTimeout(cleanupTimer);
  layer?.remove();
  layer = undefined;
  delete projectFrameCapture.request;
}

export function takeProjectTransfer(slug: string) {
  if (layer?.dataset.slug !== slug) return;
  if (cleanupTimer !== undefined) window.clearTimeout(cleanupTimer);
  const image = layer;
  layer = undefined;
  return image;
}

export function startProjectTransfer(
  slug: string,
  source: HTMLImageElement,
  navigate: () => void,
) {
  finishProjectTransfer();
  const box = source.getBoundingClientRect();
  const image = document.createElement("img");
  image.src = source.currentSrc || source.src;
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  image.className = "project-transfer";
  image.dataset.slug = slug;
  Object.assign(image.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  document.body.append(image);
  layer = image;

  projectFrameCapture.request = (canvas) => {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || layer !== image) return;
    const clip = document.createElement("canvas");
    clip.width = Math.max(1, Math.round(box.width));
    clip.height = Math.max(1, Math.round(box.height));
    const sx = canvas.width / bounds.width;
    const sy = canvas.height / bounds.height;
    try {
      clip
        .getContext("2d")
        ?.drawImage(
          canvas,
          (box.left - bounds.left) * sx,
          (box.top - bounds.top) * sy,
          box.width * sx,
          box.height * sy,
          0,
          0,
          clip.width,
          clip.height,
        );
      image.src = clip.toDataURL("image/webp", 0.88);
    } catch {
      // A cross-origin cover can use its original media for the transition.
    }
  };

  const animation = image.animate(
    [
      {
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      },
      {
        left: "0px",
        top: "0px",
        width: `${innerWidth}px`,
        height: `${innerHeight}px`,
      },
    ],
    { duration: 440, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" },
  );
  cleanupTimer = window.setTimeout(finishProjectTransfer, 5000);
  void animation.finished.then(
    () => {
      if (layer !== image) return;
      window.scrollTo(0, 0);
      navigate();
    },
    () => {},
  );
}
