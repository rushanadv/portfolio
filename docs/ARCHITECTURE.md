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
