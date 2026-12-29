# Phase 13: Safe upgrades on top of Phase 10

Paste everything below the line into your coding assistant.

---

## Context: read first

The site was rolled back to the **Phase 10** experience because Phase 12 broke things the owner liked.

**State of the codebase:**
- Kept from Phases 11 and 12: the new soundtrack and sound system (`src/lib/audio.ts`, `scripts/*`, `public/sounds/*`) and the `/work` archive route.
- Unused files still on disk: `ChapterRail.tsx`, `src/components/intro/*`, `eyeTransition.ts`.
- The full Phase 12 state is on branch `backup/phase-12`. Look at it for reference only; do not merge it.

## Hard rules

1. **Do NOT change any of the following** unless a task below explicitly says so:
   - the preloader (`BootSequence.tsx`, the "[ PRESS ENTER ]" screen)
   - the face gate (`Gate.tsx` and `AvatarGate.tsx`, the "[ ENTER ]" screen)
   - the portrait (`PortraitMesh.tsx`, `AvatarBust.tsx`)
   - the ASCII pass
   - the Hero, About, Stack and Experience sections
2. **Additive only.** Build new things in new files, and switch each one on with a flag in `src/lib/features.ts`, for example `export const features = { workDeck: true, eyeDive: true, ignition: true, chapterRail: true }`. Turning a flag off must give back exactly the Phase 10 behaviour.
3. **One task at a time, one git commit per task.** After each task:
   - run `npm run typecheck`, `npm run lint` and `npm run build`
   - click through boot → PRESS ENTER → ENTER → scroll the whole page, in a browser
   - stop and report

   Never start the next task in the same run.
4. Everything driven by scroll must be deterministic (no per-frame randomness) and use `scrub: 1.2`. Keep 60fps, and give reduced-motion and low-GPU users a plain crossfade.

## Task 1: Compact work deck (flag `workDeck`)

Create a new `WorkDeck.tsx`, and render it in place of `<Work />` when the flag is on. **Leave `Work.tsx` untouched.**

**Layout**
- One pinned section, about 150vh long.
- **Left:** a tight channel list, rows like `CH.01  DocsDrive   docs drift engine   2026  ↗`.
- **Right:** a single CRT monitor showing the active project's cover. Each switch plays a static burst and the existing `channel-switch` sound, then the cover resolves from ASCII into the image.
- **Under the monitor:** a one-line summary, the tags, and `[ VISIT ]` / `[ CASE FILE ]` buttons.

**Behaviour**
- Scrolling switches the active project.
- Hovering, clicking or using the arrow keys also switches it.
- Show only `featured` projects, then a row `+ all projects →` linking to `/work`.
- **Mobile:** a horizontal snap carousel.

## Task 2: Crazier face exit, "Into the Eye" (flag `eyeDive`)

Build it as an **extra layer that runs only after Phase 10's existing hero timeline**. Don't modify that timeline; add your own ScrollTrigger in a new `eyeDive.ts`.

`src/lib/eyeTransition.ts` and the `backup/phase-12` branch have an earlier attempt you can reference.

**Beats**
1. The face locks onto the camera.
2. The camera pushes into the left eye (`eyeUv` via `portraitPoint`) until the pupil fills the screen.
3. Rotating rings of iris glyphs form a tunnel.
4. The ASCII screen breaks into tiles that flip away from the centre, revealing About.

**Acceptance:** screenshots at progress 0.1 / 0.3 / 0.55 / 0.8 / 1.0 must all look clearly different, and scrolling back up must rebuild the face exactly.

## Task 3: Ignition after the ENTER gate, with voiceovers (flag `ignition`)

**Order:** boot → PRESS ENTER → face gate [ ENTER ] → Ignition → site. Both ENTER screens stay exactly as they are; the Ignition just plays after the second one.

Reuse `src/components/intro/*`, adapted so it starts from the gate:
1. The face and the ENTER button collapse into a dot.
2. Heartbeat.
3. Glyph hyperspace.
4. The `RUSHAN ADVANI` letters slam in.
5. The particles form the face again.
6. The eyes open.

**Voice lines**, from the existing ElevenLabs manifest (`vo-detected`, `vo-decrypt`, `vo-hey`). If a voice file is missing, skip that line silently.

**Length and skipping:** about 10s the first time and about 2.5s for returning visitors (localStorage). Always show `Skip ↵`.

## Task 4: Flow polish (flag `chapterRail`)

1. Wire up the existing `ChapterRail.tsx` (with its CSS from `backup/phase-12`). It's a fixed rail on the right showing `01 IDENT … 06 UPLINK` and the scroll progress. Don't rename the existing section headings.
2. Add one bespoke transition at each section boundary, in new files, each behind its own sub-flag:
   - About text gets sucked into the work monitor.
   - The monitor powers off into a line, which becomes the floor the stack items drop onto.
   - A glitch wipe takes you into Experience.
   - The cursor zooms into Contact.
3. **Ending:** past Contact, show `END OF TRANSMISSION`, then a `[ REWIND ]` button that plays `vhs-rewind` and scrolls to the top.

After each task, report what changed and wait for the owner's OK before the next one.
