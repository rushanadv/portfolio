# Phase 15: DO NOT PRESS button, animated eye favicon, short Stack and Experience

Paste everything below the line into your coding assistant. **Start it only after Phase 14 is finished and committed.**

---

## Rules (same as before)

- **Step 0.** Checkpoint commit: `git add -A && git commit -m "Checkpoint before Phase 15"`.
- **Don't touch** the preloader, the PRESS ENTER / crash / ENTER gate, the hero, Select → Cut → Paste, About or Work, except where a part below says so.
- **One part at a time, one commit each.** Before each commit:
  - run `npm run typecheck`, `npm run lint` and `npm run build`
  - click through the whole site in a browser
- **New sounds and voice** go through `scripts/sounds.manifest.ts` and `generate-sounds.ts`, with the key in the shell only (`ELEVENLABS_API_KEY=... npx tsx scripts/generate-sounds.ts --only <id>`). Generate 3 variations and keep the best. If a file is missing, skip it silently.
- **Reduced motion and the low GPU tier** get calm versions: no shake, no flashes, short crossfades. Also no rapid flashing above 3Hz, for photosensitivity.

## Part 1: Make Stack and Experience short and fast to scroll past

Both sections are "coming soon", so they should take almost no scroll.

- Each section is **at most about 45vh tall** on desktop and 55vh on mobile. Remove every pin, scrub, spacer and `min-height: 100vh` from both.
- Put them side by side on desktop as one compact band: Stack on the left, Experience on the right, with a thin vertical divider. Stack them on mobile.
- Each half shows:
  - the section heading at a smaller size (about 60% of the current one)
  - the coming-soon letters at about 40% of their current size
  - one status line (`> still compiling…` / `> awaiting first commit…`)
- The coming-soon scramble plays once on entering the viewport (an IntersectionObserver, not a scrub), with a small glitch every few seconds. Nothing blocks or slows the scroll.
- Keep the `#stack` and `#experience` anchors, so the nav links still work.
- Keep the old code paths behind `site.stackComingSoon` and an empty `site.experience`. Turning them back on restores the full sections.

## Part 2: The [ DO NOT PRESS ] button and a HUGE explosion

**Placement:** after Contact, near the end of the page, a big red industrial button in its own small section of about 60vh:

- A 3D-looking red dome button under a hinged clear safety cover with yellow and black hazard stripes. Build it with CSS 3D or a small R3F scene.
- Text above it: `[ DO NOT PRESS ]`. Below it, in small type: `seriously.`
- **Hovering:** the cover lifts slightly, the button glows, and your face (if visible) looks at it nervously. A low warning hum (`dnp-hum`) fades in.
- **First click:** opens the safety cover, with a clunk sound (`dnp-cover`).
- **Second click:** presses the button.
- **Escape route:** while the button is armed, a small `cancel` link is available.

**Sequence after the press** (about 9s in total, one GSAP master timeline):

1. **Arm, 0–2.5s.**
   - The screen tints red, and a rotating warning light sweeps across the page.
   - A klaxon sounds (`dnp-klaxon`).
   - The SIGNAL voice: `vo-selfdestruct`: "[urgent] Self destruct sequence activated. [pause] Three. Two. One."
   - A giant countdown `3 · 2 · 1` slams in, synced to the voice. Each number hits with `boot-kick` and a screen shake that gets stronger.
   - The HUD and nav start flickering and glitching.
2. **Implosion, 2.5–3.3s.**
   - Everything is sucked to the centre: all sections, the face and the glyphs scale and swirl into a single white-hot point.
   - Sound: the audio pitches up and is sucked in (reversed swell, `dnp-suck`).
   - Then a total-silence beat of 0.3s.
3. **THE EXPLOSION, 3.3–5.5s.** It should be huge and overwhelming:
   - A full-white flash, then a shockwave ring that expands past the screen edges and distorts everything it passes over (ASCII pass ripple uniform).
   - **About 20k glyph particles** blast out from the centre toward the camera with motion streaks, glowing hot (white → yellow → orange → red as they cool).
   - **Debris:** real DOM fragments fly at the screen and tumble in 3D: chunks of the nav, the project titles and the HUD (snapshot clones of the elements with random rotations).
   - Heavy camera shake that decays, and a chromatic split.
   - A fireball bloom, then a smoke layer of dim slow-moving glyphs.
   - Sound: `dnp-explosion`, "colossal cinematic explosion, massive sub bass boom, debris, long rumbling tail, 4s". Layer it with `ig-sub-drop` if it exists. Duck the music to zero.
   - On phones, `navigator.vibrate([400, 100, 600])` where supported.
4. **Aftermath, 5.5–8s.**
   - A dark smoky screen; embers (a few glowing glyphs) drift upward.
   - A ringing tinnitus sound (`dnp-tinnitus`, "high-pitched ear ringing after an explosion, fading, 3s"), with every other sound low-passed as if deafened.
   - Slowly, the text types out:
     ```
     well.
     you pressed it.
     ```
   - The SIGNAL voice: `vo-told-you`, "[sighs] I told you not to press it."
5. **Reboot, 8–9s.** A blinking `[ REBOOT ]` button.
   - Clicking it plays `vhs-rewind`: everything rewinds back into place with VHS tracking lines, the site scrolls to the top, and the preloader replays in its condensed version.
   - **Secret:** if they keep clicking for 5s without rebooting, show a joke "achievement unlocked: chaos agent".

**Implementation**
- Use new files only: `src/components/dom/DoNotPress.tsx`, `src/components/canvas/ExplosionField.tsx` (instanced glyph particles, GPU-driven from `time` and a per-instance seed) and `src/lib/selfDestruct.ts`.
- Lazy-load the explosion scene and its sounds only when the cover is opened.
- Lock scrolling during the sequence (Lenis `stop()`). `Esc` cancels during the Arm stage only.
- **Reduced motion:** a single fade to black, the text and the voice, with no shake, flash or particles.
- Clean up everything after the reboot, with no leaks.

## Part 3: Tiny animated eye as the tab icon

- Create `src/lib/eyeFavicon.ts`. It draws a 32×32 (and 64×64 for retina) eye on a `<canvas>`, and updates the `<link rel="icon">` href with `canvas.toDataURL()`.
- **Design:** a minimal pixel-art eye in the site's accent colour on black.
  - The pupil follows the mouse direction, from the cursor's position relative to the viewport centre, in 3 or 4 steps per axis.
  - It blinks every 3–6s (randomised, closing over 3 frames).
- **When the tab is hidden:** the eye closes and the title changes to `⚠ SIGNAL LOST`.
  - On return, the eye opens wide for 1s and the title shows `👁 SIGNAL RESTORED` for 2s, then the original title.
- **During the DO NOT PRESS sequence:** the eye goes red and wide. After the explosion it shows an X-ed eye until the reboot.
- **Throttle:** update at most 10 times a second, and only when the image actually changes (keep the last frame key). Stop updating while the tab is hidden, apart from the closed eye.
- **Fallback:** keep the static `icon.svg` for browsers that ignore dynamic favicons (Safari), and don't break it.
- Mount it once from the root client layout component.

## Finish

For each part, report the files changed and the commit hash, then wait for the owner's OK before the next part.
