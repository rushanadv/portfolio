# Phase 12: Cinematic intro + voiceovers, "Into the Eye" transition, compact work, real flow

Paste everything below the line into your coding assistant. It's big, so if your assistant struggles, send one part at a time (A → B → C → D → E).

---

You're working on the SIGNAL portfolio (Next.js 15 App Router, TypeScript, R3F, the custom ASCII post-process, GSAP ScrollTrigger plus Lenis, Howler, Zustand).

The owner's feedback on the current build:
- "the face disappear animation is bad, nothing crazy"
- "I hate how the work is shown, compact it"
- "the flow has nothing special"
- "I want really crazy animations after the boot sequence, with good voiceovers"

Previous attempts were too subtle. **This phase is about big, unmistakable, smooth moments.** Small tweaks to existing effects don't count.

**Keep:**
- the glyph portrait (`PortraitMesh.tsx` shader, the springs and gaze in `AvatarBust.tsx`)
- the ASCII pass
- the boot terminal
- the sound system

Extend them; don't rewrite them.

**Global rules:**
- Every scroll-driven effect is deterministic, with no per-frame randomness, so scrubbing back replays it exactly.
- Use `scrub: 1.2`. Lenis and ScrollTrigger share one clock:
  - `lenis.on('scroll', ScrollTrigger.update)`
  - `gsap.ticker.add(t => lenis.raf(t * 1000))`
  - `lagSmoothing(0)`
- Pins use `anticipatePin: 1`.
- Don't change the ASCII `cellSize` mid-animation.
- Keep 60fps on an M1. Do the heavy lifting in shaders.
- Under `prefers-reduced-motion` or on the low GPU tier, use a calm version: crossfades, no camera flights.

## A. The Ignition: a cinematic intro after the boot sequence (about 12s, skippable)

### 0. Audio unlock gate

Browsers block audio until the visitor interacts. So the boot sequence ends with a full-screen prompt:

```
> SIGNAL READY
> [ CLICK / PRESS ANY KEY TO CONNECT ]   (sound recommended)
```

Plus a small `enter silently` link. The click unlocks Web Audio and starts the Ignition. Store `signal:intro-seen` in localStorage:
- returning visitors get a 2.5s short version (beats 5–6 only)
- a `Skip ↵` button is always visible

### The beats

Drive them with one GSAP master timeline, with sound and voice cued from the timeline.

1. **Collapse (0–0.6s).** The boot text implodes into a single horizontal white line (CRT power-off in reverse), then into a dot. Silence for 0.3s, then a deep sub drop (`ig-sub-drop`).
2. **Heartbeat (0.6–2.2s).**
   - The dot is a single glyph `@` that pulses with a heartbeat sound (`ig-heartbeat`, two beats).
   - Each beat sends a shockwave through the ASCII pass.
   - **VO 1** (system voice, whispered): "Signal detected."
3. **Hyperspace (2.2–5s).**
   - The glyph splits into thousands of glyphs that rush at the camera like a starfield jump. Use instanced quads from the glyph atlas, depth-sorted, with velocity streaks.
   - Speed ramps up exponentially. The screen edges gain chromatic aberration (smooth, not random).
   - Sound: `ig-hyperspace` riser.
   - **VO 2:** "Decrypting identity…"
4. **Name slam (5–7.5s).**
   - Everything stops dead: a 3-frame white flash, then silence for a beat.
   - Giant letters `RUSHAN ADVANI` (display font, full viewport width) assemble from the glyph swarm. Each letter slams in with its own impact (`ig-impact` ×3 variations, pitched up per letter) and a small camera shake.
   - The letters then scramble into the tagline: "I build things that feel alive".
5. **Face materialise (7.5–10.5s).**
   - The letters disintegrate into particles that fly into the shape of the face. Use the same `portraitPoint()` mapping, so the particles land exactly on the mesh's surface.
   - The face appears first as glowing contour lines (the depth map quantised into rings), then fills into the full ASCII portrait.
   - **The eyes start closed:** darken the eye region in the shader. Then they open with a blink, look around once, and lock onto the cursor.
   - **VO 3:** "Hey. I'm Rushan." This is the owner's cloned voice if it exists (see part E), otherwise the system voice.
6. **Hand-off (10.5–12s).**
   - The HUD and nav build themselves line by line (borders draw with stroke animations, text decrypts).
   - The hero stats count up.
   - The background soundtrack fades in.
   - Scroll unlocks. A small `scroll ↓` hint pulses with the heartbeat.

Put everything in `src/components/intro/` (`Ignition.tsx`, `ignitionTimeline.ts`, `HyperspaceGlyphs.tsx`). Scroll is locked (Lenis `stop()`) until the hand-off. Skip jumps the timeline to its end with a 300ms crossfade.

## B. Hero → About: "Into the Eye" (replaces the current disappear transition completely)

**Delete:** the current disappear / contour / detonation code and the mesh-to-points swap.

Pin the hero for `+=200%`. One `progress` value (0→1) drives the beats below.

1. **0–0.12, notice.** The portrait stops following the cursor, eases to face the camera dead-on and narrows its eyes slightly. A faint `TARGET LOCKED` decrypts once (deterministic). Sound: `tr-lock`.
2. **0.12–0.45, dive.**
   - The camera pushes into the **left eye**, using the `eyeUv` anchor via `portraitPoint`.
   - Field of view widens and the distance closes on an `expo.in` curve, so the eye grows from small to filling the whole screen.
   - The rest of the face streaks past the screen edges (radial smear in the ASCII pass, strength from camera velocity).
   - The iris glyphs become huge.
   - Sound: `tr-dive` riser, its rate tied to progress.
3. **0.45–0.70, inside the iris.**
   - The pupil fills the screen as black.
   - Inside it, concentric rings of glyphs (the iris pattern) rotate in alternating directions and recede, forming a tunnel. Extend `GlyphTunnel.tsx` with an iris-ring mode.
   - The soundtrack's lowpass filter sweeps open.
4. **0.70–0.88, shatter reveal.**
   - The ASCII screen breaks into tiles: an instanced grid of quads, one per ASCII cell, sampling the rendered frame.
   - Tiles flip and fall away in 3D, each with a delay based on its distance from screen centre, so a shockwave spreads outward. Fixed per-tile seed for rotation.
   - Behind them, the About section is already there.
   - Sound: `tr-shatter`, a glassy digital crumble.
5. **0.88–1, land.** The About title decrypts; the bio words fade in one by one with their highlights.

**Acceptance check:** take screenshots at progress 0.1, 0.3, 0.55, 0.8 and 1.0. Each must look completely different from the others. If two look alike, it's too subtle; push it further. Scrubbing backwards must rebuild the face perfectly.

## C. Work: compact "Broadcast Deck"

Replace the current one-big-section-per-project layout with a **single pinned section about 1.5 viewport-heights long.**

**Desktop layout**
- **Left 45%: a tight channel list.**
  - Each row: `CH.01  DocsDrive    docs drift engine    2026  ↗`, about 28px.
  - The active row is highlighted in the theme accent, with a thin animated progress bar under it.
- **Right 55%: a single CRT "monitor"** (rounded screen, slight barrel distortion, scanlines) showing the active project's cover:
  - it appears through the ASCII effect, then resolves into the real image over 400ms
  - a static-noise burst plus `channel-switch` sound plays between projects
  - the monitor tilts subtly toward the cursor
- **Under the monitor:** the one-line summary, stack tags, and `[ VISIT ]` and `[ CASE FILE ]` buttons.

**Behaviour**
- **Scroll:** while pinned, scroll scrubs through the projects, one channel per about 35% of the pin. The rows auto-activate.
- **Hover/click:** hovering or clicking a row also switches channels; clicking unpins and goes to the case page.
- **Keyboard:** arrow keys move through channels while focused.
- **Footer row:** `+ N more in the archive →` links to the `/work` page if it exists (otherwise to the first project's case page).
- **Only featured projects appear here:** add `featured?: boolean` to `Project`, and mark DocsDrive, Vaani and NyayLink.
- **Mobile:** a horizontal snap carousel of compact cards (cover with title and one line), no pin.

**Remove the old Work layout code.** The case pages at `/work/[slug]` stay.

## D. Flow: make the site one continuous transmission

Right now it reads as separate sections. Make it one journey.

1. **Chapters.** Rename the nav and section labels into a story, keeping the anchors:

   | Chapter | Section |
   |---|---|
   | 00 BOOT | boot |
   | 01 IDENT | hero |
   | 02 SIGNAL | about |
   | 03 BROADCASTS | work |
   | 04 TOOLKIT | stack |
   | 05 LOG | experience, "coming soon" |
   | 06 UPLINK | contact |

2. **Chapter rail.**
   - A fixed vertical rail on the right edge with the 7 chapter ticks.
   - The current chapter label decrypts when you enter it.
   - A thin line fills with overall scroll progress.
   - Clicking a tick jumps there with a quick glyph wipe.
3. **One camera, one world.** The WebGL canvas never resets between sections. Each section is a "station" the camera glides to: the camera position and the background glyph field are interpolated by scroll across the whole page, so the background is always moving somewhere instead of switching.
4. **A different transition at every boundary.** Never repeat one:
   - **IDENT → SIGNAL:** Into the Eye (part B).
   - **SIGNAL → BROADCASTS:** the About text gets "sucked" into the CRT monitor. The words scale down and fly into the screen's position, and the monitor turns on.
   - **BROADCASTS → TOOLKIT:** the monitor powers off (CRT collapse to a line), and the line drops and becomes the floor the stack items fall onto.
   - **TOOLKIT → LOG:** the stack items get swept off-screen by a horizontal glitch wipe, revealing the git log terminal.
   - **LOG → UPLINK:** the terminal zooms until a single blinking cursor fills the screen, which becomes the contact terminal's cursor.
5. **Rhythm.** Alternate heavy pinned moments (hero, work) with fast free-scrolling (about, toolkit, log). Total page length should be about 7–8 viewport-heights. Remove any dead scroll space.
6. **Finale.**
   - In UPLINK, the face returns small in the corner, watching.
   - Scrolling past the end shows `END OF TRANSMISSION`, and the voice says the outro line.
   - A `[ REWIND ]` button plays `vhs-rewind` and smooth-scrolls to the top, with a VHS tracking-lines overlay.
7. **The "Coming soon" experience** stays, styled as `05 LOG`.

## E. Voiceovers and new sounds with ElevenLabs

Use the existing `scripts/generate-sounds.ts` and `scripts/sounds.manifest.ts`. The key goes in the shell only, never in .env:

```
ELEVENLABS_API_KEY=... npx tsx scripts/generate-sounds.ts --only <id>
```

### Voices

1. **System voice (SIGNAL).**
   - Create it with ElevenLabs **Voice Design**: "A calm, intimate, slightly breathy androgynous AI voice, close to the microphone, deep and warm, subtle digital texture, speaks slowly and confidently like a sci-fi ship computer that is also your friend."
   - Generate the 3 previews, have the owner pick one, save it, and store the `voice_id` in the manifest.
2. **Owner voice (optional, best flex).** If the owner records 1–2 minutes of clean speech, create an **Instant Voice Clone** called "Rushan" and use it for the lines marked (R). If no clone exists, fall back to the system voice.

Use model `eleven_v3` with audio tags for performance.

### Lines

Generate 3 takes each and keep the best. Name the files `vo-*.mp3` / `.webm`.

| id | voice | text |
|---|---|---|
| vo-detected | SIGNAL | `[whispers] Signal detected.` |
| vo-decrypt | SIGNAL | `Decrypting identity… [short pause] match found.` |
| vo-hey | (R) | `[casual] Hey. I'm Rushan.` |
| vo-dive | SIGNAL | `[whispers] Look closer.` (plays at the start of the eye dive, first time only) |
| vo-broadcasts | SIGNAL | `Incoming broadcasts.` (first time entering BROADCASTS) |
| vo-log | SIGNAL | `[amused] Log empty. For now.` |
| vo-uplink | (R) | `So… let's build something crazy together.` |
| vo-outro | SIGNAL | `End of transmission. [whispers] Come back soon.` |

Keep the existing `voice-boot`, `voice-crash`, `voice-hire-me` and `voice-god-mode` lines, but regenerate them with the new SIGNAL voice so they all match.

Post-process the voice: a light radio band-pass (about 180Hz–7kHz) at 20% wet, a short plate reverb, and normalise to −16 LUFS. Play each section line only once per visit, remembered in sessionStorage. Duck the music to 0.08 during voice.

### New sound effects (3 variations each)

| id | prompt |
|---|---|
| ig-sub-drop | deep cinematic sub bass drop, clean, 2s |
| ig-heartbeat | two slow heavy heartbeat thumps, processed, digital edge, 1.6s |
| ig-hyperspace | hyperspace jump riser, accelerating whoosh with digital glitch shimmer, 3s, ends abruptly |
| ig-impact | massive punchy cinematic hit, metallic digital transient, short tail, 1s |
| tr-lock | targeting system lock-on beep sequence, three rising tones, 0.8s |
| tr-dive | smooth deep dive riser with airy whoosh, 3s |
| tr-shatter | glassy digital shatter crumble, thousands of tiny tiles falling, 1.5s |
| ui-tick | very soft tiny click, 0.1s |

Wire them into the timelines above. Update `public/sounds/manifest.json` and `audioManifest.ts`. Lazy-load everything after the boot sequence except the intro sounds, which preload while boot runs.

## Finish

- `npm run typecheck`, `npm run lint` and `npm run build` must pass.
- In the browser:
  - play the full intro, skip it, and reload as a returning visitor
  - scroll the whole site slowly and quickly, both directions
  - test the work deck with scroll, hover and keyboard
  - test with sound on and off
- Capture the 5 acceptance screenshots from part B.
- Report what changed, file by file.
