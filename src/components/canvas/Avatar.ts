const gaussian = (value: number, center: number, width: number) =>
  Math.exp(-Math.pow((value - center) / width, 2));

export function avatarLuminance(x: number, y: number, wink = false) {
  const shiftedX = x + 0.09;
  const jaw = 1 - Math.max(0, y - 0.14) * 0.5;
  const z = 1 - (shiftedX / (0.52 * jaw)) ** 2 - ((y + 0.15) / 0.74) ** 2;
  const shoulders = 1 - (x / 0.94) ** 2 - ((y - 0.99) / 0.32) ** 2;
  const neck = 1 - ((x + 0.04) / 0.25) ** 2 - ((y - 0.63) / 0.35) ** 2;
  if (z <= 0) {
    return Math.max(0, shoulders * (0.19 - x * 0.12), neck * 0.27);
  }

  const depth = Math.sqrt(z);
  const eyeX = Math.abs(shiftedX - 0.045);
  const eyeHeight = wink && shiftedX < 0.045 ? 0.022 : 0.068;
  const eyes = gaussian(y, -0.13, eyeHeight) * gaussian(eyeX, 0.2, 0.109);
  const brow = gaussian(y, -0.23, 0.048) * gaussian(eyeX, 0.21, 0.16);
  const nose = gaussian(shiftedX, 0.087, 0.076) * gaussian(y, 0.025, 0.19);
  const nostrils = gaussian(y, 0.157, 0.025) * gaussian(shiftedX, 0.07, 0.12);
  const mouth =
    gaussian(y, 0.286 + shiftedX * 0.025, 0.033) *
    gaussian(shiftedX, 0.05, 0.19);
  const chin = gaussian(y, 0.398, 0.074) * gaussian(shiftedX, 0.025, 0.23);
  const light = 0.26 + 0.47 * depth - 0.49 * shiftedX - 0.16 * y;
  return Math.min(
    1,
    Math.max(
      0.04,
      light -
        eyes * 0.53 -
        brow * 0.14 +
        nose * 0.38 -
        nostrils * 0.39 -
        mouth * 0.48 +
        chin * 0.15,
    ),
  );
}

const glyphs = " .:;+=xX#@";
export const asciiAvatar = (wink = false) =>
  Array.from({ length: 38 }, (_, row) =>
    Array.from({ length: 65 }, (_, column) => {
      const light = avatarLuminance(
        (column / 64) * 2 - 1,
        (row / 37) * 2 - 1,
        wink,
      );
      return glyphs[Math.round(light * (glyphs.length - 1))];
    }).join(""),
  ).join("\n");

export const avatarText = asciiAvatar();
