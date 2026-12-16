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
| `sections/interludes` | Between-section moments, including `Manifesto` and its scoped negative palette                                                                                                                               |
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

- `negativeSignal.ts` bridges Manifesto’s polarity transition to the ASCII shader.
- `signalIdle.ts` coordinates the six-second phantom pointer, heading twitches, and ticker before the separate screensaver.

## Data (`src/content`)

- `site.ts`: your name, bio, projects, stack, experience. Edit copy here. Set `coverImage` to replace a generated cover. Projects marked `featured` appear in the home deck and preload on boot. All listed projects have their own case page.
- `certificates.ts`: the vault.
- `hotspots.ts`: editable signal hotspot copy and normalized surface positions.

## Styles

- `src/app/globals.css`: tokens, base, HUD, boot screen.
- `src/styles/02-…` to `12-…`: one file per area, loaded after globals in numeric order from `layout.tsx`. **Keep the order**: later files intentionally override earlier ones.
- Component-specific styles live next to the component as `*.module.css`.

## Adding something new

1. Global effect → `fx/`, mount it in `shell/SiteInterface.tsx`.
2. New section → its own folder in `sections/`, add it to `app/page.tsx`.
3. Respect `prefers-reduced-motion` and touch devices (`(hover: hover) and (pointer: fine)`).
4. Run `npm run typecheck` and `npm run lint` before committing.
