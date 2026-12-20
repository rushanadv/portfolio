# SIGNAL portfolio: where things live

## Pages (`src/app`)

- `page.tsx`: the home page. Section order lives here.
- `work/page.tsx`, `work/[slug]/page.tsx`: project archive and case pages.
- `not-found.tsx`: the SIGNAL LOST 404.
- `layout.tsx`: imports the styles, **in order** (see below).

## Components (`src/components`)

| Folder                 | What's in it                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `shell/`               | Always-on chrome: `SiteInterface` (mounts everything global), `Hud`, `StatusTicker`, `SectionFlow` (rail + section transitions), audio, keyboard shortcuts                                 |
| `intro/`               | Preloader and gate: `Gate`, `BootSequence`, `AvatarGate`, crash sequence                                                                                                                   |
| `fx/`                  | Global effects that sit over the page: cursor, cursor labels + magnets, hover scramble, type-anywhere letters, ⌘K command palette, screensaver, decrypt lens, eye favicon, console message |
| `ui/`                  | Small reusable pieces: `RevealTitle`, `DecryptText`, `SectionLink`, `ClockTime`, `GlyphText`                                                                                               |
| `sections/hero`        | The glyph portrait hero                                                                                                                                                                    |
| `sections/about`       | About, the dossier, the certificate vault                                                                                                                                                  |
| `sections/work`        | Work deck, archive, origin stamps, case-page choreography                                                                                                                                  |
| `sections/interludes`  | Between-section moments: marquee + coming-soon (`Interludes.tsx`)                                                                                                                          |
| `sections/terrain`     | GitHub contributions "signal terrain"                                                                                                                                                      |
| `sections/open-source` | Open-source git log, contribution links and scroll-driven diff display                                                                                                                     |
| `sections/robotics`    | Robotics event records, scroll-driven glyph demos, photo dialogs and fight video                                                                                                           |
| `sections/soon`        | Stack + Experience "coming soon" band                                                                                                                                                      |
| `sections/contact`     | Contact, terminal, LET'S TALK glyphs, DO NOT PRESS, footer                                                                                                                                 |
| `canvas/`              | Three.js / R3F scenes and the ASCII post-process                                                                                                                                           |

## Data (`src/content`)

- `site.ts`: your name, bio, projects, stack, experience. Edit copy here.
- `certificates.ts`: the vault. The optional `team` is omitted from the caption when it is unknown.
- `openSource.ts`: contribution records. Each entry supplies the repository, date, summary and source links, plus any verified diff counts.
- `robotics.ts`: event records, photos and fight footage. Use `displayDate` for the label shown to visitors. Store photos, posters and video in `public/img/robotics/`, with media dimensions and photo alt text in the entry.

## Styles

- `src/app/globals.css`: tokens, base, HUD, boot screen.
- `src/styles/02-…` to `10-…`: one file per area, loaded after globals in numeric order from `layout.tsx`. **Keep the order**: later files intentionally override earlier ones.
- Component-specific styles live next to the component as `*.module.css`.

## Adding something new

1. Global effect → `fx/`, mount it in `shell/SiteInterface.tsx`.
2. New section → its own folder in `sections/`, add it to `app/page.tsx`.
3. Respect `prefers-reduced-motion` and touch devices (`(hover: hover) and (pointer: fine)`).
4. Run `npm run typecheck` and `npm run lint` before committing.
