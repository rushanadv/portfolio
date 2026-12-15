const glyphs = "01#%/░+{}";
const scramble = (word: string, seed: number) =>
  [...word]
    .map((letter, index) =>
      /[\p{L}\p{N}]/u.test(letter)
        ? glyphs[(index * 5 + seed * 3) % glyphs.length]
        : letter,
    )
    .join("");

export function DecryptText({
  text,
  phrases = [],
}: {
  text: string;
  phrases?: string[];
}) {
  const lower = text.toLowerCase();
  const ranges = phrases.flatMap((phrase) => {
    const index = lower.indexOf(phrase.toLowerCase());
    return index < 0 || !phrase ? [] : [[index, index + phrase.length]];
  });

  return (
    <p className="decrypt-text">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {[...text.matchAll(/\S+|\s+/g)].map(([word], index, tokens) => {
          if (!word.trim()) return word;
          const start = tokens[index].index ?? 0;
          const marked = ranges.some(
            ([from, to]) => start < to && start + word.length > from,
          );
          return (
            <span
              className={
                marked ? "decrypt-token decrypt-mark" : "decrypt-token"
              }
              key={index}
            >
              <span className="decrypt-readable">{word}</span>
              <span
                className="decrypt-runes"
                data-runes={scramble(word, index)}
              />
            </span>
          );
        })}
      </span>
    </p>
  );
}
