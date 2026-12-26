# Design

## Concept card

- **Idea:** nothing here stays solid. Everything Rushan built is an object of its own, and one pours into the next.
- **Metaphor:** wet paint, with music on. Colour runs down the screen, and he stands inside the song.
- **Signature:** press and hold, and the liquid opens onto the real product.
- **Emotion:** "I want to touch it."
- **Motion verb:** pour. Scenes run down like paint, objects melt, words dissolve.
- **Screenshot:** the portrait inside a circle of music, with his name in poured letters behind it.

## Keep away from Dev Club

The first version of this redesign looked too much like devclubnst.com, and Rushan asked for that to end. Do not bring back: a ruler or a sound box at the top centre, tabs on the right edge, a black, white and red palette, squared techno letters, monospaced text, cut corners, numbered counters, or scenes that smear sideways.

## System

- **Colour:** blue, black and white, and mostly dark, on every page. Each scene owns the whole screen with one of four grounds (`night`, `blue`, `black` and `pale` in `src/content/scenes.ts`); two scenes in a row never share one. A brighter blue (`--azure`) is only for what can be pressed or is happening now. Other colours come only from real screenshots, certificates and video. Every section carries its own `--ground` and `--ink`, and the frame loop sets those of `<html>` and the header.
- **Type:** Bagel Fat One for titles, in natural case: soft and heavy, like something poured. It has one weight. Archivo for everything that is read.
- **Shape:** drops and pills. No square corners on anything that can be pressed.
- **Motion:** one ease, `--out`. The big titles are drawn in the picture, so the pour and the pointer can move them; the real headings stay in the page, transparent. Links roll to a copy of themselves.
- **Handover:** one gesture for every change of scene or page. The next scene pours down from the top in round runs, some ahead of others, with a molten edge of steel and blue. Scrolling moves it by hand; links run it in 0.7 seconds and then change the page. From the first screen to the introduction it is a camera move as well.
- **Lock:** one gesture is one section. The page leans while the visitor pushes. A real push (a flick, two wheel notches, a key or a swipe) carries on to the next scene and lands exactly there, in under two seconds; a nudge falls back. All the while the old scene holds still under the rising sheet. Momentum is used up by the move. Sections with more to read than fits the screen (about, the arena, certificates, contact) scroll freely and let go at their ends.
- **Hold:** press and hold any project and the liquid opens onto a real screenshot, full screen. Let go and it closes. The ring at the bottom does the same with a tap or a key, and Escape or scrolling closes it. Links and buttons on top of an object still work.
- **At rest:** the metal shivers a little, turns with the pointer and hears the music.
- **Sound:** on by default. It starts as the page loads where the browser allows that. Elsewhere it starts at the first press or key, and nothing downloads before then. The choice is remembered. Each object has its own sound and the music filter changes per scene.
- **Pointer:** it stirs the picture like thick paint, with a slight split of colours. The picture heals in about a second. A mask keeps his face out of it, always.
- **Drip:** one thin drip runs down the right edge of the home page, and its tip is where the visitor is. It falls long when the page moves, gathers when it rests and swells with the music. The name of the section shows while the page moves. Pressing or dragging scrolls, and it is a real range input for the keyboard. It steps aside for the open menu.
- **Around him:** a circle of soft bars, low in front of his chest and tall behind his head, in three solid dark blocks: blue, navy and black. Each follows its own part of the song that plays; without music they breathe. They never pass in front of his face. A chrome ring, projects in orbit and a rainbow of colours were all rejected.
- **Objects:** one per project: scales, the car of axlr8, a snow globe, a sword, a stack of pages, a hand, a planet, wheat, a die and a heart monitor. Things that are real look real: the hand has skin and is black and white like the portrait, the planet has clouds, rings and shadows, the monitor draws a true heartbeat on a glass tube. All of them are blue, black, white or steel. An all-chrome style, bright toy colours and a model of a heart were rejected.
- **Header:** his handwritten signature on the left. On the right: sound, music, earphones, "Write to me" and Menu. The menu floods the screen from its corner like a spill.
- **Song station:** "Change music" opens it over any page from the header or the first screen, with "Equip earphones" beside it. Two songs in heavy type, each with its own ground colour, and the face beside them: Late shift, the site's own, and one the visitor brings by pasting a Spotify link. Theirs takes its real name and plays in Spotify's own player, on every page. The song that plays is the poster, right above its controls, and the other one a small line over it; they glide between the two places. Pause, running time and timeline are the same for every song. A link plays when it is pasted anywhere in the station, or with one press on "Paste", and stays in the bar. Late shift returns when it ends. Picking a song threads white wired earphones up from below the picture into both ears. They stay in on every page until they are taken out, and make Late shift full and close where a scene would dull it. With Late shift, light runs up the wires on each drum hit, and the head nods a little. A page cannot hear that player, so with those songs the face keeps a calm pulse of its own while they play. The earphones and the visitor's link are remembered.
- **Pull the plug:** while the earphones are in, their wire hangs from the chest and its jack sits in "Change music". The visitor can drag it out, or press it. It holds tight for a moment, then pops: the music stops at once, he lifts his head and looks straight at them. The wire swings loose, and follows them down the page from the top of the screen until it is plugged back in, by hand or with a press. The song carries on from the same second. At the contact screen, on every other page and in the song station it goes back by itself. The earphones are white and jitter like a bad signal while they go in. The wire always hangs in one clean curve, and a faint light runs along it on the beat.

- **Preloader:** a sheet of paint lies on the hero and runs through the colours of the projects. One rule holds it together: everything starts where the face will be. Each colour wells up there as one liquid pool, one at a time. A single wave writes the name from left to right as the fonts, the engine and the portrait really load: each letter grows and is struck down in the exact place it has on the page. Then the paint opens in the same way onto the face. Nothing in it is random. About 2.6 seconds, on the home page only. No spot on the screen may flash more than three times a second.
- **Introduction:** the face comes so close that it fills the side of the screen and reaches under the words, where it fades. It brightens from the top down as far as the visitor has read.
- **Contact:** the visitor writes, and the site is made of what they write. The headline is a skyline that waves, hears the music and grows near the pointer. Each typed letter slams down huge, flies at him and splashes. Sending dissolves the picture and brings it back. Nothing typed leaves the page before "Send it".
- **Signature:** the page ends signed. After the LinkedIn and GitHub links the face fades out and a pen writes "Rushan". The camera stays close to the pen and steps back as the line below is drawn. Fresh ink is light blue and dries to the colour of the text. Nothing flies off the pen. The scratch of the pen is made from its real speed. It signs again each time the visitor returns, and is simply there under reduced motion.
- **Face:** the real photograph, cut out, and never distorted. Each drum hit sends a gentle ring of light over it, at most about two a second. A depth picture lets the head turn slightly with the pointer.
- **The game (`/robot`):** the combat robot as a real 3D model, in an arena after the one at COMFEST'24. The crowd and the debris are made of letters. It fights a rival called Syntax Error. The two names are the armour: every hit knocks a letter off, and sawing a FIX IT block gives one back.
- **The way in:** it shares the last robotics screen with the video of the fight, never a screen of its own: "You against Syntax Error" and the robot on the left, the video on the right. The robot idles and starts up when the visitor reaches for it. No other page part links to the game.
- **Robots:** the combat robot is the real 3D model of the game, with its saw and wheels turning and its motor heard. The line follower is a circuit board on two wheels, and the arm is an industrial one in white.
- **A year of commits:** 365 columns of liquid metal, made from the real counts when the page opens.
- **Introduction:** the words hold still while the visitor scrolls, and light up one by one. Reading it all takes about two and a half seconds of steady scrolling.
- **Order:** the introduction leads straight into the projects. There was a screen to choose a kind of work; Rushan had it removed.
- **Labels:** every project says what it is: a startup, a hackathon prototype or a personal build.

## Without motion or WebGL

`html.exp` is set before first paint only when motion is allowed. Without it, the page is a plain stacked layout: sections paint their own colour, the hero shows the photograph and projects show their screenshots.
