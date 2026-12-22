/**
 * Songs from Spotify, in its own player. Nothing is asked of Spotify until a
 * visitor brings a link. The page and the player only exchange messages, the
 * same ones Spotify's embed script sends, so none of its code runs here.
 */

const HOME = "https://open.spotify.com";
const ITEM =
  /^\/(?:embed\/|intl-[a-z-]+\/)*(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})\/?$/;

export interface Guest {
  /** What to open in the player, as in "track/4uLU6hMCjMI75M1A2tKUQC". */
  path: string;
  title: string;
}

const itemIn = (url: URL) => {
  const [, kind, id] = (url.origin === HOME && url.pathname.match(ITEM)) || [];
  return kind ? `${kind}/${id}` : null;
};

/** The Spotify address in what was pasted, which may have words around it. */
export function readLink(text: string) {
  const uri = text.match(/spotify:([a-z]+):([A-Za-z0-9]{22})/);
  const found = uri
    ? `${HOME}/${uri[1]}/${uri[2]}`
    : text.match(
        /(?:https?:\/\/)?(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)\/[^\s"'<>]+/i,
      )?.[0];
  if (!found) return null;
  try {
    const url = new URL(found.replace(/^(?:https?:\/\/)?/i, "https://"));
    return url.origin === HOME && !itemIn(url) ? null : url;
  } catch {
    return null;
  }
}

/** Asks Spotify what is behind the link. Short links only work this way. */
export async function findSong(
  text: string,
): Promise<Guest | "unknown" | "offline"> {
  const url = readLink(text);
  if (!url) return "unknown";
  const path = itemIn(url);
  const ask = `${HOME}/oembed?url=${encodeURIComponent(path ? `${HOME}/${path}` : url.origin + url.pathname)}`;
  try {
    const answer = await fetch(ask, {
      credentials: "omit",
      signal: AbortSignal.timeout(8000),
    });
    if (answer.status >= 400 && answer.status < 500) return "unknown";
    if (!answer.ok) throw new Error(String(answer.status));
    const { iframe_url, title } = await answer.json();
    const real = path ?? itemIn(new URL(iframe_url));
    if (!real) return "unknown";
    return { path: real, title: String(title || "Your song").slice(0, 90) };
  } catch {
    // Without its name, the song can still play.
    return path ? { path, title: "Your song" } : "offline";
  }
}

export const songUrl = (path: string) => `${HOME}/${path}`;
export const signInUrl = (path: string) =>
  `https://accounts.spotify.com/login?continue=${encodeURIComponent(songUrl(path))}`;
export const playerUrl = (path: string) => `${HOME}/embed/${path}?theme=0`;

/** The player as it last described itself. A new object on every change. */
let state = { playing: false, started: false, preview: false };
export const playerState = () => state;

let frame: HTMLIFrameElement | null = null;
let ready = false;
let wanted = false;
let ended = false;
/** Reports sent before the player obeyed the last command are out of date. */
let askedAt = 0;
let endTimer = 0;

const say = (command: string) =>
  frame?.contentWindow?.postMessage({ command }, HOME);

/** Play or pause. Remembered until the player has loaded. */
export function wantPlayer(play: boolean) {
  wanted = play;
  askedAt = performance.now();
  clearTimeout(endTimer);
  if (!ready) return;
  if (play) {
    say(ended ? "play_from_start" : state.started ? "resume" : "play");
    ended = false;
  } else if (!ended) say("pause");
}

/** Another song means another player, so commands wait until it is there. */
export const expectPlayer = () => void (ready = false);

interface Hooks {
  change: () => void;
  /** The visitor pressed play on the player itself. */
  pressed: () => void;
  /** The song is over. */
  over: () => void;
}

/** Listens to this player until the returned function is called. */
export function connectPlayer(element: HTMLIFrameElement, hooks: Hooks) {
  frame = element;
  ready = ended = false;
  const update = (next: Partial<typeof state>) => {
    const merged = { ...state, ...next };
    if (
      merged.playing === state.playing &&
      merged.started === state.started &&
      merged.preview === state.preview
    )
      return;
    state = merged;
    hooks.change();
  };
  update({ playing: false, started: false, preview: false });
  const listen = ({ origin, source, data }: MessageEvent) => {
    if (origin !== HOME || source !== element.contentWindow) return;
    if (data?.type === "ready") {
      say("load_complete_ack");
      if (ready) return;
      ready = true;
      if (wanted) wantPlayer(true);
    }
    if (data?.type !== "playback_update" || !data.payload) return;
    const { isPaused, isBuffering, duration, position } = data.payload;
    const done = duration > 0 && position >= duration - 60;
    const playing = !isPaused && !isBuffering && !done;
    clearTimeout(endTimer);
    // An album goes on to its next song, so wait before calling it the end.
    if (done && wanted)
      endTimer = window.setTimeout(() => {
        ended = true;
        wanted = false;
        hooks.over();
      }, 2500);
    if (playing && !wanted) {
      if (performance.now() - askedAt < 1500) return;
      wanted = true;
      hooks.pressed();
    }
    update({
      playing,
      started: state.started || playing,
      preview: duration > 0 && duration < 30500,
    });
  };
  window.addEventListener("message", listen);
  return () => {
    window.removeEventListener("message", listen);
    clearTimeout(endTimer);
    if (frame === element) frame = null;
    update({ playing: false, started: false, preview: false });
  };
}
