# Architecture

Next.js App Router. No UI or state library. The idea and the visual rules are in `DESIGN.md`.

| File                            | Job                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/content/`                  | All copy and facts. `scenes.ts` holds the shape, colours, position and sound of each scene                |
| `src/lib/stage.ts`              | One number, the position in the scene list, drives everything. Reads the scroll, writes the CSS variables |
| `src/lib/settle.ts`             | When scrolling stops between two scenes, carries on to the next complete one                              |
| `src/lib/shapes.ts`             | Turns a picture or the commit history into positions and colours for the characters                       |
| `src/lib/field.ts`              | Draws the characters with three.js                                                                        |
| `src/lib/sound.ts`              | Web Audio. Loads nothing until the first click or key                                                     |
| `src/lib/machines.ts`           | The moving parts of the three robots, and the sounds they make                                            |
| `src/lib/arena.ts`              | The robot game: world, driving, collisions and camera. Loaded only on `/robot`                            |
| `src/lib/robotModel.ts`         | The 3D robot, built in code                                                                               |
| `src/lib/glyphs.ts`             | The picture of all 64 characters that both three.js scenes draw from                                      |
| `src/lib/loading.ts`            | Which loading steps are done, for the preloader                                                           |
| `src/components/Experience.tsx` | Lives in the root layout, so the characters survive page changes. Owns the only frame loop                |

## Markup contract

- `data-scene="id"`: a scroll marker. Markers are in the same order as `scenes`.
- `data-act="id"`: content that belongs to a scene. Gets `--d` from -1 to 1, and `data-on` while it is on stage.
- `data-pin="id"`: on `<main>` of other pages, holds one scene.
- `data-reading`: fades the characters behind text. With the value `tall`, only on phones.
- `data-progress`: gets `--p` from 0 to 1 while it scrolls through the screen.
- `data-rest`: the part of a section the page settles on. Without it, the whole section is a resting place.
- `data-flow`: the header steps aside while reading down this section.

## Adding a project

Add it to `projects` in `site.ts`, add a scene with the same slug in `scenes.ts`, a greyscale picture on black in `public/img/objects/` and a sound in `public/sound/`.

## Services

The contact form needs `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `CONTACT_TO_EMAIL`. Without them it asks visitors to use the email address. Contributions come from GitHub and refresh hourly.
