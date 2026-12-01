export function createDecryptPainter(root: ParentNode) {
  const words = [...root.querySelectorAll<HTMLElement>(".decrypt-token")];
  let previous = -1;

  return (progress: number) => {
    const revealed = Math.round(
      Math.max(0, Math.min(1, progress)) * words.length,
    );
    if (revealed === previous) return;
    words.forEach((word, index) => {
      const next =
        index < revealed ? "clear" : index === revealed ? "edge" : "encoded";
      if (word.dataset.word !== next) word.dataset.word = next;
    });
    previous = revealed;
  };
}
