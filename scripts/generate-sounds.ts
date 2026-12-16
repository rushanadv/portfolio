import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

type AudioAsset = {
  files: string[];
  duration: number;
  loop?: boolean;
  volume?: number;
  subtitle?: string;
  sprite?: [number, number][];
};

type AudioManifest = {
  source: string;
  voice_id: string | null;
  sounds: Record<string, AudioAsset>;
};
import {
  sounds,
  systemVoice,
  variantCount,
  type SoundSpec,
} from "./sounds.manifest";

const {
  values: { only, force, "pack-only": packOnly, "source-only": sourceOnly },
} = parseArgs({
  options: {
    only: { type: "string" },
    force: { type: "boolean" },
    "pack-only": { type: "boolean" },
    "source-only": { type: "boolean" },
    take: { type: "string" },
  },
});
const take = Number(
  process.argv.find((_, i, args) => args[i - 1] === "--take") ?? 1,
);
const selected = sounds.filter(({ id }) => !only || id === only);
const sourceRoot = "sounds-src";
const output = "public/sounds";

function ffmpeg(...args: string[]) {
  return execFileSync(
    "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
}

function duration(file: string) {
  return Number(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ],
      { encoding: "utf8" },
    ),
  );
}

function sourcePath(id: string, variant: number) {
  return join(sourceRoot, id, `v${variant}.mp3`);
}

const sourceTag = join(sourceRoot, ".source");
const previousSource = existsSync(sourceTag)
  ? readFileSync(sourceTag, "utf8").trim()
  : "";
const provenance = (
  packOnly ? previousSource : "elevenlabs"
) as AudioManifest["source"];
const temp = () => mkdtempSync(join(tmpdir(), "signal-audio-"));

async function generate() {
  const containsSource = sounds.some(({ id }) => existsSync(sourcePath(id, 1)));
  if (containsSource && previousSource !== "elevenlabs") {
    throw new Error(
      "The source folder has local preview audio. Move sounds-src aside before generating the ElevenLabs pack.",
    );
  }
  const missing = selected
    .flatMap((sound) =>
      Array.from({ length: variantCount(sound) }, (_, index) => ({
        sound,
        variant: index + 1,
      })),
    )
    .filter(
      ({ sound, variant }) =>
        force || !existsSync(sourcePath(sound.id, variant)),
    );
  if (!missing.length) return;

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey)
    throw new Error(
      "Set ELEVENLABS_API_KEY in the shell for this run. No credits were used.",
    );
  const client = new ElevenLabsClient({ apiKey });
  mkdirSync(sourceRoot, { recursive: true });
  writeFileSync(sourceTag, "elevenlabs\n");
  for (const { sound, variant } of missing) {
    const folder = join(sourceRoot, sound.id);
    mkdirSync(folder, { recursive: true });
    const final = sourcePath(sound.id, variant);
    console.log(`Generating ${sound.id} v${variant}`);
    try {
      let audio: ReadableStream<Uint8Array>;
      if (sound.kind === "voice") {
        audio = await client.textToSpeech.convert(
          (sound.owner && process.env.ELEVENLABS_OWNER_VOICE_ID) ||
            process.env.ELEVENLABS_SYSTEM_VOICE_ID ||
            systemVoice.voice_id,
          {
            text: sound.text!,
            modelId: "eleven_v3",
            outputFormat: "mp3_44100_128",
          },
          { maxRetries: 0 },
        );
      } else if (sound.kind === "music") {
        audio = await client.music.compose(
          {
            prompt: sound.prompt,
            modelId: "music_v2",
            musicLengthMs: sound.durationSeconds * 1000,
            forceInstrumental: true,
          },
          { timeoutInSeconds: 240, maxRetries: 0 },
        );
      } else {
        audio = await client.textToSoundEffects.convert(
          {
            text: sound.prompt,
            modelId: "eleven_text_to_sound_v2",
            durationSeconds: Math.max(0.5, sound.durationSeconds),
            loop: sound.loop,
            promptInfluence: sound.promptInfluence,
          },
          { maxRetries: 0 },
        );
      }
      writeFileSync(
        final + ".partial",
        Buffer.from(await new Response(audio).arrayBuffer()),
      );
      if (!(duration(final + ".partial") > 0))
        throw new Error("Invalid audio stream");
      renameSync(final + ".partial", final);
    } catch (error) {
      rmSync(final + ".partial", { force: true });
      const status =
        error && typeof error === "object" && "statusCode" in error
          ? error.statusCode
          : null;
      throw new Error(
        `${sound.id} v${variant} failed${status ? ` (HTTP ${status})` : ""}. Completed sources were kept.`,
      );
    }
  }
}

function render(sound: SoundSpec, input: string, wave: string) {
  const target = sound.id.startsWith("soundtrack-")
    ? -20
    : sound.id === "boot-drone" ||
        /^(tab-|dnp-|ui-|section-blip$|scroll-whoosh$|lens-tick$|terminal-|achievement-ding$)/.test(
          sound.id,
        )
      ? -18
      : sound.ambient
        ? -24
        : -16;
  const length = sound.durationSeconds;
  const staging = wave + ".trim.wav";
  const trim =
    "silenceremove=start_periods=1:start_duration=0.001:start_threshold=-60dB:start_silence=0.004:window=0.002:detection=peak";
  const voice =
    sound.kind === "voice"
      ? ",asplit[dry][wet];[wet]highpass=f=180,lowpass=f=7000,aecho=0.95:0.82:31|51|73:0.18|0.11|0.06[radio];[dry][radio]amix=inputs=2:weights='0.8 0.2':duration=longest"
      : "";
  if (sound.loop) {
    const fade = sound.id.startsWith("soundtrack-")
      ? 3
      : sound.kind === "music"
        ? 1.8
        : 0.32;
    const usable = Math.min(duration(input), length);
    const tempo = Math.max(0.5, (usable - fade) / length);
    ffmpeg(
      "-i",
      input,
      "-filter_complex",
      `[0:a]atrim=0:${usable},asplit[base][head];[base]atrim=start=${fade},asetpts=PTS-STARTPTS[tail];[head]atrim=end=${fade},asetpts=PTS-STARTPTS[start];[tail][start]acrossfade=d=${fade}:c1=qsin:c2=qsin,atempo=${tempo},apad=whole_dur=${length},atrim=end=${length}`,
      "-ar",
      "48000",
      staging,
    );
  } else {
    ffmpeg(
      "-i",
      input,
      "-af",
      `${trim},areverse,${trim},areverse${voice}`,
      "-t",
      String(length),
      staging,
    );
  }
  if (!sound.loop && !(duration(staging) > 0)) {
    ffmpeg("-i", input, "-af", `anull${voice}`, "-t", String(length), staging);
  }
  const actual = duration(staging);
  if (!Number.isFinite(actual) || actual <= 0)
    throw new Error(`No audio after trimming ${sound.id}`);
  const end = Math.min(0.055, actual / 4);
  const fade = sound.loop
    ? ""
    : `,afade=t=in:d=0.003,afade=t=out:st=${actual - end}:d=${end}`;
  // Short ticks are below the EBU integration window. Meter a padded copy, then
  // remove the padding from the render that goes into the sprite.
  ffmpeg(
    "-i",
    staging,
    "-af",
    `apad=whole_dur=0.45,loudnorm=I=${target}:TP=-1.5:LRA=7,atrim=end=${actual}${fade}`,
    "-ar",
    "48000",
    "-ac",
    sound.kind === "music" ? "2" : "1",
    wave,
  );
  rmSync(staging);
}

function encode(
  wave: string,
  folder: string,
  name: string,
  ambient = false,
): AudioAsset["files"] {
  const compact =
    /^(dnp-|vo-(?:told-you|selfdestruct)$|section-blip$|scroll-whoosh$|lens-tick$|terminal-|achievement-ding$)/.test(
      name,
    );
  ffmpeg(
    "-i",
    wave,
    "-c:a",
    "libopus",
    "-b:a",
    ambient ? "44k" : compact ? "14k" : "20k",
    "-vbr",
    "constrained",
    join(folder, name + ".webm"),
  );
  ffmpeg(
    "-i",
    wave,
    "-c:a",
    "libmp3lame",
    "-b:a",
    ambient ? "80k" : compact ? "16k" : "24k",
    "-ar",
    "24000",
    join(folder, name + ".mp3"),
  );
  return [`/sounds/${name}.webm`, `/sounds/${name}.mp3`];
}

function pack() {
  if (provenance !== "local" && provenance !== "elevenlabs")
    throw new Error("No source pack found.");
  const selectionsPath = join(sourceRoot, ".takes.json");
  const choices: Record<string, number> = existsSync(selectionsPath)
    ? JSON.parse(readFileSync(selectionsPath, "utf8"))
    : {};
  if (only && take !== 1 && !selected[0].sprite) {
    if (!existsSync(sourcePath(only, take)))
      throw new Error("The selected take has not been generated.");
    choices[only] = take;
  }
  const folder = temp();
  const manifest: AudioManifest = {
    source: provenance,
    voice_id:
      provenance === "elevenlabs"
        ? process.env.ELEVENLABS_SYSTEM_VOICE_ID || systemVoice.voice_id
        : null,
    sounds: {},
  };
  const sprites = {
    ui: { waves: [] as string[], offset: 0 },
    "stack-thud": { waves: [] as string[], offset: 0 },
    "ig-impact": { waves: [] as string[], offset: 0 },
  };
  try {
    for (const sound of sounds) {
      const variants = sound.sprite ? variantCount(sound) : 1;
      const required = Array.from({ length: variants }, (_, i) =>
        sourcePath(sound.id, !sound.sprite ? (choices[sound.id] ?? 1) : i + 1),
      );
      if (!required.every(existsSync)) continue;
      const group =
        sound.id === "stack-thud" || sound.id === "ig-impact" ? sound.id : "ui";
      const sprite = sprites[group];
      const asset: AudioAsset = {
        files: [`/sounds/${group}.webm`, `/sounds/${group}.mp3`],
        duration: 0,
        loop: sound.loop,
        volume: sound.volume,
        subtitle: sound.text?.replace(/\[[^\]]+\]\s*/g, ""),
      };
      for (const [i, input] of required.entries()) {
        const wave = join(folder, `${sound.id}-${i}.wav`);
        render(sound, input, wave);
        const seconds = duration(wave);
        asset.duration = Math.max(asset.duration, seconds);
        if (sound.sprite) {
          const padded = wave + ".pad.wav";
          ffmpeg("-i", wave, "-af", "apad=pad_dur=0.09", padded);
          sprite.waves.push(padded);
          (asset.sprite ??= []).push([sprite.offset * 1000, seconds * 1000]);
          sprite.offset += duration(padded);
        } else
          asset.files = encode(
            wave,
            folder,
            sound.id,
            sound.ambient && sound.kind === "music",
          );
      }
      manifest.sounds[sound.id] = asset;
    }

    for (const [name, sprite] of Object.entries(sprites)) {
      if (!sprite.waves.length) continue;
      const list = join(folder, `${name}-sprite.txt`);
      const wave = join(folder, `${name}.wav`);
      writeFileSync(
        list,
        sprite.waves
          .map((file) => `file '${file.replaceAll("'", "'\\''")}'`)
          .join("\n"),
      );
      ffmpeg("-f", "concat", "-safe", "0", "-i", list, "-c", "copy", wave);
      encode(wave, folder, name);
    }
    const files = [
      ...new Set(
        Object.values(manifest.sounds).flatMap((asset) => asset.files),
      ),
    ].map((file) => file.split("/").at(-1)!);
    const bytes = files.map((name) => ({
      file: name,
      bytes: statSync(join(folder, name)).size,
    }));
    console.table(bytes);
    const budget = bytes
      .filter(
        ({ file }) =>
          !file.startsWith("ambient-bed.") && !file.startsWith("soundtrack-"),
      )
      .reduce((sum, entry) => sum + entry.bytes, 0);
    console.log(
      `Non-ambient total: ${budget.toLocaleString()} / 400,000 bytes`,
    );
    if (budget >= 400_000)
      throw new Error(
        "Audio pack exceeds the 400 KB limit. Public files were left untouched.",
      );
    if (!files.length) throw new Error("No complete sounds to pack.");
    mkdirSync(output, { recursive: true });
    for (const file of files)
      writeFileSync(join(output, file), readFileSync(join(folder, file)));
    const manifestPath = join(output, "manifest.json");
    writeFileSync(
      manifestPath + ".partial",
      JSON.stringify(manifest, null, 2) + "\n",
    );
    renameSync(manifestPath + ".partial", manifestPath);
    writeFileSync(selectionsPath, JSON.stringify(choices));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function main() {
  if (
    !Number.isInteger(take) ||
    take < 1 ||
    (only && take > variantCount(selected[0] ?? sounds[0])) ||
    (!only && take !== 1)
  )
    throw new Error("Use --only <id> with a valid --take number.");
  if (!selected.length) throw new Error(`Unknown sound: ${only}`);
  execFileSync("ffmpeg", ["-version"]);
  execFileSync("ffprobe", ["-version"]);
  if (packOnly && sourceOnly)
    throw new Error("Choose either --pack-only or --source-only.");
  if (!packOnly) await generate();
  if (!sourceOnly) pack();
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Sound generation failed.",
  );
  process.exitCode = 1;
});
