export function ScrambleLabel({ children }: { children: string }) {
  return (
    <span data-v4-scramble>
      <span className="v4-sr">{children}</span>
      <span aria-hidden="true" data-scramble-baseline>
        {children}
      </span>
      <span aria-hidden="true" data-scramble-ink />
    </span>
  );
}
