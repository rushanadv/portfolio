# Phase 11: Work sector, smooth hero transition, sound upgrade

Paste everything below the line into your coding assistant.

---

You're continuing the SIGNAL portfolio (Next.js 15 App Router, TypeScript, R3F, the custom ASCII post-process, GSAP ScrollTrigger and Lenis, Howler). Keep everything that works.

**Do not rewrite:**
- the portrait shader in `PortraitMesh.tsx`
- the spring and gaze logic in `AvatarBust.tsx`

Extend them only. Calm fallbacks for `prefers-reduced-motion` and low GPU tiers are still required.

## 1. Work becomes its own section: a short preview on the homepage, everything on /work

The homepage should only tease the work. The full list lives on a dedicated route.

**Data**
- In `src/content/site.ts`, add `featured?: boolean` to `Project`.
- Mark DocsDrive, Vaani and NyayLink as `featured: true`.

**Homepage (`Work.tsx`)**
- Show only featured projects, at most 3, in the current channel style.
- End with a big call to action: an oversized `ENTER THE ARCHIVE →` row with the project count (for example `04 SIGNALS ON FILE`).
- On hover, the arrow stretches and the row's text scrambles. On click, play `archive-open` (see part 3) and navigate to `/work`.

**New `/work` route (`src/app/work/page.tsx`)**
- An index page of all projects, styled as a full-screen "archive / channel guide".
- **Layout:** a large list of rows: `NN  TITLE  ROLE  YEAR  STACK  ↗`, set in the display font at about 8–10vw.
- **Hover a row:**
  - the cover follows the cursor as a floating preview that tilts in 3D toward the cursor
  - the preview renders through the ASCII effect for about 200ms, then resolves into the real image
  - the other rows dim
- **Filter chips** by stack tag, with a FLIP animation when the list reorders. Use GSAP Flip, which is already in the GSAP package.
- Each row links to the existing `/work/[slug]` case page.
- **Entering /work:** the homepage CTA expands into a full-screen wipe, then the rows stagger in from the bottom with a quick scramble.
- **Leaving /work:** a back link `← SIGNAL` returns to the homepage, scrolled to `#work`.
- Add it to `sitemap.ts`, and give it its own metadata and OG title.
- The nav `Work` link still scrolls to `#work` on the homepage. Add a small `[ALL]` link next to it that goes to `/work`.

## 2. Hero → About: fix the glitchiness, then make it smooth and wilder

### Why it looks glitchy now

Fix every item below first.

1. **Raw scrub.** The hero timeline uses `scrub: true`, so every uneven Lenis frame shows up as a jump. Use `scrub: 1.2`.
2. **Lenis and ScrollTrigger aren't properly synced.** Drive both from one clock:
   - `lenis.on('scroll', ScrollTrigger.update)`
   - `gsap.ticker.add(t => lenis.raf(t * 1000))`
   - `gsap.ticker.lagSmoothing(0)`

   Add `anticipatePin: 1` on the pinned hero.
3. **Mesh → points swap.** The portrait is crossfaded to a separate Points system over about 3% of progress (`portraitHandoff`, 0.15–0.178). That's only a few pixels of scroll, so it pops. **Remove the swap entirely.** Do the whole transition inside one object (see the new concept below), so no crossfade is ever needed.
4. **ASCII `cellSize` changes mid-transition.** Changing the cell size moves the whole glyph grid, which reads as a glitch. Keep `cellSize` constant. If you want the glyphs to get bigger, scale the content, not the grid.
5. **Random-per-frame effects tied to scroll.** Tear bands, chromatic jitter and the per-frame random scramble on `TARGET LOCKED` re-randomise every frame. Make all randomness deterministic: seed it from `floor(progress * N)` or use smooth noise, so scrubbing produces the same frames in both directions.
6. **Title skew.** Title skew via CSS variables, updated on every ticker frame, fights the pin. Clamp it to ±3deg, and disable it inside pinned ranges.

### New concept: "Contour Dive" (replaces lock-on → detonation → wormhole)

One continuous, smooth, very cinematic move. Pin the hero for `+=160%` and drive `progress` (0→1) with the eases noted below.

1. **0.00–0.12, lock.**
   - The head eases (no snap) to face the camera.
   - The eyes glow up.
   - A clean decrypt of `TARGET LOCKED`, deterministic.
2. **0.12–0.40, contour split.**
   - In the existing portrait vertex shader, quantise depth into about 18 slices (`floor(depth * 18)`).
   - Each slice pushes forward in z by `sliceIndex * spread * ease(progress)`, so the face separates into a stack of floating topographic layers, like an exploded contour map of your face.
   - The edges of each layer glow (rim on the step edges).
   - Everything stays one mesh, so it's perfectly smooth.
3. **0.40–0.65, rotate into terrain.**
   - The whole stack rotates about 80° on X and flattens, so the face becomes a glowing glyph landscape seen from above, with contour lines visible.
   - The camera rises and tilts down.
   - The light that followed the cursor now sweeps across the terrain.
4. **0.65–0.90, fly-over.**
   - The camera glides forward low over the terrain.
   - Scroll speed adds subtle velocity streaks in the ASCII pass. These must be smooth, with no random noise.
   - The terrain's far edge fades into the background glyph field.
5. **0.90–1.00, land.** The terrain dims into the background, and the "About" title decrypts in as the camera settles.

**Rules for this sequence**
- Ease everything with `power3.inOut` or `expo.inOut`.
- Reversing the scroll must replay the sequence exactly backwards.
- The vertex shader does all the work, from uniforms (`progress`, `slices`, `spread`, `tilt`). No CPU work per vertex.
- **Reduced motion:** a simple crossfade.
- **Low tier:** skip the terrain flight. Do the contour split, then fade.
- Remove the now-unused Points / detonation code and its geometry.

## 3. Sound: 2 new effects and a real background soundtrack

Use the existing generator, `scripts/generate-sounds.ts` with `scripts/sounds.manifest.ts`. Add entries to the manifest, and run it with the key in the shell only (never in .env):

```
ELEVENLABS_API_KEY=... npx tsx scripts/generate-sounds.ts --only <id>
```

Keep the same ffmpeg post-processing: trim, normalise loudness, .webm plus .mp3.

### New sound effects

- **`contour-riser`**
  - ElevenLabs prompt: "smooth cinematic sub riser with soft digital shimmer, building tension, no impact, 4 seconds"
  - Behaviour: play it when hero progress crosses 0.12 going down, and tie its Howler `rate` (0.85→1.15) and volume to `progress`. Scrolling back fades it out.
  - Add a soft `contour-land` tail: "deep soft sub thump with airy digital sparkle tail, 1.5 seconds", played at progress 0.95.
- **`archive-open`**
  - ElevenLabs prompt: "futuristic vault door unlocking, layered mechanical clicks then a clean digital whoosh, 1.2 seconds"
  - Play it on the ENTER THE ARCHIVE click. The /work row hover gets a very quiet tick, reusing `ui`.

### Background soundtrack (replaces the thin `ambient-bed`)

- Generate with the ElevenLabs Music API through the SDK (the `music` / compose endpoint), as `soundtrack-standby`, about 120s.
- **Prompt:** "Dark minimal ambient electronica for a futuristic portfolio website. 84 BPM. Warm analog pads, soft sub bass pulse, gentle glitchy granular textures, distant tape-saturated piano notes, subtle vinyl/CRT hiss. Calm, confident, mysterious, hypnotic, no drums drop, no vocals, no build-ups, steady energy, seamless loop."
- Generate 2 variations, pick the better one, and save the other as `soundtrack-standby-alt` in case.
- **Make it loop seamlessly:** crossfade the tail into the head with ffmpeg (`acrossfade`, about 3s), and normalise to about −20 LUFS. It's background music.

**Runtime (`src/lib/audio.ts`)**
- Start the soundtrack after the boot sequence completes, with a 4s fade-in to volume 0.22, only when sound is on.
- Keep `hum-loop` underneath at very low volume.
- Duck the soundtrack to 0.08 during voice lines and the crash sequence. Restore it with a 1.5s fade.
- **Make it reactive.** Run the music through a Web Audio `BiquadFilter` lowpass (Howler exposes `Howler.ctx`):
  - idle: about 2.5kHz
  - while scrolling fast: opens to 12kHz
  - on the /work archive: slightly brighter
  - during the hero contour dive: sweeps from 1.5kHz to 12kHz with progress
- Pause with a fade when the tab is hidden, and resume on return.
- Remember the on/off state in localStorage.
- Lazy-load the music file. Never block boot on it.
- Update `public/sounds/manifest.json` and `audioManifest.ts`. Delete `ambient-bed` only once the new track works.

## Finish

- `npm run typecheck`, `npm run lint` and `npm run build` must pass.
- Then test in the browser:
  - scroll the hero slowly and quickly, both directions
  - enter and leave /work
  - toggle sound
- Report what changed, file by file.
