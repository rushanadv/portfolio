# Design

## Concept card

- **Idea:** everything on the site is made of text, because Rushan writes it. One body of about 26,000 characters forms his face, then reshapes itself into each thing he has built.
- **Metaphor:** source code as clay.
- **Signature:** the scroll-driven morph. The same characters become paper, a hand, scales, a sword, a planet, wheat, a die, a heart, a year of commits and three robots, then return to his face.
- **Emotion:** "something is looking at me, and it is made of code."
- **Motion verb:** typeset. Things come apart into characters and set again. Labels advance like a line of text.
- **Screenshot:** the portrait with RUSHAN ADVANI set across the neck.

## System

- **Colour:** each scene owns the whole screen (ground, ink, and a two-tone ramp for the characters). All of it is in `src/content/scenes.ts`. Every section carries its own `--ground` and `--ink`, and the frame loop sets those of `<html>` and the header.
- **Type:** Archivo variable only. Weight 750 to 850 and width 62 to 88% for display, normal width for reading. Size, not a second family, makes the hierarchy.
- **Shape:** square corners, no borders, no shadows.
- **Motion:** one ease, `--out`. Titles slide in a mask with the scroll. Screenshot cards cross the stage from right to left while turning. Links roll to a copy of themselves.
- **Handover:** one gesture for every change of scene or page. A sheet of the next colour rises from the bottom. Its edge is made of characters, light ones first and then heavier until it is solid, and each line of the old shape is picked up as the edge passes. The old words are covered, never faded through a mixed colour, so text always lies on its own ground. Scrolling moves the sheet by hand; links run it in 0.7 seconds and then change the page. When the colour stays the same, a line of type runs up instead. When the shape stays the same, it is a plain camera move.
- **Lock:** one gesture is one section. The page leans while the visitor pushes. A real push (a flick, two wheel notches, a key or a swipe) carries on to the next scene and lands exactly there, in under two seconds; a nudge falls back. All the while the old scene holds still under the rising sheet. Momentum is used up by the move. Sections with more to read than fits the screen (about, the arena, certificates, contact) scroll freely and let go at their ends.
- **Hold:** press and hold any object and it comes apart into 14 solid pieces that hang in the air, while its machine stops and the music goes dull. Let go and they slam back with a thud. Never the face. Links and buttons on top of an object still work as links and buttons.
- **At rest:** the shape breathes and turns slowly, and follows the pointer.
- **Sound:** on by default. It starts as the page loads where the browser allows that. Elsewhere it starts at the first press or key, and nothing downloads before then. The choice is remembered. Each object has its own sound and the music filter changes per scene.
- **Column:** between scenes the object wraps into a turning column of text and unrolls as the next one. Each line of the old object becomes the same line of the new one, so nothing scatters.
- **Song station:** "Change music" opens it over any page from the header or the first screen, with "Equip earphones" beside it. Two songs in heavy type, each with its own ground colour, and the face beside them: Late shift, the site's own, and one the visitor brings by pasting a Spotify or YouTube link. Theirs takes its real name and plays in that site's own player. The song that plays is the poster and the other one a small line beside it; they glide between the two sizes. A YouTube video plays under its title without YouTube's controls, and only while the station is open: nothing ever floats over the pages. Closing the station pauses it and brings back Late shift, and opening it again goes on where the video stopped. Late shift returns when it ends. Picking a song threads white wired earphones up from below the picture into both ears. They stay in on every page until they are taken out, and make Late shift full and close where a scene would dull it. With Late shift, light runs up the wires on each drum hit, and the head nods a little. A page cannot hear those players, so with those songs the face keeps a calm pulse of its own while they play. The earphones and the visitor's link are remembered.

- **Preloader:** a sheet of paper lies on the hero and runs through the colours of the projects. One rule holds it together: everything starts where the face will be. Each colour spreads from there as one ring of tiles, one ring at a time, and the letters in the tiles spell the name. A single wave writes the name from left to right as the fonts, the engine and the portrait really load: each letter grows and is struck down in the exact place it has on the page. Small letters keep clear of the big type. Then the paper opens in the same ring onto the face. Nothing in it is random. About 2.6 seconds, on the home page only. No spot on the screen may flash more than three times a second.
- **Characters:** about half chance, half light (`clarity` in `src/lib/glyphs.ts`). Chance gives the grain, which is the personality; light keeps the picture readable. Fully tone-matched ASCII art looked too clean, and pure chance too muddy. Each character lights up as it lands.
- **Introduction:** the face comes so close that it fills the side of the screen and reaches under the words, where it fades. It brightens from the top down as far as the visitor has read.
- **Contact:** the visitor writes, and the site is made of what they write. The headline is a skyline that waves, hears the music and grows near the pointer. Each typed letter slams down huge, flies into the face and stays there as one of its characters until the page is reloaded. Sending takes the face apart and sets it again. Nothing typed leaves the page before "Send it".
- **Signature:** the page ends signed. After the LinkedIn and GitHub links the face fades out and a pen writes "Rushan". The camera stays close to the pen and steps back as the line below is drawn. Fresh ink is yellow and dries to the colour of the text. Characters fly off the pen behind the ink, never over it. The scratch of the pen is made from its real speed. It signs again each time the visitor returns, and is simply there under reduced motion.
- **Face:** the portrait never parts around the pointer. Only objects do. It hears the music: each drum hit sends a ring of light out through the characters, at most about two a second, and no character leaves its place.
- **The game (`/robot`):** the combat robot as a real 3D model, in an arena after the one at COMFEST'24. The crowd and the debris are characters. It fights a rival called Syntax Error. The two names are the armour: every hit knocks a letter off, and sawing a FIX IT block gives one back.
- **The way in:** a fight poster at the end of the robotics section, all of it one link. Its robot idles and starts up when the visitor reaches for it. No other page part links to the game.
- **Robots:** they work. The line follower drives along a line made of characters, the arm carries a block to a shelf and back, and the combat robot spins its saw and wheels. Every part moves by its real mechanics, and its sound follows the motion.
- **Labels:** every project says what it is: a startup, a hackathon prototype or a personal build.

## Without motion or WebGL

`html.exp` is set before first paint only when motion is allowed. Without it, the page is a plain stacked layout: sections paint their own colour, the hero shows the photograph and projects show their screenshots.
