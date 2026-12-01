import { Howl, Howler } from "howler";

let cue: Howl | undefined;
let crt: Howl | undefined;
let crtFile: Promise<string | null> | undefined;
let crtSource: string | null = null;

export function preloadCrtAudio() {
  crtFile ??= fetch("/sounds/crt.wav", { signal: AbortSignal.timeout(5000) })
    .then(async (response) => {
      if (!response.ok) return null;
      crtSource = URL.createObjectURL(await response.blob());
      return crtSource;
    })
    .catch(() => null);
  return crtFile;
}

export function playCrtCue(name: "power" | "tick" | "crash") {
  crt ??= new Howl({
    src: [crtSource ?? "/sounds/crt.wav"],
    format: ["wav"],
    volume: 0.32,
    sprite: { power: [0, 740], tick: [800, 85], crash: [970, 1160] },
  });
  crt.play(name);
}

export function unlockCrtAudio() {
  playCrtCue("power");
  if (Howler.ctx?.state === "suspended") {
    void Howler.ctx.resume().catch(() => {});
  }
}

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
  crt?.stop();
  channel?.stop();
}

let channel: Howl | undefined;

export function playChannelCue() {
  channel ??= new Howl({ src: ["/sounds/channel.wav"], volume: 0.17 });
  channel.stop();
  channel.play();
}
