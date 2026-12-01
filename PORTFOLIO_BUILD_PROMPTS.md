# Portfolio Build Prompts: "SIGNAL"

Paste these into your coding assistant **one phase at a time**. Don't move on until the current phase runs smoothly in the browser.

---

## What the reference does (shvgvn.com), and how we beat it

| shvgvn.com                                                    | What we do instead (cooler)                                                                                                                                                                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fake BIOS boot screen with orange CRT text and a START button | A boot sequence that's _really you_: it runs `whoami`, prints your real GitHub stats, and the CRT curvature "powers on" with a flash and a hum                                                                                |
| 2D ASCII text wall with a demon face in it, mouse glow        | A **real-time WebGL ASCII shader** that renders a _3D model of your own face/bust_ as glyphs. It turns to follow the cursor, the glyphs scatter around the mouse, and scroll morphs it into each project                      |
| ENTER button, language and sound toggles                      | ENTER plus **phosphor theme switcher** (amber / ice / acid / blood) that recolors the whole world live                                                                                                                        |
| Glitch "FATAL ERROR" crash, then a clean hero page            | Crash is a **scroll-driven** event: the glyph world shatters into falling characters (physics) that _become_ the next section's layout                                                                                        |
| Normal scrolling portfolio after the intro                    | The whole site stays in one 3D world: the camera flies through a glyph tunnel, projects are pinned "worlds", the stack is a physics pile, experience is a self-drawing `git log` graph, and contact is a **working terminal** |

**Core idea:** _"Everything is made of text, because I write it."_ The whole site is a single living field of characters that keeps re-forming into whatever you're looking at.

---

## PHASE 0: Project brief (paste this first, every time you start a new chat)

```
You are building my personal portfolio website. It must have a serious "wow factor": an award-level (Awwwards / FWA style) scroll-driven, WebGL-heavy experience. It must also stay fast and usable.

CONCEPT: "SIGNAL". The entire site is a single living field of text glyphs rendered in WebGL with a CRT/phosphor-monitor aesthetic. The glyphs continuously re-form into whatever is being shown: my face, my projects, my stack, my timeline. Theme line: "Everything here is made of text, because I write it."

Inspiration: shvgvn.com (boot screen → ASCII face → glitch crash → portfolio). Do NOT copy its design, demon artwork, copy or layout. Take the vibe and go further.

THIS IS A REAL FRONTEND PROJECT, NOT A STATIC HTML FILE. Do not put everything in one index.html. Scaffold a proper app with a package.json, npm install, a dev server, components, TypeScript modules, shader files and a build step.

TECH STACK (use exactly this unless something blocks you):
- Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- three.js via @react-three/fiber + @react-three/drei + @react-three/postprocessing
- Custom GLSL shaders (ASCII shader, CRT shader)
- GSAP + ScrollTrigger for scroll choreography; Lenis for smooth scroll
- Zustand for global state (theme, sound, intro state, current section)
- Howler.js for sound
- @react-three/rapier (or matter-js) for physics moments
- Deploy target: Vercel

DESIGN TOKENS:
- Background: #050607 (near black), subtle noise + vignette
- Phosphor themes (switchable at runtime, all colors driven by CSS vars + shader uniforms):
  - ICE (default): #6CF6FF, glow #1FA9C9
  - AMBER: #FFA62B, glow #FF6A00
  - ACID: #C6FF3D, glow #5BD400
  - BLOOD: #FF2E4D, glow #A3001B
- Error/alert color: #FF2E88
- Fonts: a chunky display font for headlines (e.g. "Monument Extended", "Clash Display" or "Unbounded") + a mono font for everything system-like ("JetBrains Mono" or "Departure Mono"). Load with next/font.
- Effects language: scanlines, barrel distortion, chromatic aberration, bloom, slight flicker, glitch slices. Keep them tasteful and never so strong that text becomes unreadable.

CONTENT: keep ALL my personal content in /src/content/site.ts (name, tagline, bio, projects, stack, experience, socials). Components read from it. Use clear placeholders I can fill in.

QUALITY RULES:
- 60fps target on a MacBook Air M1. Use instancing, a single canvas, and no per-frame React state.
- Respect prefers-reduced-motion (simplified, non-WebGL fallback).
- Mobile: a lighter but still impressive version (fewer glyphs, no heavy post-processing).
- A "SKIP INTRO" option at all times, and a remembered visit (returning visitors get a 2-second intro).
- Semantic HTML underneath the canvas so the content is accessible and SEO-indexable.

Acknowledge the brief, propose the folder structure, and wait for Phase 1.
```

---

## PHASE 1: Foundation, design system, smooth scroll

```
PHASE 1: Foundation.

1. Scaffold the Next.js 15 + TS + Tailwind v4 project with the stack from the brief.
2. Create /src/content/site.ts with typed placeholder content:
   - name, role, tagline, short bio, location, email, socials (GitHub, LinkedIn, X, resume link)
   - projects[]: { slug, title, year, role, summary, stack[], links, coverImage, accentTheme }. Include 4 placeholders.
   - stack[]: { name, category, level }
   - experience[]: { company, role, start, end, highlights[] }
3. Theme system: a Zustand store with theme ('ice'|'amber'|'acid'|'blood'), soundOn, introState ('boot'|'gate'|'live'), activeSection. Theme writes CSS variables on <html> AND exposes the colors so shaders can read them as uniforms.
4. Lenis smooth scroll wired into GSAP ScrollTrigger (single RAF loop via gsap.ticker).
5. Layout: one fixed full-screen R3F <Canvas> behind a scrollable DOM layer. The DOM holds semantic sections (#hero, #about, #work, #stack, #experience, #contact) with real text that is visually hidden or styled as overlay.
6. Global CRT overlay in CSS (scanlines + vignette + grain) as a cheap fallback layer.
7. A custom cursor: a small phosphor block cursor "█" that blinks when idle, stretches with velocity, and turns into "[ ]" brackets over interactive elements.
8. A HUD frame fixed to the edges: top-left logo (my initials in mono), top-right nav + theme dots + sound toggle, bottom-left live clock + my timezone, bottom-right scroll progress shown as a % and a tiny ASCII progress bar [#####-----].

Done when: smooth scrolling works, themes switch live, the cursor and HUD look polished, and there are no console errors.
```

---

## PHASE 2: Boot sequence (the first 5 seconds)

```
PHASE 2: Boot sequence + CRT power-on.

Build an intro that plays before the site (introState = 'boot').

1. CRT POWER-ON: a black screen, then a thin horizontal white line that expands vertically with a bloom flash (classic CRT turn-on), plus a soft electrical "thunk + hum" sound (only once sound is enabled; see 5).
2. BOOT LOG, typed out line by line in mono, phosphor colored, with a slight curved-screen distortion:
     SIGNAL BIOS v2.6 (c) 2026 <MY NAME>
     > whoami ................................ <name>, <role>
     > locating creativity ................... OK
     > loading /projects (4) ................. OK
     > compiling caffeine .................... OK
     > fetching github ....................... <N> repos, <N> commits this year
   - Fetch real GitHub stats from the GitHub public API at build time (ISR, revalidate daily), with a fallback if the request fails.
   - Dot leaders animate filling in; each "OK" pops with a tiny glow pulse and a tick sound.
   - Lines occasionally glitch (random character substitution for 50 ms).
3. Final line: "SYSTEM READY", then a big bracketed button: [ PRESS ENTER ]. It also triggers on the Enter key.
4. On ENTER: the boot text "melts". Each character drops and dissolves into the glyph field that fills the screen (handoff to Phase 3). Set introState = 'gate'.
5. Pressing ENTER is the user gesture that unlocks audio; ask nothing else.
6. Always-visible "skip ›" in a corner. Returning visitors (localStorage) get a 1.5 s condensed version.

Write the boot screen as DOM + CSS + GSAP timeline (not WebGL) so it loads instantly while the WebGL world preloads behind it. Show real preload progress in the boot log.
```

---

## PHASE 3: The ASCII engine (the heart of the site)

```
PHASE 3: WebGL ASCII rendering engine.

Build a reusable ASCII post-processing effect that turns ANY R3F scene into glyphs:

1. Render the scene to a render target. A full-screen shader divides the screen into cells (cell size is a uniform, e.g. 10–14 px). For each cell, sample brightness and map it to a character from a glyph atlas texture (generate the atlas at runtime on a 2D canvas from a configurable charset, e.g. " .:-=+*#%@" + random alphanumerics + "<>/{}[];").
2. Color: glyphs use the theme phosphor color, with brightness driving glow intensity. Add a uniform to blend toward the scene's true colors (used later for project reveals).
3. "Living text": the cell's character slowly cycles/flickers over time (noise-driven) so the field feels alive even when still. Darker cells show dim random code characters rather than empty space, so the whole screen is filled with text.
4. Mouse interaction (uniforms: mouse position, velocity):
   - LENS: around the cursor, cells get smaller (higher resolution) and brighter, like a magnifying glass revealing detail.
   - WAKE: fast mouse movement pushes characters aside and leaves a short trail that scrambles to random glyphs, then settles.
   - Clicking sends a shockwave ring through the field.
5. CRT pass after ASCII: barrel distortion, scanlines, RGB split that scales with scroll velocity, bloom, subtle rolling bar, vignette.
6. Expose a clean API: <AsciiEffect cellSize charset colorMix lensRadius /> plus a GSAP-friendly object for animating uniforms.
7. Performance: a single pass where possible, DPR clamped to 1.5, and auto-degrade cell size / disable bloom if FPS drops below 45 for 2 s.

Demo it on a rotating torus knot first so I can tune it. Add a tiny dev panel (leva) to tweak uniforms, removed in production.
```

---

## PHASE 4: Hero, the ASCII avatar + the gate

```
PHASE 4: Hero, my ASCII avatar.

1. Load a 3D bust of ME (GLB at /public/models/me.glb). Placeholder until I add mine: use a stylized head model, or generate a depth-displaced plane from a portrait photo + depth map (/public/img/me.jpg + me-depth.png). Support both.
   (Note for me: I can make my GLB free with Polycam/KIRI scan, or a depth map via Depth Anything.)
2. Render it through the ASCII engine with dramatic rim lighting so it reads clearly as glyphs.
3. The head subtly turns to follow the cursor (eased, clamped). The eyes are a separate bright emissive region (theme color, extra bloom) that "blinks" every few seconds by scrambling.
4. GATE UI around it (introState = 'gate'), built as glyph-styled DOM buttons with glitch hover:
   - Left: [ ENTER ] big button, with pulsing border made of moving characters
   - Right: theme switcher (4 phosphor dots), sound toggle (icon drawn in ASCII, animated equalizer when on)
   - Hovering ENTER makes the avatar's eyes flare and the glyph field speed up.
5. On ENTER → THE CRASH (signature moment):
   - Glyphs turn alert pink line by line; a kernel-panic log types over it with my own jokes:
       FATAL 0xC0FFEE: too much talent in buffer
       portfolio.exe has stopped being humble
       rebooting in creative mode...
   - Screen tears into horizontal glitch slices, the CRT collapses to a dot (reverse power-on), silence, then a hard cut back to full brightness → the main site.
   - Total under 2.5 s. Make it punchy.
6. Main hero after reboot: giant headline in display font, e.g. "I build things / that feel alive". Each letter is assembled from the glyph field: characters fly in from the background and lock into the letter shapes. Below it, the role line, 3 stat counters that count up (years, projects, commits), and a "scroll ↓" indicator drawn in ASCII.
   The avatar stays in the background on the right, dimmed, still tracking the cursor.
```

---

## PHASE 5: Scroll narrative, About + Work

```
PHASE 5: Scroll choreography. The camera flies through a world of text.

General: everything happens in the same canvas. Scroll drives a master GSAP timeline (ScrollTrigger scrub: 1). Sections are pinned where noted. Use scroll velocity to drive the RGB split and glyph scramble intensity.

1. HERO → ABOUT transition: the avatar dissolves into particles of characters that stream toward the camera; the camera dives into a TUNNEL of glyphs (cylinder of instanced text quads) for ~1 viewport of scroll.
2. ABOUT (pinned ~200vh):
   - Bio text reveals word by word as you scroll. Unrevealed words show as scrambled glyphs and "decrypt" into real words as they enter.
   - Key phrases highlight in the theme color with a hand-drawn ASCII underline (~~~~).
   - Side panel: a "system info" card (location, local time, currently: building X, listening to: (Spotify now-playing via API, optional)).
3. WORK / PROJECTS (the main flex, pinned, one "world" per project):
   - Each project gets its own full-screen moment. The glyph field MORPHS into that project's cover image/video rendered as ASCII (feed the image/video as a texture into the ASCII engine).
   - On hover (or once the section is fully in view) the ASCII colorMix animates to 1, so the image "resolves" from text into the real full-color screenshot, like a signal locking in.
   - Overlay: project number (01/04) in huge outline type, title, year, role, stack tags as [ tags ], and a "VIEW CASE ›" link.
   - Between projects: a fast horizontal glitch wipe + channel-switch static noise (with a sound).
   - The accent theme can shift per project (project.accentTheme), with a smooth uniform transition.
   - Bonus: hold the mouse down on a project to "overclock" it. Cells shrink to max detail, and it plays a short preview video.
4. Project case-study pages (/work/[slug]): same visual language, with a shared-element transition: the ASCII cover expands to full screen and resolves to color, then the page content (problem, process, result, images) scrolls normally with decrypt text reveals.
```

---

## PHASE 6: Stack + Experience

```
PHASE 6: Stack and Experience sections.

1. STACK: physics playground.
   - Each technology is a chunky 3D block with its name/logo rendered in ASCII on its faces.
   - As the section enters, the blocks rain down (rapier physics) and pile up on the floor. The cursor is a physics body: you can shove the pile around, and click-drag to throw blocks.
   - Grouped labels (FRONTEND / 3D / BACKEND / TOOLS) as a mono legend; hovering a legend item makes its blocks glow and jump.
   - Mobile fallback: blocks fall once using device tilt (DeviceOrientation) instead of the mouse.
2. EXPERIENCE: self-drawing git log.
   - Render my career as a `git log --graph` style visualization: a glowing vertical branch line that DRAWS ITSELF as you scroll (SVG stroke-dashoffset or a WebGL line).
   - Each job is a commit node: short hash, date, "feat: joined <Company> as <Role>", then the highlights as indented commit message lines that type out.
   - Side projects/freelance branch off and merge back in as parallel lines.
   - The current job ends with HEAD -> main and a blinking cursor.
```

---

## PHASE 7: Contact terminal + easter eggs

```
PHASE 7: Contact as a REAL interactive terminal + easter eggs.

1. CONTACT section: a full-width terminal window (CRT-styled) with a blinking prompt:  guest@<myname>:~$
   Commands:
   - help: list commands
   - about / projects / stack: short text answers + links that scroll to the section
   - contact: interactive flow asking name → email → message, then sends via a Next.js Route Handler using Resend (env var RESEND_API_KEY). Validate inputs and rate-limit.
   - socials: clickable links
   - resume: downloads the PDF
   - theme <ice|amber|acid|blood>: switches theme live
   - sudo hire-me: fake password prompt, then fireworks of glyphs + "permission granted. let's talk." + opens a mailto
   - clear, history (arrow keys), tab autocomplete
   - Unknown command: a witty error
   Also show a normal big "Say hello →" email button + socials above the terminal for people who won't type.
2. Easter eggs:
   - Konami code: "god mode". Glyphs turn to rainbow, the cell size goes tiny, and a chiptune plays.
   - Press "~" anywhere: a quake-style drop-down console with the same terminal.
   - Type my name anywhere on the page: the avatar winks.
   - console.log a styled ASCII banner + "hey dev, you found the source. we should work together."
3. FOOTER: giant name in display font that scrambles on hover, "© 2026", "built with too much coffee & GLSL", local time, back-to-top that rewinds the scroll with a VHS-rewind effect (RGB split + speed lines + sound).
```

---

## PHASE 8: Sound design + micro-interactions polish

```
PHASE 8: Sound design with ElevenLabs + polish.

I have an ElevenLabs Pro account. Use it to GENERATE the sound assets ONCE, at build/dev time, and ship them as static files. The site must never call ElevenLabs from the browser, and must not call it per visitor (cost + API key exposure).

1. GENERATION SCRIPT: scripts/generate-sounds.ts (run with `npx tsx scripts/generate-sounds.ts`)
   - Uses the official SDK `@elevenlabs/elevenlabs-js` (as a devDependency only) and reads the key from the shell for that one run: `ELEVENLABS_API_KEY=... npx tsx scripts/generate-sounds.ts`. Do NOT add the key to .env.local or any Next.js config; the website itself never needs it.
   - A typed manifest (scripts/sounds.manifest.ts) lists every sound: { id, kind: 'sfx' | 'music' | 'voice', prompt, durationSeconds, loop, promptInfluence, volume }.
   - SFX via the Text-to-Sound-Effects endpoint; ambient beds via the Music endpoint (instrumental); voice lines via Text-to-Speech.
   - Generate 3 variations per SFX into /sounds-src/<id>/v1..v3.mp3 so I can pick the best; a `--only <id>` flag re-generates one sound; skip ids that already exist unless `--force`.
   - Post-process with ffmpeg: trim silence, loudness-normalise (-16 LUFS for UI, -24 LUFS for ambient), short fades, seamless crossfade for loops, export .webm (opus) + .mp3 to /public/sounds/. Print a size table; total for everything except the ambient bed must stay < 400 KB.
   - Write /public/sounds/manifest.json (id → files, duration, loop, default volume) that the runtime reads.

2. SOUND LIST (write these as ElevenLabs prompts, make them specific; tune the wording):
   - crt-on: old CRT television powering on, high-pitched whine rising, electrical thunk and static crackle, 2s
   - crt-off: CRT switching off, collapsing electrical zap to silence, 1s
   - hum-loop: low 60Hz CRT hum with faint electrical buzz, seamless loop, 10s
   - ambient-bed (music): dark minimal ambient synth drone, analog, slow evolving pads, no drums, 60s, seamless loop
   - key-tick (x6 variants): single soft mechanical keyboard key press, close mic, very short
   - boot-ok: tiny retro computer confirmation beep, 8-bit, short
   - ui-hover: very subtle digital glitch tick, 0.1s
   - ui-click: crisp digital click with tiny static tail
   - glitch-burst: digital data corruption glitch, stuttering static, 0.6s
   - channel-switch: analog TV channel change, static burst whoosh, 0.5s
   - tunnel-whoosh: fast airy digital whoosh with rising pitch, 1.5s
   - crash-alarm: system failure alarm, distorted error buzz, 1.5s
   - stack-thud (x3): small heavy plastic block landing on desk
   - vhs-rewind: VHS tape rewinding, whirring mechanical squeal, 1.5s
   - hire-me-fireworks: retro arcade victory jingle with sparkle, 2s
   - konami: chiptune power-up fanfare, 3s

3. VOICE (the WOW moment, keep it rare):
   - Pick or design ONE voice: calm, low, slightly synthetic "system AI" (voice design prompt: "calm low-pitched androgynous AI system voice, slightly robotic, clean studio quality"). Save the voice_id in the manifest.
   - Lines, generated once:
     - boot: "Signal acquired. Welcome."
     - crash: "Critical error. Rebooting in creative mode."
     - hire-me: "Permission granted. Let's talk."
     - god-mode: "God mode enabled."
   - Process voice with a light bitcrush/radio band-pass + short reverb via ffmpeg so it fits the CRT world.
   - Subtitles: show the line typed out in the terminal font while it plays.

4. RUNTIME (src/lib/audio.ts, Howler):
   - Everything muted until ENTER (user gesture) / sound toggle; persist preference; respect prefers-reduced-motion by defaulting sound off.
   - Lazy-load: only crt-on, key-tick, ui-* and boot preload; the rest load after the hero is live.
   - Sprite the short UI sounds into one file to cut requests.
   - Random variant + slight pitch/rate randomisation (±6%) on ticks/thuds so repeats never sound robotic.
   - Ambient: hum-loop + ambient-bed crossfaded; bed low-pass filter opens with scroll progress; duck the bed under voice lines (sidechain-style volume dip).
   - Mute automatically when the tab is hidden.
   - Replace the placeholder .wav files in /public/sounds and remove them.

5. Micro-interactions audit:
   - Every link/button: glitch-scramble text on hover (characters randomize then resolve left to right).
   - Magnetic buttons.
   - Section titles: split-text reveals.
   - Page transitions between / and /work/[slug] use the channel-switch effect.
6. Loading: real asset preload manager feeding the boot log; nothing pops in late.
7. Make sure every animation has an easing that feels intentional (expo.out / power4.inOut). No linear tweens except where they're meant to be mechanical.
```

---

## PHASE 9: Performance, responsive, a11y, SEO, deploy

```
PHASE 9: Ship it.

1. Performance: Lighthouse ≥ 90 performance on desktop. Lazy-load heavy sections (physics, case-study media). Compress GLB with gltf-transform (draco/meshopt), images as AVIF/WebP, videos as short muted H.264/WebM loops. Pause the render loop when the tab is hidden or the canvas is offscreen.
2. GPU tiering with detect-gpu: high = everything; mid = no bloom, bigger cells; low/mobile = 2D canvas ASCII fallback; reduced-motion = static, clean, beautifully typeset version of all content.
3. Responsive: test 375, 768, 1280, 1440, 1920, ultrawide. On touch, the cursor effects become tap ripples and tilt parallax.
4. Accessibility: semantic DOM mirror of all content, focus states (phosphor outline), keyboard navigation through the whole site, aria-labels on icon buttons, captions/alt text, a no-flash option (CRT flicker and glitch can trigger photosensitivity, so cap flashes at < 3 per second).
5. SEO/social: metadata, dynamic OG image (rendered ASCII of my face + name via next/og), sitemap, robots, JSON-LD Person schema, favicon as a blinking block cursor.
6. Analytics (Vercel Analytics) + an error boundary that shows a cute "SIGNAL LOST" screen.
7. Deploy to Vercel, set env vars, connect a custom domain.
Give me a final checklist of everything I need to replace in /src/content/site.ts and /public.
```

---

## Tips for using these

- **Do one phase per message.** After each one, open the site, scroll through it, and give feedback like _"the lens effect is too strong, the crash feels slow, make glyphs denser"_ before moving on.
- **Phase 3 is the make-or-break.** Spend extra time tuning the ASCII shader there; everything else reuses it.
- **Your face is the flex.** Get a real 3D scan or a depth map of yourself early (Polycam app on your phone works). It's the thing that makes this _yours_ and not a template.
- If your assistant struggles, split a phase into halves (e.g. Phase 5: "About" first, then "Work").
