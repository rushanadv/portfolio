# SIGNAL portfolio: where things live

## Pages (`src/app`)

- `page.tsx`: the home page. Section order lives here.
- `work/page.tsx`, `work/[slug]/page.tsx`: project archive and case pages.
- `not-found.tsx`: the SIGNAL LOST 404.
- `layout.tsx`: imports the styles, **in order** (see below).

## Components (`src/components`)

| Folder                | What's in it                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `shell/`              | Always-on chrome: `SiteInterface` (mounts everything global), `Hud`, `StatusTicker`, `SectionFlow` (rail + section transitions), audio, keyboard shortcuts                                                   |
| `intro/`              | Preloader and gate: `Gate`, `BootSequence`, `AvatarGate`, crash sequence                                                                                                                                     |
| `fx/`                 | Global effects that sit over the page: cursor, cursor labels + magnets, hover scramble, type-anywhere letters, ⌘K command palette, screensaver, decrypt lens, `SignalHotspots`, eye favicon, console message |
| `ui/`                 | Small reusable pieces: `RevealTitle`, `DecryptText`, `SectionLink`, `ClockTime`, `GlyphText` (canvas adapter for `lib/glyphField.ts`)                                                                        |
| `sections/hero`       | The glyph portrait hero                                                                                                                                                                                      |
| `sections/about`      | About, the dossier, the certificate vault                                                                                                                                                                    |
| `sections/work`       | Featured-only Work deck, filterable project archive, origin stamps, and case-page choreography                                                                                                               |
| `sections/interludes` | Between-section moments: marquee + coming-soon (`Interludes.tsx`), `Manifesto`                                                                                                                               |
| `sections/terrain`    | GitHub contributions "signal terrain"                                                                                                                                                                        |
| `sections/soon`       | Stack + Experience "coming soon" band                                                                                                                                                                        |
| `sections/contact`    | Contact, terminal, LET'S TALK glyphs, DO NOT PRESS, footer                                                                                                                                                   |
| `canvas/`             | Three.js / R3F scenes, the persistent `SignalObject`, and the ASCII post-process                                                                                                                             |

## Shared libraries (`src/lib`)

| File                    | Purpose                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| `signalShapes.ts`       | Deterministic, spatially ordered point clouds for the 3D signal object.                                     |
| `signalPointer.ts`      | Eight decaying pointer samples raycast onto the signal object’s plane and packed for the vertex shader.     |
| `signalObjectState.ts`  | Mutable scene transform and CRT-corrected hotspot projection for the DOM layer.                             |
| `glyphField.ts`         | Canvas 2D glyph physics with text and image samplers, shape morphs, and a shared animation loop.            |
| `glyphCover.ts`         | Generates a theme-colored SVG for projects without a screenshot through `/project-covers/[file]`.           |
| `findProjectPreview.ts` | Resolves explicit previews and detects optional `<slug>-preview.webp` files for the archive and case pages. |

## Data (`src/content`)

- `site.ts`: your name, bio, projects, stack, experience. Edit copy here. Set `coverImage` to replace a generated cover. Projects marked `featured` appear in the home deck and preload on boot. All listed projects have their own case page.
- `certificates.ts`: the vault.
- `hotspots.ts`: editable signal hotspot copy and normalized surface positions.

## Styles

- `src/app/globals.css`: tokens, base, HUD, boot screen.
- `src/styles/02-…` to `12-…`: one file per area, loaded after globals in numeric order from `layout.tsx`. **Keep the order**: later files intentionally override earlier ones.
- Component-specific styles live next to the component as `*.module.css`.

## v4 — dark editorial (home, /work, /work/[slug])

The home page (`src/app/page.tsx`) no longer uses the ASCII scene. Plan and reasoning: `docs/superpowers/specs/2026-12-16-v4-redesign-design.md`. `/work` and `/work/[slug]` use it too (phase 3).

- **Chrome:** `components/v4/V4Chrome.tsx` (in the root layout, only on v4 routes — `lib/v4/page.ts` `isV4Path`) renders the header, cursor and page transition, so they persist across navigation. `PageTransition.tsx` catches same-origin clicks to v4 routes (capture phase, so Next's `Link` sees `defaultPrevented`), wipes an ink panel up with the destination title, `router.push`es, then wipes away once the new pathname renders. Back/forward and reduced motion are instant.
- **Other pages:** `components/v4/V4Page.tsx` is the runtime for `/work` pages: straight to live (no preloader; it marks the intro done so going home skips it), Lenis, reveals, anchors.
- **Shell:** `components/v4/V4Shell.tsx` (home only) mounts the stage, preloader and section counter; starts Lenis after entry; tracks the current section with ScrollTrigger (`lib/v4/store.ts`, `useV4`); reveals `[data-reveal]` blocks once; smooth-scrolls same-page anchors. Per-frame shared values (pointer, scroll velocity) live in `v4Signal`.
- **Preloader:** counts real loading tasks (`addTask`/`finishTask`: fonts, portrait, WebGL first frame) with a 1.5s floor and a 7s fail-safe, then offers _Enter with sound_ / _Enter quietly_. The choice is remembered (`v4-sound`), so repeat visits enter automatically.
- **Sound:** `lib/v4/sound.ts` (ambient bed, hover tick, section blip, station flight whoosh, button click, and contact-sent ding; max one cue per 80ms), silent until chosen.
- **Styles:** `styles/v4/v4.css`, every rule scoped under `html:has(.v4)` / `.v4`, so the legacy pages are unaffected. Tokens: ink `#0b0b0c`, bone `#ece9e2`, accent `#ff4f1f`; Inter Tight + Instrument Serif italic + JetBrains Mono labels. Hero lines reveal when `html[data-v4-live]` is set.
- **Work:** featured projects are one-per-screen cards (`FeaturedWork.tsx`: cover parallax, preview crossfade on hover, the card at mid-screen sets `v4Signal.workCard`) beside a sticky `[data-stage="work"]` column; the rest are the `WorkList` index ("More builds"). `/work` = `work/Archive.tsx` (origin filters, list/grid, `TypeCover` for projects without a screenshot). Case pages: hero, facts, `CaseCover` (scale-down on scroll), Problem/Process/Result (or an Overview from the summary), gallery, next project.
- **Legacy chrome:** `components/shell/LegacyChrome.tsx` keeps the old global audio, glitch polish and eye favicon off v4 routes.

### The stage (`components/v4/stage/`)

- `Stage.tsx` picks a GPU tier (`lib/gpuTier.ts`). Desktop `mid`/`high` load 64/96 panes; capable phones (`mobile`) load 24 panes on `orbit`/`block` only without hover distortion and automatically fall back to a static rendered still (`public/img/sculpture-still.webp`) if first frame takes >1.2s or FPS drops below 50; reduced motion keeps the static DOM portrait and CSS backdrop rings.
- **Render loop:** the R3F canvas uses `frameloop="never"`; `StageCanvas`'s `Driver` calls `advance()` from `onScrollFrame` (`lib/lenis.ts`), i.e. right after Lenis moves the page, so meshes pinned to DOM elements never lag a frame. It sleeps when nothing is drawn and the station is unchanged.
- **Portrait:** a flat plane covering `[data-stage="hero"]` that tilts gently toward the cursor via a spring damper, zooms slightly on hover (`1.0 → 1.04`), sweeps a soft studio light across the photo, and rises through a clean bottom clip reveal (no noise swirl, no RGB split, static micro-grain, off under reduced motion). On its first drawn frame it sets `html[data-v4-gl]`, which hides the DOM `<img>`.
- **Glass:** one instanced draw of `96` (`64` on the light tier) thick architectural smoked-glass panes with studio softbox reflections, soft highlight roll-off, wide anti-aliased chamfers, a `uTone` uniform (`0` dark ink → `1` light bone), and depth fog (no dust, no 1-px hairlines, no post-processing). Transitions sweep deterministically by spatial index (`aOrder`) over `1.85s` with `--ease` and remain interruptible via `bakeBlend`. The cursor gently tilts the whole sculpture rather than scattering panes.
- **Stations (`stageState.stationFor`):** hero → `orbit` (two concentric rings of angled glass panes around the portrait), about → `block` (a 4-quadrant architectural matrix, sticky on screen), work → `spine` (stacked central core with wide cantilevered glass louvres; each work card turns it via `v4Signal.workCard`), capabilities → `cluster` (golden-angle 3D constellation behind/right of the stack board, rendered over a fixed full-screen bone layer `.v4-backdrop-light` that fades in while Capabilities is active while `.v4-capabilities` itself stays transparent so the glass sits visibly behind the content), contact → `hang` (suspended architectural glass chimes above the finale headline with slow damped pendulum sway and a gentle cursor-velocity nudge), every other section → `scatter` (ordered withdrawal behind the camera). Each station fits itself to its DOM anchor (`[data-stage="…"]`). To add one: write a form in `forms.ts`, add a config to `stations` in `Glass.tsx`, map the section in `stationFor`, and put a `data-stage` element in the section.

## v3 "One Take"

The home page is being rebuilt as one continuous camera shot through one sculpture (the Relay).

- **Stage rule:** each home section is one composition: a giant title in one corner, body text (max 46ch) in the opposite corner, and an empty `data-stage="centre"` element marking where the sculpture lives. Never put content in the centre.
- **Declutter (`12-v3-stage.css`):** the HUD shows the mark, the nav and the sound/safe controls. The clock, scroll meter, theme dots, numbered `flow-rail` and the RGB scroll overlay are hidden (not removed; ⌘K still switches themes by clicking the hidden theme buttons). The status ticker fades out while `html[data-scrolling]` is set (by `Hud.tsx`).
- **About:** two sentences of `site.bio` plus `AboutDecode`, a native `<dialog>` holding the original terminal and dossier panels. It holds Lenis while open and returns focus to its button.

### The Relay (`components/canvas/relay/`)

- **Pass order:** `RenderPass(scene)` → ASCII `EffectPass` → `RelayPass` → CRT `EffectPass`. The relay draws sharp 3D slabs (not ASCII cells) into the composer buffer with fresh depth, then gets the same CRT curvature and scanlines. `RelayPass` returns immediately while `relayState.visible` is false.
- **Own scene + camera:** `src/lib/relayState.ts` holds a separate `Scene` and `PerspectiveCamera` (fov 35), so the hero/portrait/terrain camera never moves. `relayState.centre` gives the sculpture's on-screen centre for DOM effects.
- **One draw call:** `Relay.tsx` renders one `InstancedBufferGeometry` box (900 slabs high tier, 450 mid; halved while the ASCII quality monitor says "reduced"). Each instance stores two complete forms (`aPos/aRot/aScale` A and B). `uMorph` flies every slab from A to B with a per-slab stagger and an arc lift (`src/shaders/relay.ts`). Morphs are timed by wall clock; an interrupted morph is baked on the CPU into A first, so it never jumps.
- **Surface:** each face is tiled with glyphs from a JetBrains Mono atlas built after `document.fonts.ready`, at constant density, with ~4% of cells re-rolling, red/cyan channel split, lit/shadow faces, a thin rim and depth fog. Theme colour comes from `useSiteStore`.
- **Forms (`relayForms.ts`):** deterministic (seeded PRNG) `rest`, `scatter` (behind the camera) and `ring` (racks of glyph bars on three bands, stacked up to 3 deep, plus fine dust). Instance order is shuffled so a halved count thins evenly.
- **Stations:** About only so far. After the portrait hand-off the slabs fly in from behind the camera into the ring. Leaving downward, they fly out past the camera. Leaving upward, they collapse. The ring fills ~66% of the viewport height, centred on `#about [data-stage="centre"]`, turns slowly, and has pointer parallax. Reduced motion shows the ring formed, still, with a fade. The old `SignalObject` no longer runs in About.
- **Debug:** `?relay=debug` (dev only) shows station, slab count and fps.

## Adding something new

1. Global effect → `fx/`, mount it in `shell/SiteInterface.tsx`.
2. New section → its own folder in `sections/`, add it to `app/page.tsx`.
3. Respect `prefers-reduced-motion` and touch devices (`(hover: hover) and (pointer: fine)`).
4. Run `npm run typecheck` and `npm run lint` before committing.
