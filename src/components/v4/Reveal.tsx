import type { ReactNode } from "react";

/** A line that rises out of a mask when its section is revealed. */
export function Line({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  return (
    <span className="v4-line">
      <span style={{ "--d": `${delay}s` } as React.CSSProperties}>
        {children}
      </span>
    </span>
  );
}
