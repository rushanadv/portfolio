export interface Song {
  /** Also its scene, `song-<id>`, and its file, /sound/<file>.mp3. */
  id: string;
  title: string;
  mood: string;
  file: string;
  /** Seconds until it repeats. The file runs two seconds longer. */
  loop: number;
  ground: string;
}

/** The first song plays until the visitor picks another. */
export const songs: Song[] = [
  {
    id: "lofi",
    title: "Late shift",
    mood: "Lo-fi, for slow evenings",
    file: "music",
    loop: 102.88,
    ground: "#1c100b",
  },
  {
    id: "drive",
    title: "Night drive",
    mood: "Synthwave, windows down",
    file: "drive",
    loop: 76.8,
    ground: "#180b33",
  },
  {
    id: "monsoon",
    title: "Monsoon",
    mood: "Tabla and flute, rain outside",
    file: "monsoon",
    loop: 74.667,
    ground: "#04251f",
  },
  {
    id: "funk",
    title: "Good news",
    mood: "Funk, for when it compiles",
    file: "funk",
    loop: 73.22,
    ground: "#06224d",
  },
  {
    id: "overheat",
    title: "Overheat",
    mood: "Phonk, for the arena",
    file: "overheat",
    loop: 73.846,
    ground: "#38050a",
  },
];
