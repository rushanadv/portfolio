/** The end of the earphone wire. `src/lib/wire.ts` moves and names all three. */
export function Plug() {
  return (
    <div className="plug">
      <canvas aria-hidden="true" hidden />
      <button
        type="button"
        className="jack"
        aria-label="Pull the plug: unplug the earphones"
        data-sound=""
        hidden
      />
      <p className="jack-note" role="status" hidden />
    </div>
  );
}
