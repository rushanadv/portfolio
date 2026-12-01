import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const description =
  "A calm, intimate, slightly breathy androgynous AI voice, close to the microphone, deep and warm, subtle digital texture, speaks slowly and confidently like a sci-fi ship computer that is also your friend.";
const folder = "sounds-src/voice-design";
const list = join(folder, "previews.json");

async function main() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey)
    throw new Error("Set ELEVENLABS_API_KEY in the shell for this run.");
  const client = new ElevenLabsClient({ apiKey });
  const selection = process.argv[2];
  await mkdir(folder, { recursive: true });
  if (selection) {
    if (!/^[1-3]$/.test(selection))
      throw new Error("Choose preview 1, 2, or 3.");
    const ids: string[] = JSON.parse(await readFile(list, "utf8"));
    const generatedVoiceId = ids[Number(selection) - 1];
    if (!generatedVoiceId)
      throw new Error("Generate previews before choosing one.");
    const voice = await client.textToVoice.create(
      {
        voiceName: "SIGNAL",
        voiceDescription: description,
        generatedVoiceId,
      },
      { maxRetries: 0 },
    );
    console.log(
      `Set ELEVENLABS_SYSTEM_VOICE_ID=${voice.voiceId} for subsequent generation.`,
    );
    return;
  }
  const result = await client.textToVoice.design(
    {
      voiceDescription: description,
      modelId: "eleven_ttv_v3",
      outputFormat: "mp3_44100_128",
      text: "Signal detected. Decrypting identity. Match found. Incoming broadcasts. Look closer. End of transmission. Come back soon.",
    },
    { maxRetries: 0 },
  );
  if (result.previews.length < 3)
    throw new Error("ElevenLabs returned fewer than three previews.");
  const previews = result.previews.slice(0, 3);
  await Promise.all(
    previews.map((preview, i) =>
      writeFile(
        join(folder, `preview-${i + 1}.mp3`),
        Buffer.from(preview.audioBase64, "base64"),
      ),
    ),
  );
  await writeFile(
    list,
    JSON.stringify(previews.map((preview) => preview.generatedVoiceId)),
  );
  console.log(
    `Listen to the three previews in ${folder}. Run this script again with the chosen number.`,
  );
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error && !("statusCode" in error)
      ? error.message
      : "ElevenLabs voice design failed.",
  );
  process.exitCode = 1;
});
