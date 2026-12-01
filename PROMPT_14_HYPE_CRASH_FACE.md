# Phase 14: Preloader hype sound, crazier crash, a non-generic face exit, Stack "coming soon"

Paste everything below the line into your coding assistant.

---

## Rules: read first

- **Step 0.** Commit the current working tree as a checkpoint: `git add -A && git commit -m "Checkpoint before Phase 14"`.
- **Do NOT change how the preloader looks or animates.** That means `BootSequence.tsx`, the "[ PRESS ENTER ]" screen and the "[ ENTER ]" face gate. The owner loves them. Part 1 adds **sound only**.
- **Don't touch anything else that works:** About, Work / WorkDeck, Experience, Contact, the portrait shader and the ASCII pass, except where a part below says so.
- **Do the parts in order and commit after each one.** Before each commit:
  - run `npm run typecheck`, `npm run lint` and `npm run build`
  - click through boot → PRESS ENTER → crash → ENTER → scroll the whole page
- **New sounds** go through the existing `scripts/sounds.manifest.ts` and `generate-sounds.ts`. Pass the ElevenLabs key in the shell only:

  ```
  ELEVENLABS_API_KEY=... npx tsx scripts/generate-sounds.ts --only <id>
  ```

  Generate 3 variations each and keep the same ffmpeg post-processing. If a sound file is missing at runtime, skip it silently.
- Keep reduced-motion and low-GPU fallbacks for any new visuals.

## Part 1: Hype the preloader with sound (more bass, from second one)

The visuals stay identical. Build a layered soundscape that follows the boot progress.

| id | ElevenLabs prompt | When |
|---|---|---|
| boot-sub-boom | "massive deep cinematic sub bass boom, clean, long rumble tail, 3s" | the very first frame of the boot |
| boot-drone | "dark pulsing bass drone with rising tension, analog synth, seamless loop, 8s" | loops from the boom until 100%. Its volume and a lowpass filter (300Hz → 4kHz) follow the loading progress, so it opens up as the bar fills |
| boot-kick | "punchy distorted 808 kick with short sub tail, 0.6s" | layered on every "OK" line, on top of the existing `boot-ok` |
| boot-riser | "aggressive cinematic riser, white noise plus synth sweep, builds to a peak, 3s, ends abruptly" | starts when progress passes about 70%, timed to end exactly at 100% |
| boot-drop | "huge bass drop impact with reversed cymbal swell before it, distorted sub, 2s" | on "SYSTEM READY", 100% |
| boot-standby | "slow heavy heartbeat sub pulse with faint digital crackle, seamless loop, 4s" | loops quietly while waiting on [ PRESS ENTER ], then cuts the instant Enter is pressed |

Wire it in `src/lib/audio.ts` with a `startBootSoundscape()` / `setBootProgress(p)` API, called from the existing boot progress hook. Don't edit BootSequence's markup or animation.

**Autoplay:** browsers block audio before the first click or key. Queue the soundscape and start it on the first `pointerdown` or `keydown`, jumping to the current progress: play the boom, then fade in the drone at the right level. Don't add any visible "enable sound" UI.

Respect the sound on/off preference. Keep the drone at about −18 LUFS, so it's punchy but not painful.

## Part 2: Crazier CRITICAL ERROR crash after pressing Enter

The current crash (in `CrashSequence.tsx`) is: alarm and voice → alert → tear → CRT off → blackout, about 2s. Keep that as the **ending**, and add a much bigger escalation before it, about 4.5s in total. Clicking or pressing a key skips to the ending.

1. **0–0.4s, freeze.** Everything freezes for 3 frames, then a sharp pitch-down "tape stop" on all audio (`crash-tapestop`: "tape stop slowdown effect, digital, 0.5s"). The screen jolts 6px.
2. **0.4–1.8s, error cascade.**
   - ASCII-styled error windows (box-drawing borders, red title bar text like `SIGNAL.EXE — FATAL`) spawn in an accelerating cascade. They start at 1 every 200ms and speed up to 1 every 15ms, each offset diagonally from the last, like the classic dragged-window trail, filling the screen.
   - Each window plays `crash-error-ding` ("harsh retro computer error beep, 0.2s"), pitched up 3% per window. Cap it at 6 simultaneous voices.
   - Window text cycles through the `site.crashLog` lines.
3. **1.8–2.8s, meltdown.**
   - The ASCII pass goes wild for this window only:
     - red-only palette
     - glyphs pixel-sort downwards (columns drip, like melting)
     - heavy chromatic split
     - the whole screen shakes with decaying noise (seeded, not random per frame)
   - The face behind it glitches: rows of the portrait shift horizontally.
   - A kernel-panic text flood scrolls at high speed in the background: hex addresses plus the crashLog lines.
   - Sound: `crash-meltdown` ("distorted bass glitch meltdown, digital corruption, overdriven, 1.2s"), plus the existing alarm.
4. **2.8–3.3s, BSOD flash.** A full-screen solid red frame with big black monospace text:
   ```
   :( SIGNAL_TOO_POWERFUL
   0xC0FFEE
   ```
   It shows for 0.4s with a sub hit (`crash-bsod`: "heavy distorted impact with digital crunch, 0.6s").
5. **3.3–4.5s, the existing ending:** the tear, CRT-off, blackout and voice-crash line, unchanged. Then the face gate appears as it does now.

Implement the new pieces in a new `CrashEscalation.tsx`, mounted before the existing timeline.

**Reduced motion:** skip the cascade and the meltdown, and keep only the short ending.

## Part 3: Replace the basic face disappear in the hero ("Select → Cut → Paste")

The current hero exit (the particles from `PortraitParticles.tsx` blowing away) looks generic. Replace it with a concept that fits the site's thesis, *"Everything here is made of text, because I write it"*: **the face is literally text, so you edit it.**

Keep the hero pin and `portraitTransition.progress`. Retime it to `+=170%`, with `scrub: 1.2` and `anticipatePin: 1`. Everything is deterministic, so scrubbing back rebuilds the face exactly.

1. **0.00–0.10, notice.** The face's eyes glance down toward the scroll, then back at the camera. The HUD shows a blinking text caret `▍` next to the face.
2. **0.10–0.35, select-all.**
   - A text-selection highlight sweeps over the face row by row, top to bottom, like dragging to select text: a solid accent-coloured band behind each glyph row, glyphs inverted to black.
   - Rows are selected with a slight stagger and overshoot, the way a real selection snaps to line ends.
   - A HUD tooltip counts up `4,812 characters selected` (use the real visible cell count).
   - Sound: rapid soft keyboard ticks (existing `key-tick`).
3. **0.35–0.45, ⌘X cut.**
   - A big on-screen keycap combo `⌘ + X` slams in at the centre: two 3D keycaps that press down.
   - On the press, the whole face vanishes in one frame with a white flash and a camera kick.
   - Clipboard HUD: `clipboard: rushan.txt (4,812 chars)`.
   - Sound: `face-cut` ("sharp scissor snip mixed with a heavy digital whoosh and sub thump, 0.8s").
4. **0.45–0.75, clipboard vortex.**
   - The cut glyphs (instanced sprites from the glyph atlas, one per face cell) appear as a swirling ribbon or tornado orbiting around the caret, the face's characters flying in a helix.
   - They stretch with velocity and react to the cursor (repel).
   - The camera slowly orbits the vortex.
   - Sound: a low swirling drone, `face-vortex` ("swirling airy digital vortex, filtered, 3s").
5. **0.75–1.00, ⌘V paste.**
   - The keycaps `⌘ + V` slam in.
   - The glyphs shoot from the vortex into the About section and land as the actual letters of the bio text, each glyph flying to the DOM position of a character. Project the rects to world space, and land in reading order with a stagger.
   - The real DOM text fades in under them as they land.
   - Sound: `face-paste` ("satisfying digital paste pop, glassy, 0.6s").

**Implementation**
- Build it in a new `SelectCutPaste.tsx` (R3F) and `selectCutPaste.ts` (timeline).
- The selection highlight is a uniform on `PortraitMesh`: `selectRow` progress plus an accent colour. This is an **addition** to the shader; don't rewrite its existing lighting.
- Glyph sprites are positioned on the GPU from `progress` and a per-instance seed.
- Remove the old particle blow-away only after the new one works.
- **Low tier / reduced motion:** the selection sweep, then a fade.

**Acceptance:** screenshots at progress 0.05 / 0.25 / 0.4 / 0.6 / 0.9 must each be unmistakably different, and none of them should look like a generic particle dissolve.

## Part 4: Tech stack → "coming soon"

The owner is still learning, so the Stack section shows a coming-soon state like Experience.

- In `Stack.tsx`, when a new `site.stackComingSoon: true` is set (add it to `site.ts`), render the same coming-soon treatment as Experience: reuse the existing `ComingSoon` component (scramble-in letters, glitches every few seconds). Keep the "Stack" heading.
- Under it, show the line:

  ```
  > still compiling… currently learning: Three.js · GLSL · Next.js · TypeScript
  ```

  Take the names from `site.stack`, entries with `level: "Learning"` first.
- Don't render the physics stack while it's coming soon, but keep its code and the `site.stack` data, so setting the flag to `false` brings it back.

## Finish

For each part, report the files changed and the commit hash. Wait for the owner's OK before starting the next part.
