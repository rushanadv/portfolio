"use client";

import { useEffect, useRef } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./robotics.module.css";

const track = (x: number) =>
  92 + 43 * Math.sin(x / 53) + 15 * Math.sin(x / 26 + 0.5);
const slope = (x: number) => (track(x + 1) - track(x - 1)) / 2;
const trackPath = Array.from({ length: 111 }, (_, i) => {
  const x = 20 + i * 4;
  return `${i === 0 ? "M" : "L"}${x} ${track(x).toFixed(2)}`;
}).join(" ");
const toDegrees = 180 / Math.PI;
const sensorOffsets = [-15.75, -11.25, -6.75, -2.25, 2.25, 6.75, 11.25, 15.75];
const sensorGlyphs = "·░▒▓█";

function linePose(progress: number) {
  const x = 36 + progress * 408;
  const heading = Math.atan(slope(x));
  const y = track(x) + 4 * Math.sin(progress * 19);
  const rotation = `translate(${x} ${y}) rotate(${heading * toDegrees})`;
  return { x, y, heading, rotation };
}

function readSensor(
  { x, y, heading }: ReturnType<typeof linePose>,
  offset: number,
) {
  const sampleX = x + 14 * Math.cos(heading) - offset * Math.sin(heading);
  const sampleY = y + 14 * Math.sin(heading) + offset * Math.cos(heading);
  const distance =
    Math.abs(sampleY - track(sampleX)) / Math.hypot(1, slope(sampleX));
  const strength = Math.max(0, Math.min(4, Math.round(4 - distance * 0.55)));
  return sensorGlyphs[strength];
}

const baseX = 130;
const baseY = 137;
const upperLink = 85;
const lowerLink = 76;
const pickX = 202;
const dropX = 278;
const tableY = 166;
const ease = (t: number) => t * t * (3 - 2 * t);
const between = (p: number, a: number, b: number) =>
  ease(Math.max(0, Math.min(1, (p - a) / (b - a))));

function armPose(progress: number) {
  const reach = between(progress, 0, 0.26);
  const lift = between(progress, 0.28, 0.41);
  const carry = between(progress, 0.38, 0.71);
  const setDown = between(progress, 0.68, 0.83);
  const release = between(progress, 0.85, 1);
  const x =
    175 + (pickX - 175) * reach + (dropX - pickX) * carry - 42 * release;
  const y =
    95 + (tableY - 12 - 95) * reach - 60 * lift + 60 * setDown - 52 * release;
  const dx = x - baseX;
  const dy = y - baseY;
  const radius = Math.hypot(dx, dy);
  const bend = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        (radius ** 2 - upperLink ** 2 - lowerLink ** 2) /
          (2 * upperLink * lowerLink),
      ),
    ),
  );
  const shoulder =
    Math.atan2(dy, dx) -
    Math.atan2(
      lowerLink * Math.sin(bend),
      upperLink + lowerLink * Math.cos(bend),
    );
  const elbow = shoulder + bend;
  const elbowX = baseX + upperLink * Math.cos(shoulder);
  const elbowY = baseY + upperLink * Math.sin(shoulder);
  const holding = progress >= 0.27 && progress < 0.85;
  return {
    upper: `translate(${baseX} ${baseY}) rotate(${shoulder * toDegrees})`,
    lower: `translate(${elbowX} ${elbowY}) rotate(${elbow * toDegrees})`,
    grip: `translate(${x} ${y})`,
    block: `translate(${holding ? x : progress < 0.27 ? pickX : dropX} ${holding ? y + 12 : tableY})`,
    jaw: holding ? "]■[" : "] [",
  };
}

const lineHome = linePose(1);
const armHome = armPose(1);

export function RobotDemo({ kind }: { kind: "line" | "arm" }) {
  const root = useRef<HTMLDivElement>(null);
  const noFlash = useSiteStore((state) => state.noFlash);
  const live = useSiteStore((state) => state.introState === "live");

  useEffect(() => {
    const node = root.current;
    if (!node || noFlash || !live) return;

    const robot = node.querySelector("[data-demo-robot]");
    const sensor = node.querySelector("[data-demo-sensors]");
    const upper = node.querySelector("[data-demo-upper]");
    const lower = node.querySelector("[data-demo-lower]");
    const grip = node.querySelector("[data-demo-grip]");
    const block = node.querySelector("[data-demo-block]");
    const jaws = node.querySelector("[data-demo-jaws]");
    let last = -1;
    const paint = (p: number) => {
      if (last === p) return;
      last = p;
      if (kind === "line") {
        const pose = linePose(p);
        robot?.setAttribute("transform", pose.rotation);
        if (sensor) {
          let readout = "[";
          for (const offset of sensorOffsets)
            readout += ` ${readSensor(pose, offset)}`;
          sensor.textContent = `${readout} ]`;
        }
      } else {
        const pose = armPose(p);
        upper?.setAttribute("transform", pose.upper);
        lower?.setAttribute("transform", pose.lower);
        grip?.setAttribute("transform", pose.grip);
        block?.setAttribute("transform", pose.block);
        if (jaws && jaws.textContent !== pose.jaw) jaws.textContent = pose.jaw;
      }
    };

    registerScrollTrigger();
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const update = ({ progress }: ScrollTrigger) => {
        if (!document.hidden) paint(progress);
      };
      const trigger = ScrollTrigger.create({
        trigger: node,
        start: "top 87%",
        end: "bottom 29%",
        onUpdate: update,
        onRefresh: update,
      });
      update(trigger);
      const onVisibility = () => update(trigger);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        trigger.kill();
        paint(1);
      };
    });
    return () => media.revert();
  }, [kind, live, noFlash]);

  return (
    <div className={styles.demo} ref={root} aria-hidden="true">
      {kind === "line" ? (
        <>
          <svg viewBox="0 0 480 190">
            <path className={styles.trackHalo} d={trackPath} />
            <path className={styles.track} d={trackPath} />
            <g data-demo-robot="" transform={lineHome.rotation}>
              <rect x="-14" y="-11" width="28" height="22" />
              <text x="0" y="1">
                [»]
              </text>
            </g>
          </svg>
          <div className={styles.readout}>
            IR ARRAY{" "}
            <code data-demo-sensors="">
              [{" "}
              {sensorOffsets
                .map((offset) => readSensor(lineHome, offset))
                .join(" ")}{" "}
              ]
            </code>
          </div>
        </>
      ) : (
        <svg viewBox="0 0 480 200">
          <path className={styles.bench} d="M28 175H452" />
          <text className={styles.benchLabel} x={pickX} y="190">
            PICK
          </text>
          <text className={styles.benchLabel} x={dropX} y="190">
            PLACE
          </text>
          <path className={styles.bench} d="M105 175V160H155V175" />
          <path className={styles.bench} d="M130 160V137" />
          <g data-demo-upper="" transform={armHome.upper}>
            <line x2={upperLink} />
            <text x="0" y="0">
              ⊕
            </text>
          </g>
          <g data-demo-lower="" transform={armHome.lower}>
            <line x2={lowerLink} />
            <text x="0" y="0">
              ⊕
            </text>
          </g>
          <g data-demo-grip="" transform={armHome.grip}>
            <text data-demo-jaws="" x="0" y="0">
              {armHome.jaw}
            </text>
          </g>
          <g data-demo-block="" transform={armHome.block}>
            <rect x="-8" y="-8" width="16" height="16" />
          </g>
        </svg>
      )}
    </div>
  );
}
