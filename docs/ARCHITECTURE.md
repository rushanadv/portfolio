# Architecture

Portfolio web application for Rushan Advani, built with Next.js App Router, React Three Fiber, GSAP + ScrollTrigger, Lenis, Howler, and Zustand.

## Visual & Layout Model

- **Dark editorial canvas + single light band:** Ink `#0b0b0c` and bone `#ece9e2` with `#ff4f1f` accent; `Capabilities` switches to a fixed bone backdrop (`.v4-backdrop-light`) paired with `uTone` on the WebGL glass sculpture.
- **Typography:** `Inter Tight` sans body & display (`--font-sans-v4`), `Instrument Serif` italic emphasis (`--font-serif-v4`), and `JetBrains Mono` labels & metadata (`--font-jetbrains`), loaded in [src/app/layout.tsx](src/app/layout.tsx).
- **Persistent 3D backdrop:** Behind the scrolled home DOM, a single full-viewport `<Canvas>` runs a hero depth-tilted portrait and an instanced smoked-glass sculpture whose form interpolates across five stations (`orbit`, `ring`, `block`, `cluster`, `hang`). Scroll-triggered light sections toggle `.v4-backdrop-light` cleanly underneath.

## Directory Layout

- `src/app/` — App Router routes, metadata, error boundaries, and API handlers:
  - `page.tsx` — Home page composing Hero, About, Work, Capabilities, and Contact inside `V4Shell`
  - `work/page.tsx` — Full archive (`/work`) with category filters and view switcher
  - `work/[slug]/page.tsx` — Case study pages with sticky cover and next-project footer
  - `api/contact/route.ts` — Zod/field-validated contact form endpoint sending via Resend
  - `opengraph-image.tsx`, `icon.svg`, `sitemap.ts`, `robots.ts` — Metadata, OG card, and crawl configuration
  - `not-found.tsx`, `error.tsx`, `global-error.tsx` — Editorial fallback views
- `src/components/v4/` — UI sections, shared navigation, and 3D stage:
  - `V4Chrome.tsx`, `Header.tsx`, `Cursor.tsx`, `PageTransition.tsx` — Shared persistent navigation, custom cursor disc, scroll-hide header, mobile focus-trapped menu, and shutter transitions across `/` and `/work*`
  - `V4Shell.tsx`, `V4Page.tsx`, `Preloader.tsx`, `Reveal.tsx`, `SectionCounter.tsx`, `useMagnetic.ts` — Preloader modal (font/portrait gating + sound preference), Lenis + GSAP ScrollTrigger orchestration, `IntersectionObserver` reveal system, and magnetic buttons
  - `Hero.tsx`, `About.tsx`, `Work.tsx`, `FeaturedWork.tsx`, `WorkList.tsx` — Editorial hero, scrubbed statement, featured 2x2 showcase cards, and numbered work index
  - `Capabilities.tsx`, `CapabilityBoard.tsx`, `GitHubActivity.tsx`, `GitHubTooltip.tsx`, `BuildsList.tsx`, `CertificatesStrip.tsx` — Stack/project matrix, 52-week SVG contribution map, accordion build rows, and horizontal drag-scroll certificates with `<dialog>` lightbox
  - `Contact.tsx`, `ContactBits.tsx`, `ContactFinale.tsx` — Contact links, form validation, magnetic send control, live IST footer clock, and cropped oversized wordmark
  - `stage/` (`Stage.tsx`, `StageCanvas.tsx`, `Portrait.tsx`, `Glass.tsx`, `forms.ts`, `shaders.ts`, `stageState.ts`) — GPU tier detection (`2d` / `mobile` / `mid` / `high`), `Portrait` plane shader (`Tilt & light`), 24/64/96 instanced beveled panes morphing across station keyframes, and auto-downgrade to `/img/sculpture-still.webp` if frame rate drops
  - `work/` (`Archive.tsx`, `CaseCover.tsx`, `PageFooter.tsx`, `TypeCover.tsx`) — Archive filters, typography fallback cover, and sticky case-study media
- `src/content/` — Static portfolio data (`site.ts`, `certificates.ts`)
- `src/lib/` — Shared utilities:
  - `v4/` (`store.ts`, `page.ts`, `sound.ts`) — Zustand state, reveal observer, anchor smooth-scrolling, route matching, and Howler cue playback (80ms cooldown)
  - `githubStats.ts`, `githubContributions.ts`, `contributionData.ts` — Server-side GitHub profile & contribution calendar fetching/summarization
  - `contactFields.ts`, `findProjectPreview.ts`, `gpuTier.ts`, `gsap.ts`, `lenis.ts`, `siteUrl.ts` — Validation, preview discovery, GPU benchmarking (`/public/gpu`), GSAP/Lenis wiring, and canonical URL helper
- `src/styles/v4/v4.css` — All v4 component, layout, animation, responsive, and `prefers-reduced-motion` styles; base tokens and resets live in `src/app/globals.css`.

## Accessibility & Performance Safeguards

- `Preloader` runs with `role="dialog" aria-modal="true"`, traps `Tab` focus between its two sound buttons until entered, and respects `prefers-reduced-motion: reduce`.
- WebGL `<canvas>` and decorative crosshair SVG overlays sit in `aria-hidden="true"` layers; 3D degrades cleanly on mobile (`mobile` tier at 24 panes) or slow hardware (`2d` still fallback).
- Contact and certificate dialogs lock Lenis smooth scrolling cleanly while open.
