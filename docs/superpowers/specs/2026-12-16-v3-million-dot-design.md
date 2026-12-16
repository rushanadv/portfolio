# v3 — "Million-dot you" — design

Branch: `v3` (cut from `v2` at 7356931). `old`, `main` and `old-snapshot` stay at 166feb3; `v2` is frozen as the v4 editorial version.

## Why

The owner's verdict on v4: cleaner than the first site, but "lacks character, lacks visuals, lacks interactivity". A site sticks with them if it is either very interactive or has very cool visuals; they want both. The first (ASCII "SIGNAL") site had character through its toys; v4 replaced those with an abstract glass sculpture that means nothing.

## The idea

One object carries the whole site: Rushan's portrait made of glowing particles (up to 262,144 on strong GPUs). It is always alive and always touchable, and it **transforms** into each section's subject as you scroll:

| Section | Formation |
|---|---|
| Hero | the portrait (sampled from `/img/me.webp`, coloured by the photo) |
| About | "RUSHAN ADVANI" set in display type, then the live stats (months, projects) as big numerals |
| Work | each featured project's title in turn (or its cover image sampled as dots), one per case card |
| Track record | the hackathon count, read from `site.projects` (never hard-coded) |
| Contact | the word "hello" |

Project logos don't exist as files, so formations are built from **text** (rendered to an offscreen canvas and sampled) and **images** (luminance-weighted sampling). Any later SVG/PNG can be added as an image formation.

### Interaction (always on, except reduced motion)
- **Hover:** particles near the cursor are pushed away like sand and drift back.
- **Click:** a shockwave blasts particles outward; they re-form.
- **Hold:** particles stream to the cursor and orbit it; release lets them fly home.
- **Scroll velocity** adds turbulence (fast scroll = the shape frays, stops = it snaps back).
- Touch: tap = blast, drag = repel, long-press = attract.

### Character layer (from the first site, rebuilt cleanly — v3 phase 2, Codex)
⌘K command palette, type-anywhere (typed letters become particle bursts that fall), DO NOT PRESS button, hover scramble on labels, console signature, eye favicon, idle screensaver where the particles drift into a slow field. Reference implementations: `git show old:src/components/fx/<Name>.tsx`. Rebuilt in v4's visual language, not ASCII.

### Look
v4 tokens and type stay: ink #0b0b0c, bone #ece9e2, accent #ff4f1f, Inter Tight / Instrument Serif italic / JetBrains Mono. Particles are bone with a small share (~3%) of accent sparks; additive blending, soft round sprites, a faint glow done in the particle shader (no post-processing dependency). Content stays clean editorial type on top; the particle form sits beside or behind it, never under body text at full brightness.

## Goals / non-goals / anti-goals
- **Goals:** a signature visual that is unmistakably Rushan's; interactive at every moment; 60fps on a mid laptop; graceful on phones.
- **Non-goals:** a game, a 3D world, physics engines, new heavy deps.
- **Anti-goals:** generic "particle background" (the particles must *be* the content); noise soup that hides text; jank or a blank screen on weak GPUs; invented facts.

## Architecture (Antigravity builds this — v3 phase 1)
- **GPGPU simulation** with `GPUComputationRenderer` from `three/examples/jsm` (no new dependency): position and velocity float textures; per particle a home position from the current target texture plus a morph to the next. Forces: spring to target, curl-noise drift, pointer repel, click shockwave, hold attract, scroll-velocity turbulence, damping.
- **Formation registry** (`src/lib/dots/formations.ts`): `registerFormation(id, source)` where source is `{ kind: "image", src }`, `{ kind: "text", text, font, weight }`, or `{ kind: "points", build(n) }`. Each resolves once to a `DataTexture` of N target positions (+ colour), cached; sampling runs off the main thread (OffscreenCanvas in a worker) where supported.
- **Choreography API:** sections declare their formation in markup, e.g. `<div data-dots="portrait" data-dots-anchor />`. The engine maps scroll position to (from, to, t) between consecutive anchors with ScrollTrigger and places the form at the anchor's on-screen box (reuse `elementToWorld`). Imperative escape hatch: `dots.morphTo(id, { duration })`, `dots.burst(x, y)`, `dots.attract(x, y)`.
- **Tiers** from `detect-gpu` (already installed): high 512² = 262,144; mid 256² = 65,536; low / phones 128² = 16,384; no WebGL or float textures → static portrait image and DOM-only content. Adaptive: if fps stays under 45 for 2s, drop a tier.
- **Reduced motion:** no flight or pointer forces; formations cross-fade in place.
- **Debug:** `?dots=debug` shows a small HTML panel: fps, tier, count, buttons for every formation, burst/attract toggles. No leva.
- The v4 glass sculpture (`stage/Glass.tsx`, `forms.ts`, stations) and the WebGL portrait plane are removed; the particle stage replaces them inside the existing `Stage`/`StageCanvas` shell. v4 sections stay as content hosts until Codex rebuilds them.

## Phases
1. **Framework (Antigravity):** engine, formations, interaction, choreography API, tiers, fallback, debug panel, wired into the existing page with the five formations above.
2. **Build-out (Codex):** section layouts redesigned around the formations, character layer (⌘K, type-anywhere, DO NOT PRESS, etc.), sound hooks on burst/morph, mobile pass.
3. **Polish + audit:** perf, a11y, Lighthouse, then photos last (owner's rule).

## Left to the builder
Exact force constants, sprite size, colour mix, morph durations, and how each section's text sits next to its formation — tuned by eye in the debug panel and reported with screenshots.
