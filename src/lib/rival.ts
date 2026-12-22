/** How the rival fights. It only decides; the arena moves it like any other robot. */

export interface Fighter {
  x: number;
  z: number;
  heading: number;
  /** Speed along its own nose. */
  forward: number;
}

type Mood = "stalk" | "aim" | "charge" | "stunned" | "back";

export interface Rival {
  mood: Mood;
  /** Seconds left in this mood. */
  left: number;
  /** Which way round it circles. */
  side: number;
  stuck: number;
  /** Hits taken while stunned. */
  hits: number;
}

export const newRival = (): Rival => ({
  mood: "back",
  left: 0.9,
  side: 1,
  stuck: 0,
  hits: 0,
});

export function feel(rival: Rival, mood: Mood, seconds: number) {
  rival.mood = mood;
  rival.left = seconds;
  rival.stuck = rival.hits = 0;
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** The turn, in radians, that would point `me` at a place. */
export function bearing(me: Fighter, x: number, z: number) {
  const turn = Math.atan2(me.x - x, me.z - z) - me.heading;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/**
 * Circle, stop and flash, charge in a straight line. A charge that misses
 * leaves it stunned, which is the visitor's chance. `anger` runs from 0 to 1.
 */
export function think(
  rival: Rival,
  me: Fighter,
  you: Fighter,
  anger: number,
  delta: number,
) {
  rival.left -= delta;
  const far = Math.hypot(you.x - me.x, you.z - me.z);
  const toYou = bearing(me, you.x, you.z);
  const over = rival.left <= 0;

  switch (rival.mood) {
    case "stalk": {
      if (over && far < 9 && far > 2.6 && Math.abs(toYou) < 1.1) {
        feel(rival, "aim", 0.85 - anger * 0.3);
        return { gas: 0, steer: 0 };
      }
      // Too close to circle: turn on the other robot and push.
      if (far < 3.6)
        return {
          gas: Math.abs(toYou) < 0.7 ? 0.9 : 0.15,
          steer: clamp(-toYou * 2.6, -1, 1),
        };
      // Head for a spot beside the other robot, not for the robot itself.
      const reach = far > 6 ? 1.5 : 4.2;
      const nx = (you.z - me.z) / (far || 1);
      const nz = -(you.x - me.x) / (far || 1);
      const x = clamp(you.x + nx * reach * rival.side, -7, 7);
      const z = clamp(you.z + nz * reach * rival.side, -7, 7);
      const turn = bearing(me, x, z);
      rival.stuck = Math.abs(me.forward) < 0.6 ? rival.stuck + delta : 0;
      if (rival.stuck > 0.9) {
        rival.side *= -1;
        feel(rival, "back", 0.7);
      }
      return {
        gas: (0.55 + anger * 0.2) * (Math.abs(turn) > 1.4 ? 0.4 : 1),
        steer: clamp(-turn * 1.8, -1, 1),
      };
    }

    case "aim":
      if (over) feel(rival, "charge", 1.25);
      return { gas: -0.12, steer: clamp(-toYou * 2.4, -1, 1) };

    case "charge":
      if (over) {
        rival.side *= -1;
        feel(rival, "stunned", 1.5 - anger * 0.3);
      }
      return {
        gas: 1.2 + anger * 0.2,
        steer: clamp(-toYou, -1, 1) * (Math.abs(toYou) < 1 ? 0.3 : 0),
      };

    case "stunned":
      if (over) feel(rival, "stalk", 1.3 - anger * 0.7);
      return { gas: 0, steer: 0 };

    case "back":
      if (over) feel(rival, "stalk", 0.9 - anger * 0.5);
      return { gas: -0.8, steer: clamp(-toYou, -0.6, 0.6) };
  }
}
