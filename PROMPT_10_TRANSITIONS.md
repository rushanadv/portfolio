# Phase 10: Crazier transitions, "coming soon" experience, more motion

Paste everything below the line into your coding assistant.

---

You're continuing work on the SIGNAL portfolio (Next.js 15, TypeScript, R3F, a custom ASCII post-process, GSAP ScrollTrigger and Lenis). Keep everything that already works.

**Do not replace these files:**
- `src/components/canvas/PortraitMesh.tsx`
- the portrait logic in `AvatarBust.tsx` (the depth-displaced glyph portrait, its spring motion, gaze and eyes)

Extend them only through props or uniforms. The bio in `src/content/site.ts` has already been written, so don't change its text.

**Respect reduced motion everywhere.** Every effect in this phase needs a calm fallback under `prefers-reduced-motion` and on low GPU tiers (see `gpuTier.ts`): a simple crossfade or nothing.

## 1. Hero → About transition: make the face leave dramatically

Right now the portrait just fades away when scrolling from the hero to About. Replace that with a pinned, scrubbed sequence. Pin the hero for about 120–150% of the viewport height, drive one `progress` value (0→1) from ScrollTrigger with `scrub: true`, and feed it into the portrait shader and the ASCII pass as uniforms.

Beats, in order:

1. **Lock-on (0–0.15)**
   - The head snaps to face the camera, overriding the cursor spring with a strong ease.
   - The eyes flare to full emissive.
   - A thin horizontal scan line locks onto the eye line.
   - The HUD prints `TARGET LOCKED` as decrypting text.
2. **Glyph detonation (0.15–0.55)**
   - Turn the portrait into particles. Use a `THREE.Points` built from the same depth and detail maps and the same `portraitPoint` mapping, roughly 40–60k points, or one per ASCII cell area.
   - Each point starts exactly where its pixel sits on the displaced face, so the hand-off from the mesh is seamless. Crossfade the mesh out over 2–3% of progress.
   - Points then explode outward along their depth normal plus curl noise. Near points (high depth) fly toward the camera and past it.
   - Points render as glyphs from the existing glyph atlas, so it reads as the face shattering into characters.
   - In the ASCII post-process, increase `cellSize` briefly, then snap back. Add chromatic split and a short horizontal tear or glitch band.
3. **Wormhole (0.55–0.85)**
   - The camera dollies forward through the cloud.
   - Remaining glyphs stretch into streaks (velocity-aligned) and spiral into a tunnel. Reuse or extend `GlyphTunnel.tsx`.
   - Play the whoosh sound if `audio.ts` has it.
4. **Re-form (0.85–1)**
   - The glyphs condense into the About heading's position: project the "About" title's DOM rect into world space.
   - The DOM title decrypts in as the particles land on it.

Scrubbing backwards must rebuild the face exactly; this is just the same timeline in reverse. Keep 60fps: do the explosion in the vertex shader from `progress`, a per-point random seed and the normal, with no CPU per-point work. Dispose the points geometry when unmounted.

## 2. Experience: "coming soon"

The user has no experience entries yet. Set `site.experience` to `[]`. In `Experience.tsx`, when the list is empty, render a fun empty state that stays in the git theme instead of placeholder commits:

```
$ git log --graph
fatal: your current branch 'main' does not have any commits yet
```

Below that, show a large "COMING SOON" in the display font:
- Each letter is a column of falling or scrambling glyphs that settles into the letter when it scrolls into view. Reuse `DecryptText` or the decrypt painter.
- After it settles, it glitches randomly every few seconds.
- A blinking `HEAD → main █` cursor sits under it.
- A small line underneath: `> awaiting first commit… open to internships & freelance` with a `git checkout contact` link that scrolls to #contact.

Keep the old commit-rendering code path for when entries are added later.

## 3. More motion everywhere, inspired by shvgvn.com

Study https://shvgvn.com/ for its feel: heavy pinned sections, oversized type that moves with scroll, and everything reacting to the cursor and scroll velocity. Then add the following.

**After the boot sequence** (the moment `BootSequence` completes):
- The boot terminal text collapses into a single bright line, the CRT power-on effect: a horizontal line expands vertically to full screen with a white flash and a bloom pulse.
- The portrait assembles from glyphs raining from the top (reverse of the detonation, reuse the same Points system) instead of just appearing.
- The hero headline letters drop in one by one with overshoot. Each letter scrambles through random glyphs before landing.
- The stats count up (they may already), each with a tick sound.
- A subtle camera shake on the final landing.

**Scroll-velocity reactions** (global; read Lenis velocity, smoothed):
- The ASCII pass gains a velocity uniform: cells smear and stretch vertically and chromatic aberration grows with speed.
- Section titles skew (`skewY` up to about 6deg) and their letter spacing stretches with velocity, then spring back.
- The glyph field in the background speeds up and its density shifts with velocity.

**Section transitions:** each section enters differently, so it never feels templated:
- **About:** the words decrypt in, with highlighted phrases glitching last.
- **Work:** each project channel switches in like a TV channel change: static noise burst, then the cover image renders as ASCII and "resolves" into the real image as it reaches the centre. Pin each project briefly. On hover, the cover tilts in 3D toward the cursor.
- **Stack:** physics items fall in and bounce (rapier is already there). Add mouse repulsion.
- **Experience:** the coming-soon effect above.
- **Contact:** the terminal window boots like a tiny OS.

**Oversized marquee:** between About and Work, add a full-width, outlined, giant marquee driven by scroll: `BUILD · BREAK · SHIP · REPEAT ·`. Its direction and speed follow scroll velocity, and the text is filled where the cursor hovers (use a mask or clip-path circle).

**Cursor:**
- The custom cursor leaves a short glyph trail.
- Over links it magnetically snaps and morphs into a bracket `[ ]` around the target.
- On click, it sends a small shockwave through the ASCII pass (the lens or shockwave uniform already exists).

**Constraints:**
- Animate with GSAP and ScrollTrigger plus the existing R3F loop. No new animation libraries.
- Keep effects GPU-side where possible.
- Make sure `npm run typecheck`, `npm run lint` and `npm run build` pass.
- When you're done, list each effect and the file it lives in.
