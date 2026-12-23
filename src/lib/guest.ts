/**
 * Songs a visitor brings from Spotify, in Spotify's own player. It is asked
 * for nothing until there is a link. The page and the player only exchange
 * messages, the same ones Spotify's script sends, so none of its code runs here.
 */

const SPOTIFY = "https://open.spotify.com";

export interface Guest {
  /** What to open, as in "track/4uLU6hMCjMI75M1A2tKUQC". */
  path: string;
  title: string;
}

const ITEM =
  /^\/(?:embed\/|intl-[a-z-]+\/)*(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})\/?$/;
const spotifyItem = ({ origin, pathname }: URL) => {
  const [, kind, id] = (origin === SPOTIFY && pathname.match(ITEM)) || [];
  return kind ? `${kind}/${id}` : null;
};

const LINK =
  /(?:https?:\/\/)?(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)\/[^\s"'<>]+/i;

/** The song in what was pasted, which may have words around it. */
export function readLink(text: string) {
  const uri = text.match(/spotify:([a-z]+):([A-Za-z0-9]{22})/);
  const found = uri
    ? `${SPOTIFY}/${uri[1]}/${uri[2]}`
    : text.match(LINK)?.[0].replace(/^(?:https?:\/\/)?/i, "https://");
  if (!found || !URL.canParse(found)) return null;
  const url = new URL(found);
  const path = spotifyItem(url);
  if (path) return { path };
  // Spotify's short links say nothing until Spotify is asked.
  return /^spotify\.(app\.)?link$/.test(url.hostname)
    ? { short: url.origin + url.pathname }
    : null;
}

/** Whether this is a song kept from an earlier visit. */
export const isGuest = (value: unknown): value is Guest => {
  const { path, title } = (value ?? {}) as Partial<Guest>;
  return (
    typeof path === "string" &&
    typeof title === "string" &&
    readLink(songUrl(path))?.path === path
  );
};

export const songUrl = (path: string) => `${SPOTIFY}/${path}`;
export const signInUrl = (path: string) =>
  `https://accounts.spotify.com/login?continue=${encodeURIComponent(songUrl(path))}`;
export const playerUrl = (path: string) => `${SPOTIFY}/embed/${path}?theme=0`;

/** Asks Spotify what is behind the link. */
export async function findSong(
  text: string,
): Promise<Guest | "unknown" | "offline"> {
  const link = readLink(text);
  if (!link) return "unknown";
  const { path } = link;
  const ask = encodeURIComponent(path ? songUrl(path) : link.short!);
  try {
    const answer = await fetch(`${SPOTIFY}/oembed?url=${ask}`, {
      credentials: "omit",
      signal: AbortSignal.timeout(8000),
    });
    if (answer.status >= 400 && answer.status < 500) return "unknown";
    if (!answer.ok) throw new Error(String(answer.status));
    const { iframe_url, title } = await answer.json();
    const real = path ?? spotifyItem(new URL(iframe_url));
    if (!real) return "unknown";
    return { path: real, title: String(title || "Your song").slice(0, 90) };
  } catch {
    // Without its name, the song can still play.
    return path ? { path, title: "Your song" } : "offline";
  }
}

/** The player as it last described itself. A new object on every change. */
const idle = { playing: false, started: false, preview: false };
let state = idle;
export const playerState = () => state;
export const silentPlayer = () => idle;

/** Where the song was when the player last said so. */
let clock = { at: 0, length: 0, heard: 0 };
export const playerTime = () => ({
  at: Math.min(
    clock.at + (state.playing ? (performance.now() - clock.heard) / 1000 : 0),
    clock.length,
  ),
  length: clock.length,
});

let frame: HTMLIFrameElement | null = null;
let ready = false;
let wanted = false;
let ended = false;
/** Reports sent before the player obeyed the last command are out of date. */
let askedAt = 0;
let endTimer = 0;

/** Jumps to this second. */
export function seekPlayer(at: number) {
  if (!ready) return;
  clock = { ...clock, at, heard: performance.now() };
  frame?.contentWindow?.postMessage(
    { command: "seek", timestamp: at },
    SPOTIFY,
  );
}

const say = (command: string) =>
  frame?.contentWindow?.postMessage({ command }, SPOTIFY);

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
  clock = { at: 0, length: 0, heard: 0 };
  const events = new AbortController();
  const { signal } = events;
  const update = (next: Partial<typeof idle>) => {
    const merged = { ...state, ...next };
    const keys = Object.keys(merged) as (keyof typeof idle)[];
    if (keys.every((key) => merged[key] === state[key])) return;
    state = merged;
    hooks.change();
  };
  update(idle);

  const begin = () => {
    if (ready) return;
    ready = true;
    if (wanted) wantPlayer(true);
  };
  const report = (playing: boolean, done: boolean, preview: boolean) => {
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
    update({ playing, preview, started: state.started || playing });
  };

  const hear = ({ data }: MessageEvent) => {
    if (data?.type === "ready") {
      say("load_complete_ack");
      begin();
    }
    if (data?.type !== "playback_update" || !data.payload) return;
    const { isPaused, isBuffering, duration, position } = data.payload;
    clock = {
      at: position / 1000,
      length: duration / 1000,
      heard: performance.now(),
    };
    const done = duration > 0 && position >= duration - 60;
    report(
      !isPaused && !isBuffering && !done,
      done,
      duration > 0 && duration < 30500,
    );
  };
  window.addEventListener(
    "message",
    (event) => {
      if (event.source === element.contentWindow && event.origin === SPOTIFY)
        hear(event);
    },
    { signal },
  );
  return () => {
    events.abort();
    clearTimeout(endTimer);
    if (frame === element) frame = null;
    update(idle);
  };
}
