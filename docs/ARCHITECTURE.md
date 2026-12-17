# Architecture

Portfolio web application for Rushan Advani, built with Next.js App Router, React Three Fiber, Three.js (`GPUComputationRenderer`), GSAP + ScrollTrigger, Lenis, Howler, and Zustand.

## Visual & Layout Model

- **Dark editorial canvas + single spotlight inversion:** Ink `#0b0b0c` and bone `#ece9e2` with `#ff4f1f` accent. All seven chapters run on ink `#0b0b0c`, except `02 Projects`'s `ProjectsSpotlight` stage where a bone spotlight disc (`.v4-spotlight-disc`) expands from the center behind `.v4-canvas` and inverts particles inside it to `#0b0b0c` ink (`uTone` + `NormalBlending`).
- **Typography:** `Inter Tight` sans body & display (`--font-sans-v4`), `Instrument Serif` italic emphasis (`--font-serif-v4`), and `JetBrains Mono` labels & metadata (`--font-jetbrains`), loaded in [src/app/layout.tsx](src/app/layout.tsx).
- **Persistent particle stage:** Behind the scrolled home DOM, a single full-viewport `<Canvas>` runs a GPGPU particle simulation (up to `512² = 262,144` particles) that starts as Rushan's portrait and morphs smoothly across declarative `[data-dots]` anchors from top to bottom.

## Directory Layout

- `src/app/` — App Router routes, metadata, error boundaries, and API handlers:
  - `page.tsx` — Home page composing the 7 numbered chapters (`MeChapter` → `ContactChapter`) inside `V4Shell`
  - `work/page.tsx` — Full archive (`/work`) with category filters and view switcher
  - `work/[slug]/page.tsx` — Case study pages with sticky cover and next-project footer
  - `api/contact/route.ts` — Zod/field-validated contact form endpoint sending via Resend
  - `opengraph-image.tsx`, `icon.svg`, `sitemap.ts`, `robots.ts` — Metadata, OG card, and crawl configuration
  - `not-found.tsx`, `error.tsx`, `global-error.tsx` — Editorial fallback views
- `src/components/dots/` — Particle stage UI & R3F integration:
  - `DotsStage.tsx`, `DotsDebug.tsx` — GPGPU simulation orchestration, ScrollTrigger anchor scrubbing, chapter transition & spotlight uniform syncing, pointer/touch gestures, overlap dimming, and `?dots=debug` HTML overlay
- `src/components/v4/` — UI sections, chapters, transitions, shared navigation, and stage shell:
  - `V4Chrome.tsx`, `Header.tsx`, `Cursor.tsx`, `PageTransition.tsx` — Shared persistent navigation, custom cursor disc, scroll-hide header, mobile focus-trapped menu, and shutter transitions across `/` and `/work*`
  - `V4Shell.tsx`, `V4Page.tsx`, `Preloader.tsx`, `Reveal.tsx`, `SectionCounter.tsx`, `useMagnetic.ts` — Preloader modal (font/portrait/scene gating + sound preference), Lenis + GSAP ScrollTrigger orchestration, `IntersectionObserver` reveal system, and magnetic buttons
  - `ChapterCard.tsx`, `ChapterTransition.tsx` — Layered chapter titles and scrubbed transition timelines
  - `chapters/` (`MeChapter.tsx`, `ProjectsChapter.tsx`, `CertificatesChapter.tsx`, `RoboticsChapter.tsx`, `OpenSourceChapter.tsx`, `TrackRecordChapter.tsx`, `ContactChapter.tsx`) — Seven sequential portfolio chapters (`01 Me` through `07 Contact`)
  - `ProjectsSpotlight.tsx`, `WorkList.tsx` — Spotlight exhibition disc (hotspots, brief drawer, phone snap chip rail + bottom sheet) and archive work list
  - `CapabilityBoard.tsx`, `GitHubActivity.tsx`, `GitHubTooltip.tsx`, `BuildsList.tsx` — Stack/project matrix, 52-week SVG contribution map, and accordion build rows
  - `ContactBits.tsx`, `ContactFinale.tsx` — Contact links, form validation, magnetic send control, live IST footer clock, and cropped oversized wordmark
  - `stage/` (`Stage.tsx`, `StageCanvas.tsx`, `stageState.ts`) — GPU tier detection (`2d` / `low` / `mid` / `high`), `IntersectionObserver` + visibility pause, WebGL context loss/restore, and adaptive FPS downgrade
  - `work/` (`Archive.tsx`, `CaseCover.tsx`, `PageFooter.tsx`, `TypeCover.tsx`) — Archive filters, typography fallback cover, and sticky case-study media
- `src/content/` — Static portfolio data, future chapter slots, and development validation.
- `src/lib/` — Shared utilities:
  - `dots/` — GPGPU simulation, formation registry, worker sampler, imperative API, tiers, shaders, and config (see **v3 — Dots engine** below)
  - `v4/` (`store.ts`, `page.ts`, `sound.ts`) — Zustand state, reveal observer, anchor smooth-scrolling, route matching, and Howler cue playback (80ms cooldown)
  - `githubStats.ts`, `githubContributions.ts`, `contributionData.ts` — Server-side GitHub profile & contribution calendar fetching/summarization
  - `contactFields.ts`, `findProjectPreview.ts`, `gpuTier.ts`, `gsap.ts`, `lenis.ts`, `siteUrl.ts` — Validation, preview discovery, GPU benchmarking (`/public/gpu`), GSAP/Lenis wiring, and canonical URL helper
- `src/styles/v4/v4.css` — All v4/v3 component, layout, animation, responsive, and `prefers-reduced-motion` styles; base tokens and resets live in `src/app/globals.css`.

## Adding your content

- **Certificates** live in `src/content/certificates.ts`. Give each item a unique `slug`, the certificate `title`, the issuing `host`, the `team`, and an `image` URL. Put the WebP in `public/img/certs/` at around 1600 px wide and use its `/img/certs/…` URL. Add a `note`, `date`, or `kind` when you have the details. Kinds are `hackathon`, `course`, `award`, and `other`.
- **Robotics** entries go in `src/content/robotics.ts`. Use a unique `slug`, a `title`, a `date`, and a short `summary`. Put photos in `public/img/robotics/` and list the corresponding `/img/robotics/…` URLs in `images`. Optional `links` pair each `label` with an `href`. Set `roboticsStatus` to `"live"` when the chapter is ready to publish.
- **Open source** entries go in `src/content/openSource.ts`. Use `repo` in `owner/name` form and a direct `url` to each contribution. Add its `title`, `date`, `summary`, and `kind` (`pr`, `issue`, `package`, or `maintainer`). For PRs, `merged` is optional. Set `openSourceStatus` to `"live"` when the chapter is ready to publish. These status flags are available to the upcoming chapter layout.

Dates use `YYYY-MM` or `YYYY-MM-DD`. Development page loads warn for invalid dates, image URLs outside `/img/`, and duplicates within a list. Open source uses the contribution URL as its identity, so one repo can have several entries. The production build omits this validator.

## v3 — Dots engine

### File map

- [src/lib/dots/tiers.ts](src/lib/dots/tiers.ts) — `DOTS_TIERS` specs (`high`: `512²` = 262,144; `mid`: `256²` = 65,536; `low`: `128²` = 16,384), `downgradeTier()`, `isDotsTier()`.
- [src/lib/dots/config.ts](src/lib/dots/config.ts) — Mutable `dotsConfig` physics/render constants (`DEFAULT_DOTS_CONFIG`) and `dotsRuntime` telemetry (`fps`, `tier`, `count`, `fromId`, `toId`, `morphT`, `attractHold`).
- [src/lib/dots/shaders.ts](src/lib/dots/shaders.ts) — GLSL for `velocityFragmentShader`, `positionFragmentShader`, `pointsVertexShader`, and `pointsFragmentShader`.
- [src/lib/dots/DotsSim.ts](src/lib/dots/DotsSim.ts) — Wraps `GPUComputationRenderer` ping-pong `FloatType` (with `HalfFloatType` fallback) position & velocity textures, 2-slot shockwave rings, per-seed spring/damping, analytic curl field, repel, attract, and scroll turbulence.
- [src/lib/dots/DotsPoints.ts](src/lib/dots/DotsPoints.ts) — `THREE.Points` renderer reading `uPosTex`/`uVelTex`/`uColTexA`/`uColTexB`, handling size attenuation, brightness, high-tier dot contrast, accent sparks, and `AdditiveBlending` ↔ `NormalBlending` switching via `uTone`. Owns the transient impact-ring mesh driven by the same two shockwave slots.
- [src/lib/dots/DotsSlabs.ts](src/lib/dots/DotsSlabs.ts) and [src/lib/dots/slabShaders.ts](src/lib/dots/slabShaders.ts) — Instanced pin-art renderer. Its box geometry reads the existing position and velocity textures using `gl_InstanceID`, so it needs neither a second sim nor per-pin CPU transforms.
- [src/lib/dots/pinPortrait.ts](src/lib/dots/pinPortrait.ts) — Worker-safe regular-grid sampling of the portrait with edge-aware luminance relief.
- [src/lib/dots/sampleBuffer.ts](src/lib/dots/sampleBuffer.ts) — Worker-safe RGBA importance sampler using a bijective `Z_{2^k}` stride permutation; turns excess particles (when shapes cover smaller areas) into faint drifting ambient dust.
- [src/lib/dots/sampler.worker.ts](src/lib/dots/sampler.worker.ts) — Module Web Worker running `OffscreenCanvas` image decode/sampling and transferred `ImageData` buffer sampling off the main thread.
- [src/lib/dots/formations.ts](src/lib/dots/formations.ts) — Formation registry (`registerFormation`, `resolveFormation`, `getCachedFormation`, `clearFormationCache`, `listFormations`).
- [src/lib/dots/siteFormations.ts](src/lib/dots/siteFormations.ts) — Registers all default formations derived from `src/content/site.ts` (`portrait`, `name`, `stats`, `project:<slug>`, `project-image:<slug>`, `hackathons`, `hello`, `field`).
- [src/lib/dots/api.ts](src/lib/dots/api.ts) — Imperative `dots` API and event bus (`morphTo`, `burst`, `attract`, `release`, `pulse`, `on`, `listFormations`, `getState`), also attached as `window.dots`.
- [src/components/dots/DotsStage.tsx](src/components/dots/DotsStage.tsx) — R3F lifecycle, ScrollTrigger `[data-dots]` choreography, pointer/touch gesture recognizer, overlap dimmer, and imperative controller binding.
- [src/components/dots/DotsDebug.tsx](src/components/dots/DotsDebug.tsx) — Plain HTML debug overlay in a separate, deferred client chunk. It mounts after the intro when `?dots=debug` is set.
- [src/components/v4/Stage.tsx](src/components/v4/Stage.tsx), [src/components/v4/stage/StageCanvas.tsx](src/components/v4/stage/StageCanvas.tsx), [src/components/v4/stage/stageState.ts](src/components/v4/stage/stageState.ts) — Tier lifecycle, `onScrollFrame` driver, visibility/off-screen pausing, and `webglcontextlost`/`webglcontextrestored` recovery.

### Imperative API (`src/lib/dots/api.ts`)

```ts
import { dots } from "@/lib/dots/api";

// Morph to any registered formation (holds until user scrolls > 24px or another morphTo runs)
await dots.morphTo("hello", { duration: 1100 });

// Hold an existing formation, or sample up to 20 characters at the active anchor.
await dots.morphTo("hello", { duration: 950, holdMs: 3000 });
await dots.showText("SIGNAL", { duration: 740, holdMs: 3000 });
dots.resume(); // Return control to scroll; pass an id to release only that override.

// Emit one falling character into the bounded particle pool at CSS client coords.
dots.emit("S", clientX, clientY);

// Trigger an expanding shockwave ring at CSS client coords (defaults to the current blend of the two anchor centers)
dots.burst(clientX, clientY, 16);

// Stream particles into orbital vortex at client coords; release() lets them overshoot home
dots.attract(clientX, clientY);
dots.release();

// Subtle radial pulse from the current formation center (used by featured project cards)
dots.pulse();

// Subscribe to lifecycle events (returns unsubscribe function)
const offBurst = dots.on("burst", ({ x, y, strength }) => {
  /* play sound */
});
const offMorph = dots.on("morph", ({ from, to, t }) => {});
const offFormed = dots.on("formed", ({ id }) => {});
```

All methods are also available on `window.dots` in the browser console.

### Adding a formation

Call `registerFormation(id, source)` before resolving (for example in `siteFormations.ts` or in a client effect):

```ts
import { registerFormation } from "@/lib/dots/formations";

// 1. Image source (luminance + edge importance sampling in Web Worker when supported)
registerFormation("logo", {
  kind: "image",
  src: "/img/logo.webp",
  fit: "contain",
  vignette: false, // true applies a soft circular mask with an extra lower-edge fade (used on portrait)
});

// 2. Text source (waits for document.fonts.ready; "\n" splits lines; excess dots become dust)
registerFormation("easter-egg", {
  kind: "text",
  text: "SIGNAL\nFOUND",
  font: "sans", // "sans" (Inter Tight) | "serif" (Instrument Serif) | "mono" (JetBrains Mono) | custom CSS family
  weight: 600,
  tracking: -0.04,
  italic: false,
});

// 3. Procedural points source (normalized [-0.5, 0.5] local coordinates, w = seed in (0, 1))
registerFormation("ring", {
  kind: "points",
  build: (count) => {
    const positions = new Float32Array(count * 4);
    const colors = new Uint8Array(count * 4); // optional RGBA8
    // ...populate normalized positions (x, y, z, seed)
    return { positions, colors, aspect: 1, boneMix: 1 };
  },
});
```

Formations resolve lazily on first use, cache their `DataTexture` pair per tier grid size, and automatically rebuild and dispose previous textures on tier change.

### Declarative anchors (`data-dots`)

- Place `data-dots="<formationId>"` on any non-zero-sized layout container in DOM order (e.g. `<div data-dots="portrait" />`).
- On both desktop and mobile viewports, `DotsStage` fits the formation inside that element's on-screen `getBoundingClientRect()` while preserving the formation's natural `aspect`. Do **not** hide `[data-dots]` elements with `display: none` on mobile if you want particles to land there.
- **Sticky anchors:** If a visual `[data-dots]` element uses `position: sticky`, add `data-dots-trigger="<cssSelector>"` pointing to its non-sticky row wrapper so GSAP `ScrollTrigger` measures true document scroll bounds.
- Between consecutive anchors `i` and `i + 1`, `DotsStage` scrubs `t` from `0` to `1` across the middle 38% (`[0.31, 0.69]`) of the scroll span between `center 50%` of trigger `i` and `center 50%` of trigger `i + 1`.
- **Body copy overlap dimming:** If a formation's screen box overlaps `.v4-hero-intro`, `.v4-about-body`, `.v4-card-summary`, `.v4-board-wrap`, `.v4-work-list`, or `.v4-contact-grid` by `> 14%` of its area, particle opacity smoothly dims to `0.38`.

### Chapters (`src/components/v4/chapters/`)

The home page is organized as 7 numbered editorial chapters registered in `v4Sections` (`src/lib/v4/store.ts`):

| #    | Chapter id     | Component             | Formation(s)                                                                                                |
| ---- | -------------- | --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `01` | `me`           | `MeChapter`           | `portrait` → `name` → `stats`                                                                               |
| `02` | `projects`     | `ProjectsChapter`     | `spotlight` (`project-image:docsdrive`, `project-image:vaani`, `project:nyaylink`, `project:sword-history`) |
| `03` | `certificates` | `CertificatesChapter` | `certificates` (stacked cards; `certificates-count` behind `?certsDots=count`)                              |
| `04` | `robotics`     | `RoboticsChapter`     | `robotics` (procedural robot arm silhouette; coming-soon / live via `src/content/robotics.ts`)              |
| `05` | `opensource`   | `OpenSourceChapter`   | `opensource` (contribution grid silhouette; coming-soon / live via `src/content/openSource.ts`)             |
| `06` | `track-record` | `TrackRecordChapter`  | `hackathons`                                                                                                |
| `07` | `contact`      | `ContactChapter`      | `hello`                                                                                                     |

Each chapter opens with a `<ChapterCard>` wrapped inside `<ChapterTransition>`, keeping `Stage` particle fallback elements intact until `html[data-v4-gl]` marks WebGL active. `SectionCounter` displays `NN · <Chapter>` (`03 · Certificates`), and `CommandPalette` exposes a **"Go to chapter"** group alongside particle and audio controls.

### Compressed home reel

`reel.css` shares one fixed canvas between the outline layers of the editorial layout. The base title crosses behind the canvas. A clipped, aria-hidden copy draws the upper edge in front. The hero uses the same depth split across its three staggered lines. Body copy and controls sit above both layers, and short-lived slabs can cross between the letters without intercepting clicks. Space Grotesk is self-hosted through `next/font/local`; the OFL is bundled with the font. [Space Grotesk source and license](https://github.com/floriankarsten/space-grotesk)

Outside chapter flights the sim carries the change in anchor position into both ping-pong passes. When an anchor leaves the viewport, its formation shrinks and stays near the visible edge while the reader moves through longer content. The Projects spotlight stays aligned to its actual disc. More builds has its own Work formation. The track record covers technologies and GitHub activity, with project cards in Projects.

`ReelChrome` connects an analyser to Howler's master gain while sound is enabled and updates the DOM meter through the existing frame ticker. The contact tab moves into the phone's bottom controls. The current camera move offsets the guide rings through the same frame driver, and the guide remains fixed for reduced motion.

### ChapterTransition (`src/components/v4/ChapterTransition.tsx`) & adding one

Every chapter opener is driven by a scrubbed GSAP `ScrollTrigger` running over existing content (0.58 viewport heights on desktop and 0.38 on phones) that runs cleanly in both directions once `intro === "live"`:

- `ChapterTransition` writes normalized progress (`0..1`) into `v4Signal.transition` (`id`, `progress`, `variant`, `simple`) and synchronously updates CSS custom properties (`--tx-p`, `--tx-card`, `--tx-env`, `--tx-beat-p`, `--tx-bh-*`) with zero React re-renders.
- `DotsSim` / `DotsPoints` read `uTxId`, `uTxProgress`, `uTxVariant` (`?transition=b` variants on `02` and `03`), and `uTxSimple` (disables heavy z-flight and fragment streaks on phones and `low` tier).
- Anchor navigation (`Header`, ⌘K, `/#section` arrival) reads `section.dataset.txEndY` inside `scrollToElement()` (`src/lib/lenis.ts`) so programmatic jumps land cleanly on the settled chapter card with zero stuck transition state.
- `prefers-reduced-motion: reduce` disables pinning and particle flight, replacing each transition with a `300ms` CSS opacity cross-fade (`data-tx-phase="reduced"`).

To add a new chapter transition:

1. Add the section id to `v4Sections` / `sectionLabels` (`src/lib/v4/store.ts`) and assign the next numeric index in `TX_NUMERIC_ID` (`ChapterTransition.tsx`).
2. Add its GPU displacement branch to `computeTransitionTarget()` in `src/lib/dots/shaders.ts` and any highlight tint to `pointsVertexShader`.
3. Render its synchronized DOM overlay inside `ChapterTransition.tsx` reading `--tx-p` / `--tx-env` and wrap the section's `<ChapterCard>` in `<ChapterTransition id="...">`.

### Spotlight stage (`src/components/v4/ProjectsSpotlight.tsx`)

- **Disc & sync:** `ProjectsSpotlight` tracks `.v4-spotlight-circle`'s viewport bounds to sync `.v4-spotlight-disc` CSS variables (`--spot-x`, `--spot-y`, `--spot-size`, `--spot-scale`) on `.v4-backdrop-light` (`z-index: 0`) alongside `v4Signal.spotlight` (`cx`, `cy`, `radiusWorld`, `tone`, `lens`). Leaving to `/work` or `/work/[slug]` triggers `dispatchSpotlightExit()` to collapse the disc smoothly into the pointer/click coordinates.
- **Hotspots, keyboard & mobile:** Desktop pairs sticky scroll-stepping (`143svh` track, `>= 768px`) with 4 flanking hotspot buttons (`ArrowUp/Down/Left/Right`, `Home`, `End`, `Enter` to toggle brief, `Esc` restoring focus). When open, the hotspots dock onto the left rail (`01`–`04`) so the brief drawer sits beside the disc without overlap. Under `768px`, the spotlight renders at full width above a horizontal snap chip strip (swipe switches project, tap opens the bottom sheet).

### Character controls

`src/components/v4/character/` owns the native command dialog, visual-only label scrambling, pointer eye favicon, type-anywhere, the contact button, and the 45-second idle field. Particle commands are available when the homepage canvas is running. The archive and case pages offer navigation, sound and email through the same palette. Focus returns to the opener when the dialog closes. Typing effects ignore editable controls and modal dialogs.

`showText` resolves a transient texture pair without registering or persisting the visitor's text. The stage keeps only the two transient formations currently referenced and disposes them on release, tier change or unmount. `DotsEmission` draws falling letter dots from a fixed GPU buffer in the existing R3F canvas, using the stage clock. The idle field releases back to the current scroll formation on input, tab visibility changes or reduced-motion preference.

### Pin-art portrait

The portrait reserves the first 156², 96², or 59² sim texels as a regular grid on high, mid, and low. Luminance sets tip depth and bone shading. The shader lights front and side faces separately, filters the face dots by projected pixel size, and applies a narrow red/cyan edge split. Simulated velocity extends and twists disturbed pins while steady pins keep their alignment. The mouse gives the portrait a local orbit around its DOM anchor. Touch uses device orientation only where the browser supplies it without a permission dialog.

Over the portrait, the sim springs along the pin axes. Hover presses the field with a travelling ripple, taps send a wave, and a hold pulls nearby pins into a cone. The portrait shares its slots with voxel formations. Points still draw project formations, burst dust, and typed effects. If an unlocked low tier falls below 55 FPS while drawing slabs, it keeps the point renderer before considering a 2D downgrade. Reduced motion keeps the relief static and crossfades it. The debug panel reports the active pin count and exposes width, length, and dot spacing.

### Voxel formations and the scroll camera

`voxelFormation.ts` samples rasterized glyph coverage on a tier-sized lattice and voxelizes the existing procedural card, robotics, and contribution-grid silhouettes in three axes. Its targets carry a slab pitch and an occupancy mask in the color texture's alpha. To add a shape, set `voxel: true` on a registered text or procedural-points source and add the usual `data-dots` anchor. Settled voxel targets have no curl drift. The sim increases spring strength and applies a small correction near rest so large anchor jumps still resolve to the grid. Projects keep their existing image and text spotlight modes, and typed phrases still use the Points renderer.

The stage reads each chapter's refreshed scroll bounds and gives `cameraRig.ts` its progress in the existing R3F frame. This also resolves direct jumps that cross several ScrollTrigger boundaries in one frame. Chapter stations include world position and focal settings. Camera pushes go through a ring assembled from the same instance slots, and Robotics uses a wider side arc. As slabs leave the ring, staggered turns and z offsets make some pass the camera. Reduced-motion mode uses the fixed camera and a formation crossfade.

The simulation and `elementToWorld` remain in the stage's local z = 0 plane. The render group translates to the current station. At a settled chapter the camera-to-station distance compensates for FOV, preserving the size and position of DOM anchors. During a camera push, the existing chapter transition uses a stage-centred anchor. Pointer forces are suspended during that move. Screen-space impact rings, typed particles, and DOM controls stay outside the translated group.

### Sound and resource lifecycle

`V4Shell` binds `src/lib/v4/sound.ts` after the site goes live. Bursts use a low-pitched section blip, cross-section morphs get at most one whoosh per section change, and settled formations tick. The fourth contact-button press emits `signal:chaos-climax` before the burst and reserves the next cue slot for the ding. A single 80 ms gate covers one-shot sounds, and the audio pack loads only after sound opt-in. The 2D fallback uses the section blip on section change.

The stage caches anchor and body-copy bounds in document coordinates, refreshing them on resize and ScrollTrigger refresh. A formation cache lookup uses the grid size and an existing identifier. Clearing a size releases its textures and prevents pending samples for that size from creating new textures after teardown. The interface in `dots/api.ts` gets its formation list from the loaded controller, keeping Three.js in the lazy stage chunk.

### Events, tiers & reduced motion

- **Events (`dots.on`):** `"morph"` fires when `(from, to)` transitions start; `"formed"` fires when `t` settles at an anchor (`<= 0.005` or `>= 0.995`) or finishes `morphTo`; `"burst"` fires on tap/click shockwaves, `dots.burst()`, and `dots.pulse()`. Note the 80ms cooldown in `src/lib/v4/sound.ts` when wiring audio cues.
- **Tiers & fallback (`src/lib/gpuTier.ts`):**
  - `high`: `512²` (262,144 dots, `dpr: [1, 2]`)
  - `mid`: `256²` (65,536 dots, `dpr: [1, 1.5]`)
  - `low` (and mobile): `128²` (16,384 dots, `dpr: [1, 1.5]`)
  - `2d`: No WebGL2, missing `EXT_color_buffer_float` / `EXT_color_buffer_half_float`, or `MAX_VERTEX_TEXTURE_IMAGE_UNITS === 0` — skips `<Canvas>` and keeps the static portrait, typographic formations, and work covers visible.
  - **Adaptive downgrade:** While `intro === "live"`, tab is visible, and canvas is on screen, if rolling 2s FPS stays `< 45`, `Stage` steps down `high → mid → low → 2d`.
- **Touch gestures:** Passive listeners on `window` preserve native scroll. Touch positions keep updating through `touchmove` after the browser cancels pointer gestures; tap (`< 180ms`, `< 14px` movement) = shockwave blast, touch drag = repel, steady long-press (`>= 180ms`) = orbital attract, `pointerup`/`pointercancel` = release with overshoot.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Pointer forces, turbulence, tilt, and particle flight are disabled; formations cross-fade cleanly in place (`opacity` dips to `0` at `t = 0.5` where positions swap cleanly).

### Light render mode & Spotlight disc

- **`DotsPoints.setRenderMode("dark" | "light")`:** When `uTone >= 0.15`, `DotsPoints` switches `ShaderMaterial.blending` from `AdditiveBlending` to `NormalBlending` so ink particles (`#0b0b0c`) plus accent sparks (`#ff4f1f`) render crisp and un-washed over bone (`#ece9e2`). `DotsPoints.dispose()` resets uniforms and disposes shader materials and geometry cleanly.
- **Spotlight disc masking (`uSpotDisc`):** `v4Signal.spotlight` passes the viewport-aligned circular bone spotlight's world center and radius (`cx`, `cy`, `radiusWorld`) each frame with zero heap allocations. Inside the disc (`discMask`), particles invert toward `uInk` with boosted alpha contrast; outside the disc over `#0b0b0c`, ambient dust stays bone-colored.
- **Soft cursor lens (`uLens`):** Inside the spotlight, `velocityFragmentShader` softens tangential swirl (`×0.12`) and widens radial lens displacement (`×1.55`), while `pointsVertexShader` swells points near `uPointerWorld` (`×1.36`) like an optical magnifier.
- **Debug switches:** `?dots=debug&tone=light|dark` forces light/dark render mode; `?dots=debug&workDots=auto|image|text` switches featured project sampling between the per-project spotlight pick (`docsdrive`/`vaani` dark-sampled images, `nyaylink`/`sword-history` display typography) and forced modes.

### Gotchas & conventions

1. **Tone inversion (`ProjectsSpotlight`):** `DotsStage` drives `uTone` and `uSpotDisc` from `v4Signal.spotlight` as the bone disc opens and collapses on Chapter `02 Projects` (unless overridden via `dotsConfig.toneMode`).
2. **Data-driven content:** Keep `siteFormations.ts` reading counts and titles from `src/content/site.ts` and `src/content/certificates.ts`.
3. **Interactive controls vs shockwaves:** Clicks on `a`, `button`, `input`, `textarea`, `select`, `summary`, `[role="button"]`, `[contenteditable]`, open dialogs, and `[data-dots-debug]` are ignored by hold and blast.
4. **No `window.scrollTo` while Lenis is active:** Use `scrollToElement()` from `@/lib/lenis` for programmatic jumps so Lenis stays in sync with `ScrollTrigger`.
5. **URL debug switches:** `?dots=debug` opens the tuning panel; `?dots=debug&tier=high|mid|low|2d` locks a tier for testing; `?dots=debug&sample=dark|bright` switches portrait sampling; `?dots=debug&workDots=auto|image|text` switches Spotlight formations; `?dots=debug&certsDots=cards|count` switches Certificate formations; `?dots=debug&tone=auto|dark|light` switches light render mode.

## Accessibility & Performance Safeguards

- `Preloader` runs with `role="dialog" aria-modal="true"`, traps `Tab` focus between its two sound buttons until entered, and respects `prefers-reduced-motion: reduce`.
- WebGL `<canvas>` and decorative crosshair SVG overlays sit in `aria-hidden="true"` layers; all portfolio copy remains real semantic DOM text; `2d` fallback preserves the static portrait image with zero canvas overhead.
- Contact and certificate dialogs lock Lenis smooth scrolling cleanly while open.
- Simulation pauses automatically when `document.hidden` is true, when the canvas leaves the viewport (`IntersectionObserver`), or during `webglcontextlost`, and rebuilds on `webglcontextrestored` or route return from `/work/[slug]`. If restoration does not arrive within 3.5 seconds, the stage stays 2D.
