export function RevealTitle({
  children,
  as: Heading = "h2",
  ...props
}: {
  children: string;
  id?: string;
  as?: "h2" | "h3";
}) {
  return (
    <Heading {...props} data-reveal-title="" data-decrypt={children}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, i) => (
          <span className="title-word" key={i}>
            {i > 0 && " "}
            {Array.from(word, (letter, index) => (
              <span className="title-letter" key={index}>
                {letter}
              </span>
            ))}
          </span>
        ))}
      </span>
    </Heading>
  );
}
