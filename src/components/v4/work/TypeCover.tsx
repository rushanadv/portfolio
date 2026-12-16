/** A cover for projects without a screenshot: the title set large on ink. */
export function TypeCover({
  title,
  origin,
  className = "",
}: {
  title: string;
  origin: string;
  className?: string;
}) {
  return (
    <span className={`v4-typecover ${className}`}>
      <span className="v4-label">{origin}</span>
      <span className="v4-typecover-title">{title}</span>
    </span>
  );
}
