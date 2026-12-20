export interface RoboticsMedia {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface RoboticsVideo {
  src: string;
  poster: string;
  width: number;
  height: number;
}

export interface RoboticsEntry {
  slug: string;
  title: string;
  /** YYYY-MM or YYYY-MM-DD */
  date: string;
  displayDate?: string;
  event?: string;
  round?: string;
  built?: string;
  result?: string;
  summary: string;
  /** Public URLs under /img/robotics/. */
  images: string[];
  media?: RoboticsMedia[];
  video?: RoboticsVideo;
  links?: { label: string; href: string }[];
}

export const robotics: RoboticsEntry[] = [
  {
    slug: "irc-2024-stage-1",
    title: "Line follower",
    date: "2024-01",
    displayDate: "2024",
    event: "CISCE IRC 2024",
    round: "Stage 1",
    built: "Line-follower robot using an 8-channel IR sensor array.",
    result: "Qualified Stage 1",
    summary:
      "Organised by the Council for the Indian School Certificate Examinations (CISCE) in collaboration with I-Hub Foundation for Cobotics (IHFC), the Technology Innovation Hub of IIT Delhi.",
    images: ["/img/robotics/irc-2024-certificate.webp"],
    media: [
      {
        src: "/img/robotics/irc-2024-certificate.webp",
        alt: "Certificate of Participation, CISCE Inter-School Robotics Championship 2024, made out to Rushan Advani of Swaraj India Public School",
        width: 1600,
        height: 1150,
      },
    ],
  },
  {
    slug: "irc-2024-stage-2",
    title: "Pick-and-place arm",
    date: "2024-01",
    displayDate: "2024",
    event: "CISCE IRC 2024",
    round: "Stage 2",
    built:
      "A robot with an arm that picks up objects and places them somewhere else.",
    summary:
      "The next round of the CISCE Inter-School Robotics Championship (IRC) 2024.",
    images: [],
  },
  {
    slug: "comfest-2024",
    title: "Combat robot",
    date: "2024-09",
    displayDate: "26–28 Sep 2024",
    event: "COMFEST'24 · Robowar · Kanpur",
    built: "A fighting / combat robot for the robo-war arena.",
    summary:
      "COMFEST'24, the 25th edition, 26–28 September 2024, run by Jaipuria Computer Club (JCC) at Seth Anandram Jaipuria School, Kanpur.",
    images: [
      "/img/robotics/comfest-arena.webp",
      "/img/robotics/comfest-award.webp",
    ],
    media: [
      {
        src: "/img/robotics/comfest-arena.webp",
        alt: 'An outdoor robo-war arena at COMFEST\'24: a black plywood platform with yellow-and-black hazard edges and "ROBOWAR" painted on it, several small combat robots on it, operators holding controllers, and a crowd of students behind the railing',
        width: 1600,
        height: 1200,
      },
      {
        src: "/img/robotics/comfest-award.webp",
        alt: "A framed COMFEST'24 award (25th edition, 26–28 September 2024, Seth Anandram Jaipuria School, Kanpur)",
        width: 1400,
        height: 1050,
      },
    ],
    video: {
      src: "/img/robotics/comfest-fight.mp4",
      poster: "/img/robotics/comfest-fight-poster.webp",
      width: 478,
      height: 850,
    },
  },
];
