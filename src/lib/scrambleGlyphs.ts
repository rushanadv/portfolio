const glyphs = "#%/01<>+=*";

export function scrambleGlyphs(text: string, step: number, progress: number) {
  return Array.from(text, (char, index) =>
    char === " " || index < progress * text.length
      ? char
      : glyphs[(index * 3 + step) % glyphs.length],
  ).join("");
}
