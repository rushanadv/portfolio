type Sound = {
  id: string;
  kind: "sfx" | "music" | "voice";
  prompt: string;
  durationSeconds: number;
  loop: boolean;
  promptInfluence: number;
  volume: number;
  variants?: number;
  sprite?: boolean;
  ambient?: boolean;
  text?: string;
  owner?: boolean;
};

const sfx = (
  id: string,
  durationSeconds: number,
  volume: number,
  prompt: string,
  options: Partial<
    Pick<Sound, "variants" | "sprite" | "loop" | "ambient" | "promptInfluence">
  > = {},
): Sound => ({
  id,
  kind: "sfx",
  prompt,
  durationSeconds,
  loop: false,
  promptInfluence: 0.66,
  volume,
  ...options,
});

export const systemVoice = {
  voice_id: "JBFqnCBsd6RMkjVDRZzb",
  prompt:
    "calm low-pitched androgynous AI system voice, slightly robotic, clean studio quality",
};

function voice(id: string, text: string, durationSeconds: number): Sound {
  return {
    id,
    kind: "voice",
    text,
    prompt: systemVoice.prompt,
    durationSeconds,
    loop: false,
    promptInfluence: 0,
    volume: 0.58,
  };
}

const soundtrackPrompt =
  "Dark minimal ambient electronica for a futuristic portfolio website. 84 BPM. Warm analog pads, soft sub bass pulse, gentle glitchy granular textures, distant tape-saturated piano notes, subtle vinyl/CRT hiss. Calm, confident, mysterious, hypnotic, no drums drop, no vocals, no build-ups, steady energy, seamless loop.";

export const sounds: Sound[] = [
  sfx(
    "stamp-thud",
    0.4,
    0.17,
    "A single rubber stamp hitting paper on a desk, close and dry. A soft, short rubber impact against paper and wood. No voice, music or reverb. 0.4 seconds.",
  ),
  sfx(
    "face-cut",
    0.8,
    0.24,
    "Sharp scissor snip mixed with a heavy digital whoosh and sub thump, 0.8 seconds.",
  ),
  sfx(
    "face-vortex",
    3,
    0.22,
    "Swirling airy digital vortex, filtered, 3 seconds.",
  ),
  sfx(
    "face-paste",
    0.6,
    0.23,
    "Satisfying digital paste pop, glassy, 0.6 seconds.",
  ),

  sfx(
    "crash-tapestop",
    0.5,
    0.26,
    "Tape stop slowdown effect, digital, 0.5 seconds.",
  ),
  sfx(
    "crash-error-ding",
    0.2,
    0.12,
    "Harsh retro computer error beep, 0.2 seconds.",
  ),
  sfx(
    "crash-meltdown",
    1.2,
    0.3,
    "Distorted bass glitch meltdown, digital corruption, overdriven, 1.2 seconds.",
  ),
  sfx(
    "crash-bsod",
    0.6,
    0.29,
    "Heavy distorted impact with digital crunch, 0.6 seconds.",
  ),

  sfx(
    "boot-sub-boom",
    3,
    0.28,
    "Massive deep cinematic sub bass boom, clean, long rumble tail, 3s.",
  ),
  sfx(
    "boot-drone",
    8,
    0.15,
    "Dark pulsing bass drone with rising tension, analog synth, seamless loop, 8s.",
    { loop: true },
  ),
  sfx(
    "boot-kick",
    0.6,
    0.18,
    "Punchy distorted 808 kick with short sub tail, 0.6s.",
  ),
  sfx(
    "boot-riser",
    3,
    0.23,
    "Aggressive cinematic riser, white noise plus synth sweep, builds to a peak, 3s, ends abruptly.",
  ),
  sfx(
    "boot-drop",
    2,
    0.29,
    "Huge bass drop impact with reversed cymbal swell before it, distorted sub, 2s.",
  ),
  sfx(
    "boot-standby",
    4,
    0.085,
    "Slow heavy heartbeat sub pulse with faint digital crackle, seamless loop, 4s.",
    { loop: true },
  ),

  sfx("ig-sub-drop", 2, 0.42, "Deep cinematic sub bass drop, clean."),
  sfx(
    "ig-heartbeat",
    1.6,
    0.36,
    "Two slow heavy heartbeat thumps, processed, digital edge.",
  ),
  sfx(
    "ig-hyperspace",
    3,
    0.36,
    "Hyperspace jump riser, accelerating whoosh with digital glitch shimmer, ends abruptly.",
  ),
  sfx(
    "ig-impact",
    1,
    0.32,
    "Massive punchy cinematic hit, metallic digital transient, short tail.",
    { sprite: true },
  ),
  sfx(
    "tr-lock",
    0.8,
    0.24,
    "Targeting system lock-on beep sequence, three rising tones.",
  ),
  sfx("tr-dive", 3, 0.32, "Smooth deep dive riser with airy whoosh."),
  sfx(
    "tr-shatter",
    1.5,
    0.34,
    "Glassy digital shatter crumble, thousands of tiny tiles falling.",
  ),
  sfx("ui-tick", 0.1, 0.12, "Very soft tiny click."),
  ...(
    [
      ["detected", "[whispers] Signal detected.", false],
      ["decrypt", "Decrypting identity… [short pause] match found.", false],
      ["hey", "[casual] Hey. I'm Rushan.", true],
      ["dive", "[whispers] Look closer.", false],
      ["broadcasts", "Incoming broadcasts.", false],
      ["log", "[amused] Log empty. For now.", false],
      ["uplink", "So… let's build something crazy together.", true],
      ["outro", "End of transmission. [whispers] Come back soon.", false],
    ] as const
  ).map(([id, text, owner]) => ({
    ...voice(`vo-${id}`, text, 5),
    owner,
    variants: 3,
  })),

  sfx(
    "contour-riser",
    4,
    0.28,
    "Smooth cinematic sub riser with soft digital shimmer, building tension, no impact, 4 seconds.",
  ),
  sfx(
    "contour-land",
    1.5,
    0.27,
    "Deep soft sub thump with airy digital sparkle tail, 1.5 seconds.",
  ),
  sfx(
    "archive-open",
    1.2,
    0.24,
    "Futuristic vault door unlocking, layered mechanical clicks then a clean digital whoosh, 1.2 seconds.",
  ),
  ...["soundtrack-standby", "soundtrack-standby-alt"].map((id): Sound => ({
    id,
    kind: "music",
    durationSeconds: 120,
    loop: true,
    ambient: true,
    promptInfluence: 0.7,
    volume: 0.22,
    prompt: soundtrackPrompt,
  })),
  sfx(
    "crt-on",
    2,
    0.35,
    "Close-miked vintage CRT television power relay. One soft electrical thunk, rising thin flyback whine, short static crackle, then clean decay. Dry, no music or voices.",
  ),
  sfx(
    "crt-off",
    1,
    0.27,
    "One old CRT shutdown: descending deflection zap, soft relay snap, then abrupt silence. Dry isolated electronics.",
  ),
  sfx(
    "hum-loop",
    10,
    0.21,
    "Seamless steady 60 Hz CRT electrical hum, faint harmonic transformer buzz and almost inaudible flyback whine. Constant level, no transients, no room or music.",
    { loop: true, ambient: true },
  ),
  {
    id: "ambient-bed",
    kind: "music",
    prompt:
      "Dark minimal instrumental analog synth drone. Slow evolving warm detuned pads over a low pedal tone, small stereo movement, no drums, no melody, no voices or crescendos. Start and end at the same harmony and texture for a seamless ambient loop.",
    durationSeconds: 60,
    loop: true,
    promptInfluence: 0.7,
    volume: 0.34,
    ambient: true,
  },
  sfx(
    "key-tick",
    0.14,
    0.16,
    "Exactly one soft mechanical keyboard key pressed close to a microphone; tight muted plastic tick in the first 50 ms followed by silence. Dry with no release click.",
    { variants: 6, sprite: true },
  ),
  sfx(
    "boot-ok",
    0.24,
    0.19,
    "A tiny positive retro BIOS acknowledgment. Two unobtrusive ascending 8-bit sine notes with fast decay, first transient immediately. No music.",
    { sprite: true },
  ),
  sfx(
    "ui-hover",
    0.1,
    0.09,
    "One almost subliminal digital glitch tick at the start. Quiet dry high-frequency blip, under 70 milliseconds, immediately silent.",
    { sprite: true },
  ),
  sfx(
    "ui-click",
    0.18,
    0.19,
    "Single crisp close digital switch click in the first instant with a tiny narrow static tail, no echo.",
    { sprite: true },
  ),
  sfx(
    "glitch-burst",
    0.6,
    0.27,
    "Short digital corruption: three stuttering pulses of chopped square wave and packet static, ends abruptly. No voices.",
  ),
  sfx(
    "channel-switch",
    0.5,
    0.23,
    "Old analog TV channel change, soft relay then compressed band-limited static bursts into a short low whoosh, ends clean.",
  ),
  sfx(
    "tunnel-whoosh",
    1.5,
    0.32,
    "Fast airy digital fly-through, a rising pitch and rushing filtered air with tiny data flecks, one smooth pass with a clean tail.",
  ),
  sfx(
    "crash-alarm",
    1.5,
    0.23,
    "Retro system failure alarm, two spaced low distorted buzz pulses, slight pitch instability, sharply cut silence, no shouting.",
  ),
  sfx(
    "stack-thud",
    0.32,
    0.27,
    "One small dense plastic block hits a wooden desk immediately, a deep soft knock with a little crisp plastic attack, no bounce or room echo.",
    { variants: 3, sprite: true },
  ),
  sfx(
    "vhs-rewind",
    1.5,
    0.3,
    "VHS tape transport rewinding: a motor spins up into a mechanical tape squeal and a soft stop click. Dry and close.",
  ),
  sfx(
    "hire-me-fireworks",
    2,
    0.27,
    "Tiny retro arcade victory cue with an original rising square-wave arpeggio and a brief burst of glittering digital fireworks. Clean tail, no speech.",
  ),
  sfx(
    "konami",
    3,
    0.28,
    "Original chiptune power-up fanfare: quick ascending pulse-wave notes, a triangle bass answer and a short bright held ending. No recognizable game melody.",
  ),
  sfx(
    "dnp-hum",
    3,
    0.16,
    "Seamless low ominous electrical transformer hum, faint industrial vibration, steady loop, no rhythm or voice.",
    { loop: true },
  ),
  sfx(
    "dnp-cover",
    0.45,
    0.25,
    "A transparent industrial switch guard hinges open and catches with one dry metal clunk.",
  ),
  sfx(
    "dnp-klaxon",
    2.5,
    0.25,
    "A compact industrial warning klaxon, low and urgent, three rising pulses with a dry tail, no voice.",
  ),
  sfx(
    "dnp-suck",
    0.8,
    0.25,
    "Reversed electrical swell that pitches up into an abrupt vacuum silence, tight stereo rush, no impact.",
  ),
  sfx(
    "dnp-explosion",
    4,
    0.32,
    "Colossal cinematic explosion, massive sub bass boom, fluttering debris, long rumbling tail, no music or voice.",
  ),
  sfx(
    "dnp-chain",
    3,
    0.3,
    "Second, bigger cinematic explosion layered over a rumbling aftermath, massive sub boom, rolling secondary blasts, no music or voice.",
  ),
  sfx(
    "dnp-debris",
    2.5,
    0.22,
    "Heavy metal and concrete debris raining down after a huge explosion, scattered impacts and rattling, no music or voice.",
  ),
  sfx(
    "dnp-glass",
    1.5,
    0.25,
    "Sharp large window glass shattering with falling shards, bright and crisp, no music or voice.",
  ),
  sfx(
    "dnp-tinnitus",
    3,
    0.1,
    "Narrow ear ringing after a cinematic explosion, soft high overtone tapering smoothly to silence.",
  ),
  {
    ...voice(
      "vo-selfdestruct",
      "Self destruct sequence activated. Three. Two. One.",
      3.5,
    ),
    variants: 3,
  },
  {
    ...voice("vo-told-you", "[sighs] I told you not to press it.", 3.2),
    variants: 3,
  },
  { ...voice("vo-where-1", "[whispers] where did you go.", 2), variants: 3 },
  { ...voice("vo-where-2", "[whispers] again?", 1.5), variants: 3 },
  { ...voice("vo-where-3", "[whispers] fine. leave.", 1.8), variants: 3 },
  sfx(
    "tab-leave",
    1,
    0.14,
    "Soft CRT monitor power-down, a short descending electrical whine and a gentle signal dropout into silence. Intimate, no impact or voice.",
  ),
  sfx(
    "tab-return",
    1,
    0.14,
    "Quick retro CRT signal re-lock chirp, two soft ascending digital tones with a dry tail. No alarm, impact, music or voice.",
  ),
  sfx(
    "section-blip",
    0.32,
    0.12,
    "One soft rounded CRT navigation blip that fades quickly. No click or melody.",
  ),
  sfx(
    "terminal-key",
    0.14,
    0.1,
    "One mechanical key press, quiet close-miked damped plastic with a short transient and clean tail.",
  ),
  sfx(
    "terminal-enter",
    0.38,
    0.12,
    "A short calm two-tone retro send chime indicating a command was accepted. No melody beyond the two tones.",
  ),
  sfx(
    "terminal-error",
    0.38,
    0.12,
    "One soft low buzzer pulse for an unrecognized terminal command. Dry, muted, no alarm.",
  ),
  sfx(
    "achievement-ding",
    0.52,
    0.14,
    "A short soft video-game achievement chime, two ascending clean bell tones, gentle and no rumbling bass.",
  ),
  sfx(
    "scroll-whoosh",
    1.2,
    0.12,
    "A soft continuous filtered CRT static whoosh, narrow band, smooth loop with no impact, speech, or music.",
    { loop: true },
  ),
  sfx(
    "lens-tick",
    0.16,
    0.065,
    "One very quiet CRT scanner tick, soft and dry, with no echo, buzz, alarm, music or speech.",
  ),
  voice("voice-boot", "Signal acquired. Welcome.", 2.5),
  voice("voice-crash", "Critical error. Rebooting in creative mode.", 3.6),
  voice("voice-hire-me", "Permission granted. Let's talk.", 2.7),
  voice("voice-god-mode", "God mode enabled.", 2.3),
];

export type SoundSpec = (typeof sounds)[number];
export function variantCount(sound: SoundSpec) {
  return sound.variants ?? (sound.kind === "sfx" ? 3 : 1);
}
