import { Howl } from "howler";

let cue: Howl | undefined;

export function playCue() {
  cue ??= new Howl({
    src: ["/sounds/signal.wav"],
    volume: 0.17,
    preload: true,
  });
  cue.play();
}

export function stopCue() {
  cue?.stop();
}
