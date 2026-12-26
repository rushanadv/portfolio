# Architecture

Next.js App Router. No UI or state library. The idea and the visual rules are in `DESIGN.md`.

| File                                         | Job                                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/content/`                               | All copy and facts. `scenes.ts` holds the shape, colours, position and sound of each scene                   |
| `src/lib/stage.ts`                           | One number, the position in the scene list, drives everything. Reads the scroll, writes the CSS variables    |
| `src/lib/lock.ts`                            | Turns one scroll gesture into one section. `stops` in `stage.ts` says where each section is complete         |
| `src/lib/models.ts`                          | The object of every project, built in code. `parts.ts` has the materials and tools                           |
| `src/lib/sculptures.ts`                      | The year of commits, and the list of everything that can be shown                                            |
| `public/img/helmet.webp`                     | The helmet under the portrait. `uncover` in `liquidShaders.ts` shows it where the flow has been wiped        |
| `src/lib/hand.ts`, `planet.ts`, `monitor.ts` | The hand (from `public/model`), the ringed planet and the heart monitor                                      |
| `src/lib/bots.ts`                            | The line follower and the arm                                                                                |
| `src/lib/studio.ts`                          | The room that the objects reflect                                                                            |
| `src/lib/foundry.ts`                         | Renders the objects, for `liquid.ts` to melt                                                                 |
| `src/lib/titles.ts`                          | Draws the `data-melt` headings into textures, exactly where the page has them                                |
| `src/lib/liquid.ts`                          | Draws the picture with three.js: scenes, metal, hold and the tear of the pointer                             |
| `src/lib/liquidShaders.ts`                   | Its shaders: the world, the memory of the pointer, and the lens that stirs                                   |
| `src/lib/sound.ts`                           | Web Audio. Loads nothing until the browser allows sound                                                      |
| `src/lib/earphones.ts`                       | The wired earphones: their line on the portrait, and how they thread in                                      |
| `src/lib/wire.ts`                            | The loose wire and its jack: the curve, how it is drawn, dragging, and its label                             |
| `src/lib/robotStage.ts`                      | The combat robot on the page. Loaded only when it is near                                                    |
| `src/lib/hold.ts`                            | Tells a press and hold from a scroll                                                                         |
| `src/components/Cord.tsx`                    | The drip of the home page: progress and sections                                                             |
| `src/components/LookInside.tsx`              | The button that opens the view of the real thing                                                             |
| `src/lib/rival.ts`                           | How the rival decides: circle, flash, charge, recover. No drawing                                            |
| `src/lib/arena.ts`                           | The robot game: world, driving, hits, collisions and camera. Loaded only on `/robot`                         |
| `src/lib/robotModel.ts`                      | The two 3D robots, built in code                                                                             |
| `src/lib/glyphs.ts`                          | The picture of all 64 characters the crowd of the game is drawn from                                         |
| `src/lib/pace.ts`                            | Draws with fewer pixels on slow machines, if that helps                                                      |
| `src/lib/signature.ts`                       | The path, width and timing of the pen that signs the end of the page                                         |
| `src/lib/loading.ts`                         | Which loading steps are done, for the preloader                                                              |
| `src/lib/ink.ts`                             | Draws the letters typed in the contact form as they fly to the face, then hands them over in `stage.strikes` |
| `src/components/Skyline.tsx`                 | The contact headline, whose letters change height every frame                                                |
| `src/components/Experience.tsx`              | Lives in the root layout, so the picture survives page changes. Owns the only frame loop                     |

## Markup contract

- `data-scene="id"`: a scroll marker. Markers are in the same order as `scenes`.
- `data-act="id"`: content that belongs to a scene. Gets `--d` from -1 to 1, and `data-on` while it is on stage.
- `data-melt="id"`: a heading that the picture draws itself. Canvas knows only named widths, so use a `font-stretch` of 62.5, 75, 87.5, 100, 112.5 or 125%.
- `data-pin="id"`: on `<main>` of other pages, holds one scene.
- `data-reading`: fades the picture behind text. With the value `tall`, only on phones.
- `data-progress`: gets `--p` from 0 to 1 while it scrolls through the screen.
- `data-flow`: the header steps aside while reading down this section, and brings its own background on the way up. With the value `tall`, only on phones.

## Adding a project

Add it to `projects` in `site.ts`, add a scene with the same slug in `scenes.ts`, a `screen` (the picture behind the hold), an object in `models.ts` under the name in `shape` and a sound in `public/sound/`. `shots` adds more pictures to its page. `download` adds a "Get the tool" section and a link on its act; test every file on a clean folder before linking it. `credit` names a source under the pictures and `socialImage` replaces the cover in link previews. The car of axlr8 is a render of the game's own model, and its sound comes from the game's own engine code. If a slug changes, add a redirect in `next.config.ts` (FasalNiti was `fasalsathi`, and its picture and sound still are).

## The order of work

`groups` in `site.ts` holds the three kinds, and the projects must stay in that order. `WorkIndex.tsx` uses it.

## The introduction

`About.tsx` is a tall section with a sticky stage inside. `data-flow` lets it scroll freely and `data-slow` makes `lock.ts` glide in more slowly and `Experience.tsx` shorten each turn of the wheel. Its height in `globals.css` sets how long it takes to read.

`WorkIndex.tsx` is the page with every project. The chosen one calls `pinScene`, which changes the colour and the object, and shows its summary and screenshot. A pointer or keyboard focus chooses; on a phone, the project in the middle of the screen does.

## Songs

`public/sound/music.mp3` is Late shift. It loops after `LOOP_LENGTH` seconds (in `sound.ts`) and then repeats its first two seconds. `src/lib/guest.ts` reads a pasted Spotify link, asks Spotify's public oEmbed address for the title and drives its player in a frame through messages. It needs no key. `connect-src` and `frame-src` in `next.config.ts` allow `open.spotify.com` for this and nothing else, and no Spotify script runs in the page. YouTube was tried and left out: its rules forbid playing a hidden video, and a video may not float over the pages. The player loads at once and the title follows (`nameSong`); `takeBack` undoes that when the link leads nowhere. `SongControls.tsx` reads `songTime()` and touches the page once a second.

## Services

The contact form needs `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `CONTACT_TO_EMAIL`. Without them it asks visitors to use the email address. Contributions come from GitHub and refresh hourly.

## Search and security

- `src/lib/structuredData.ts` tells search engines that this site, the GitHub profile and the LinkedIn profile are one person. The name, its spellings and the description live in `src/content/site.ts`.
- `src/lib/siteUrl.ts` holds the public address. Vercel's own variable is not used, because it named the domain of another branch.
- `next.config.ts` sends the security headers. The content policy allows only this site's own files, so a new outside script, font, image or API must be added there first.
- `/api/contact` accepts messages only from this site, limits each visitor, and quietly drops messages that fill in the hidden field.
- `public/.well-known/security.txt` expires on 1 December 2027. Renew the date before then.
