/**
 * Songs a visitor brings, from Spotify or YouTube, each in that site's own
 * player. Neither is asked for anything until there is a link. The page and
 * the player only exchange messages, the same ones the sites' own scripts
 * send, so none of their code runs here.
 */

const SPOTIFY = "https://open.spotify.com";
const YOUTUBE = "https://www.youtube.com";
/** YouTube's player for pages that should not follow their visitors around. */
const TUBE = "https://www.youtube-nocookie.com";

export interface Guest {
  /** What to open, as in "track/4uLU6hMCjMI75M1A2tKUQC" or "video/dQw4w9WgXcQ". */
  path: string;
  title: string;
}

export const isVideo = (path: string) => path.startsWith("video/");

const ITEM =
  /^\/(?:embed\/|intl-[a-z-]+\/)*(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})\/?$/;
const spotifyItem = ({ origin, pathname }: URL) => {
  const [, kind, id] = (origin === SPOTIFY && pathname.match(ITEM)) || [];
  return kind ? `${kind}/${id}` : null;
};
const youtubeItem = ({ hostname, pathname, searchParams }: URL) => {
  const host = hostname.replace(/^(www|m|music)\./, "");
  const id =
    host === "youtu.be"
      ? pathname.slice(1)
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? pathname === "/watch"
          ? searchParams.get("v")
          : pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
        : null;
  return id && /^[\w-]{11}$/.test(id) ? `video/${id}` : null;
};

const LINK =
  /(?:https?:\/\/)?(?:open\.spotify\.com|spotify\.link|spotify\.app\.link|(?:(?:www|m|music)\.)?youtube\.com|youtu\.be)\/[^\s"'<>]+/i;

/** The song in what was pasted, which may have words around it. */
export function readLink(text: string) {
  const uri = text.match(/spotify:([a-z]+):([A-Za-z0-9]{22})/);
  const found = uri
    ? `${SPOTIFY}/${uri[1]}/${uri[2]}`
    : text.match(LINK)?.[0].replace(/^(?:https?:\/\/)?/i, "https://");
  if (!found || !URL.canParse(found)) return null;
  const url = new URL(found);
  const path = spotifyItem(url) ?? youtubeItem(url);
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

export const songUrl = (path: string) =>
  isVideo(path) ? `${YOUTUBE}/watch?v=${path.slice(6)}` : `${SPOTIFY}/${path}`;
export const signInUrl = (path: string) =>
  `https://accounts.spotify.com/login?continue=${encodeURIComponent(songUrl(path))}`;
export const playerUrl = (path: string) =>
  isVideo(path)
    ? `${TUBE}/embed/${path.slice(6)}?enablejsapi=1&playsinline=1&rel=0&controls=0&fs=0&iv_load_policy=3&origin=${encodeURIComponent(location.origin)}`
    : `${SPOTIFY}/embed/${path}?theme=0`;

/** Videos carry notes for search engines. The song's name is enough. */
const tidy = (title: string) =>
  title
    .replace(
      /\s*[([][^)\]]*\b(official|video|audio|lyrics?|lyrical|visuali[sz]er|remaster(ed)?|hd|hq|4k)\b[^)\]]*[)\]]/gi,
      "",
    )
    .replace(/\s+[|｜].*$/, "")
    .trim() || title;

/** Asks Spotify or YouTube what is behind the link. */
export async function findSong(
  text: string,
): Promise<Guest | "unknown" | "offline"> {
  const link = readLink(text);
  if (!link) return "unknown";
  const { path } = link;
  const ask = encodeURIComponent(path ? songUrl(path) : link.short!);
  try {
    const answer = await fetch(
      path && isVideo(path)
        ? `${YOUTUBE}/oembed?format=json&url=${ask}`
        : `${SPOTIFY}/oembed?url=${ask}`,
      { credentials: "omit", signal: AbortSignal.timeout(8000) },
    );
    // YouTube answers 401 or 403 when a video may not leave its site.
    if ([401, 403].includes(answer.status) && path)
      return { path, title: "Your song" };
    if (answer.status >= 400 && answer.status < 500) return "unknown";
    if (!answer.ok) throw new Error(String(answer.status));
    const { iframe_url, title } = await answer.json();
    const real = path ?? spotifyItem(new URL(iframe_url));
    if (!real) return "unknown";
    const name = String(title || "Your song");
    return {
      path: real,
      title: (isVideo(real) ? tidy(name) : name).slice(0, 90),
    };
  } catch {
    // Without its name, the song can still play.
    return path ? { path, title: "Your song" } : "offline";
  }
}

/** The player as it last described itself. A new object on every change. */
const idle = { playing: false, started: false, preview: false, failed: false };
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
let video = false;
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
  if (video)
    frame?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func: "seekTo", args: [at, true] }),
      TUBE,
    );
  else
    frame?.contentWindow?.postMessage(
      { command: "seek", timestamp: at },
      SPOTIFY,
    );
}

const say = (command: string) =>
  video
    ? frame?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: `${command}Video`, args: [] }),
        TUBE,
      )
    : frame?.contentWindow?.postMessage({ command }, SPOTIFY);

/** Play or pause. Remembered until the player has loaded. */
export function wantPlayer(play: boolean) {
  wanted = play;
  askedAt = performance.now();
  clearTimeout(endTimer);
  if (!ready) return;
  if (play) {
    if (video) say("play");
    else say(ended ? "play_from_start" : state.started ? "resume" : "play");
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
export function connectPlayer(
  element: HTMLIFrameElement,
  path: string,
  hooks: Hooks,
) {
  frame = element;
  video = isVideo(path);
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

  const hearSpotify = ({ data }: MessageEvent) => {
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
  const hearYouTube = ({ data }: MessageEvent) => {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (message?.event === "onReady") begin();
    if (message?.event === "onError") update({ failed: true, playing: false });
    const { currentTime, duration } = message?.info ?? {};
    if (typeof duration === "number") clock.length = duration;
    if (typeof currentTime === "number")
      clock = { ...clock, at: currentTime, heard: performance.now() };
    // 0 is over, 1 plays. Most messages only tell the time.
    const now = message?.info?.playerState;
    if (typeof now === "number") report(now === 1, now === 0, false);
  };

  window.addEventListener(
    "message",
    (event) => {
      if (event.source !== element.contentWindow) return;
      if (video && event.origin === TUBE) hearYouTube(event);
      if (!video && event.origin === SPOTIFY) hearSpotify(event);
    },
    { signal },
  );
  // YouTube's player says nothing until it knows that someone listens.
  if (video)
    element.addEventListener(
      "load",
      () =>
        element.contentWindow?.postMessage(
          JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
          TUBE,
        ),
      { signal },
    );
  return () => {
    events.abort();
    clearTimeout(endTimer);
    if (frame === element) frame = null;
    update(idle);
  };
}
