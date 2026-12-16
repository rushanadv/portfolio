# v4 redesign: from ASCII terminal to dark editorial

Date: 2026-12-16 · Branch: `v2` · Checkpoint before work: tag `before-v4`

## Why

The ASCII/CRT theme (v1–v3) reads as noisy and retro, not premium. Every surface is made of glyphs, so nothing has hierarchy, the 3D never looks crisp through the ASCII filter, and the HUD is cluttered. Rushan wants a site at Awwwards level that feels as striking as devclubnst.com: one confident idea, carried through the whole page.

## What we keep and what we drop

- **Keep:** Next.js 15, R3F/three, GSAP + Lenis, Howler, Zustand, all content in `src/content/site.ts`, the `/api/contact` route, GitHub stats, the instanced-slab renderer and its morph system from v3 (`components/canvas/relay`), the project images.
- **Drop from the home page:** the ASCII post-process and CRT pass, glyph portrait, boot/gate/crash sequence, glitch/scramble/decrypt effects, type rain, screensaver, phosphor themes, the HUD clock/ticker/meter, the glyph cursor. The old files stay on disk until the cleanup phase so `/work` keeps working meanwhile.

## The reference (devclubnst.com): what it does well

Studied frame by frame from the screen recording.

1. **One object, one take.** A single sculpture made of slabs is on screen the whole time and re-forms per section: a ring in the hero, a tight block in About, a spotlit cluster in Domains, a tree/column in "Build with us", a hanging structure in Contact. Sections feel like camera moves, not page breaks.
2. **Depth through the type.** In the hero, slabs fly past the camera *in front of* the headline. Type and 3D share one space.
3. **The cursor touches the object.** A soft blob around the pointer pushes and ripples the slabs. The object is tactile.
4. **Restraint.** Near-monochrome (charcoal, bone, one red accent), lots of empty space, tiny labels, huge display type. Thin circular guide lines with crosshairs give structure without boxes.
5. **One inversion.** A single section flips to a light background, which resets attention halfway down.
6. **A spotlight moment.** A big white disc behind the cluster, with "hover to explore" hotspots left and right.
7. **Sound as an invitation.** "Enter with sound" gate, quiet UI sounds after.
8. **Minimal chrome.** Logo, a sound meter, a menu button, one red sticky "Join" tab. Section counter bottom-left ("01 · About us").

Where it is weak (we beat it here): the pixel display font hurts readability at body sizes; the body copy is tiny grey mono; the contact form is generic; the spotlight disc is unexplained; mobile is an afterthought.

## What Awwwards winners share (and the bar we set)

From the sites that keep winning Site of the Day / Year in this space — e.g. Lusion, Igloo Inc, Active Theory, Locomotive, Obys, Dennis Snellenberg's portfolio, Bruno Simon:

| Trait | What it means for us |
| --- | --- |
| One idea, executed fully | The glass slab sculpture *is* the site. Everything else serves it. |
| Typography as image | Display type 10–16vw, tight tracking (-0.04em), one serif italic accent word per heading. |
| Three colours max | Ink `#0b0b0c`, bone `#ece9e2`, accent `#ff4f1f`. Greys derived from bone. |
| One motion language | One ease (`expo.out` / `cubic-bezier(.16,1,.3,1)`), 0.9–1.2s for reveals, 0.25–0.4s for hovers. Lines rise from masks; nothing fades in from nowhere. |
| Short, honest preloader | Real progress (fonts, portrait, GPU, first frame), 1.2–2.5s, ends in a choice of sound. |
| No hard cuts | Section changes are object morphs; page changes are transitions. |
| Craft in the small things | Cursor with states, magnetic buttons, underline draws, hover image reveals, real focus styles. |
| Performance is design | 60fps on a laptop, one draw call for the sculpture, no post-process chain, a static fallback. |
| A finale | The footer is a destination: giant "Let's talk", time in Delhi, socials. |
| Mobile designed, not shrunk | Object simplifies, type re-flows, no hover-only content. |

Where the current site falls short of that bar: seven simultaneous effects, glyphs on every surface (no hierarchy), phosphor green reads "hacker theme", 12px mono body copy, HUD clutter, 3D softened by the ASCII filter, a 3-stage intro before any content.

## The design

**Brand:** the site is *Rushan Advani*, not SIGNAL. Wordmark is the name.

**Type:** Inter Tight (display + UI, variable), Instrument Serif italic (one accent word per heading), JetBrains Mono only for 11–12px labels (`01 · About`).

**Colour:** dark by default, one light inversion section (Capabilities, phase 4). Accent used only for: the live dot, one word per screen at most, active states.

**Chrome:** top bar: wordmark left · section nav centre (About, Work, Capabilities, Contact) · local time + sound toggle right. Bottom-left section counter `02 — About`. Custom cursor: 8px dot, grows into a labelled disc over links/cards ("View", "Open"), `mix-blend-mode: difference`.

**The object (Relay v4):** the v3 instanced slabs, re-skinned as dark smoked glass: fresnel rim, procedural studio reflections (two softboxes and a floor bounce computed in the shader), thin bright edges, subtle chromatic dispersion on the rim, no glyphs, no ASCII pass. Rendered directly by R3F (no composer). The cursor pushes slabs away in a soft radius (the reference's tactile blob).

**Stations (form per section):**

- Hero: a tilted ring orbiting the portrait. Slabs pass in front of and behind the photo.
- About: a tight stacked block beside the text (reference's About block).
- Work (phase 3): a vertical column/spine the project cards slide along.
- Capabilities (phase 4, light section): exploded cluster.
- Contact (phase 5): hanging structure over the finale.
- Between stations: scatter (flies past the camera) when moving down quickly; collapse to rest at the top.

**Hero:** label row (`Student developer — New Delhi`), headline from `site.hero.headline` split into lines with one italic serif word ("*alive*"), the portrait as a real photo on a WebGL plane with a liquid hover distortion and slight RGB split on movement, stats row (months building, projects, contributions), "Scroll" cue.

**Intro:** full-screen ink, the name rises line by line, a 000→100 counter tied to real loading, then two buttons: *Enter with sound* / *Enter quietly*. Repeat visits: counter runs, then enters automatically (the choice is remembered).

**Sound:** off until chosen. Ambient bed (low), soft tick on hover of primary targets, a blip on section change. Nothing harsh.

**Motion & a11y:** `prefers-reduced-motion`: no object flight (formed ring only, fades), no cursor push, reveals become fades, preloader skips to the choice. All interactive things keyboard-reachable, visible focus ring in accent.

## Phases

| # | Phase | Who |
| --- | --- | --- |
| 1 | Foundation: tokens, fonts, new home shell, header, cursor, preloader + sound choice, section tracking, typographic scaffolds for every section with real content | Claude |
| 2 | The object + hero: glass slab material, portrait plane with liquid shader, hero ring + About block stations, cursor push, tiers + fallback | Claude |
| 3 | Work: featured projects as big cinematic cards with WebGL image hover, object "spine" station, redesigned `/work` index and `/work/[slug]` case studies, route transition | Codex |
| 4 | Capabilities & track record: light inverted section, stack, hackathons/experience timeline, GitHub contributions as a clean grid, certificates | Codex |
| 5 | Contact finale + footer: giant CTA, form on `/api/contact`, magnetic buttons, hanging-structure station | Codex |
| 6 | Motion & sound polish, mobile choreography | Codex |
| 7 | Cleanup, performance, a11y, SEO: delete ASCII code and unused deps, OG image, 404/error pages, Lighthouse/axe | Codex |
| 8 | Photos (kept last, as agreed) | Later |

Codex prompts for phases 3–7 live in `prompts/v4-prompts.md` (git-ignored).

## Constraints

- `old`, `old-snapshot`, `main` stay on `166feb3`. All work on `v2`.
- No ElevenLabs key in the site. `GITHUB_TOKEN` stays server-only.
- Never run `npm run build` while the user's dev server holds port 3000.
- One commit + checkpoint tag per phase.
