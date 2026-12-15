import { SignalControls } from "../shell/SignalControls";
import { site } from "@/content/site";

export function AvatarGate({
  onEnter,
  onFlare,
}: {
  onEnter: () => void;
  onFlare: (active: boolean) => void;
}) {
  return (
    <div className="gate-chrome">
      <div className="gate-enter-block">
        <p>{site.name}</p>
        <button
          className="gate-enter"
          aria-label="Enter"
          type="button"
          onClick={onEnter}
          onPointerEnter={() => onFlare(true)}
          onPointerLeave={(event) => {
            if (document.activeElement !== event.currentTarget) onFlare(false);
          }}
          onFocus={() => onFlare(true)}
          onBlur={() => onFlare(false)}
        >
          <span className="gate-border" aria-hidden="true">
            <span>{"+–".repeat(18)}</span>
            <span>{"+–".repeat(18)}</span>
          </span>
          <span aria-hidden="true">[</span> ENTER{" "}
          <span aria-hidden="true">]</span>
        </button>
      </div>
      <SignalControls gate />
    </div>
  );
}
