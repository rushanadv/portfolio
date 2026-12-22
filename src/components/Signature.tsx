"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";
import { scenes, sceneIndex } from "@/content/scenes";
import { sign } from "@/lib/signature";
import { play, preload } from "@/lib/sound";

const colours = ["robotics", "liferpg", "robot-arm", "vaani", "docsdrive"].map(
  (id) => scenes[sceneIndex(id)].ground,
);
const paper = [243, 239, 233];
const wet = [255, 194, 26];
/** Seconds until fresh ink has the colour of the page's text. */
const dries = 0.7;
const letters = "RUSHAN";
/** What has to fit on the screen, in the units of the signature. */
const frame = { x: 543, y: -80, width: 1400, height: 520 };

interface Spark {
  letter: string;
  colour: string;
  born: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  size: number;
}

/**
 * The end of the page is signed. The camera stays close to the pen, which throws
 * off characters, and steps back while the line below is drawn.
 */
export function Signature() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const { ink, length } = sign();
    const lift = ink.findLastIndex((point) => point.down);
    const moving = document.documentElement.classList.contains("exp");
    let width = 0;
    let height = 0;
    let fit = 1;
    let time = moving ? -1 : Infinity;
    let sparks: Spark[] = [];
    let head = 0;
    let thrown = 0;
    let running = false;
    const eye = { x: 0, y: 0, zoom: 1 };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      if (time < 0) return;
      const scale = fit * eye.zoom;
      context.save();
      context.translate(width / 2, height / 2);
      context.scale(scale, scale);
      context.translate(-eye.x, -eye.y);
      // The characters fly behind the ink, so the name stays clean.
      for (const spark of sparks) {
        const age = time - spark.born;
        const left = 1 - age / spark.life;
        if (age < 0 || left <= 0) continue;
        context.save();
        context.translate(
          spark.x + spark.vx * age,
          spark.y + spark.vy * age + 420 * age * age,
        );
        context.rotate(spark.spin * age);
        context.scale(
          (spark.size / 100) * Math.min(1, left * 2),
          (spark.size / 100) * Math.min(1, left * 2),
        );
        context.fillStyle = spark.colour;
        context.fillText(spark.letter, 0, 0);
        context.restore();
      }
      context.lineCap = "round";
      for (let i = 1; i < ink.length && ink[i].t <= time; i++) {
        const point = ink[i];
        if (point.down) continue;
        const heat = Math.max(0, 1 - (time - point.t) / dries) ** 1.5;
        context.strokeStyle = `rgb(${paper.map((v, k) => Math.round(v + (wet[k] - v) * heat)).join(" ")})`;
        context.lineWidth = point.w * (1 + heat * 0.35);
        context.beginPath();
        context.moveTo(ink[i - 1].x, ink[i - 1].y);
        context.lineTo(point.x, point.y);
        context.stroke();
      }
      context.restore();
    };

    const throwSparks = (
      at: number,
      amount: number,
      force: number,
      way?: number,
    ) => {
      const point = ink[at];
      const before = ink[Math.max(0, at - 4)];
      const along = way ?? Math.atan2(point.y - before.y, point.x - before.x);
      for (let i = 0; i < amount; i++) {
        const angle = along + (Math.random() - 0.5) * 1.9;
        const speed = force * (0.3 + Math.random());
        sparks.push({
          letter: letters[thrown % letters.length],
          colour: colours[thrown % colours.length],
          born: point.t,
          life: 0.5 + Math.random() * 0.7,
          x: point.x,
          y: point.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          spin: (Math.random() - 0.5) * 9,
          size: 12 + Math.random() * 20,
        });
        thrown++;
      }
    };

    const tick = (_: number, deltaMs: number) => {
      const delta = Math.min(deltaMs / 1000, 0.05);
      time += delta;
      const from = head;
      while (head < ink.length - 1 && ink[head + 1].t <= time) head++;
      for (let i = from + 1; i <= head; i++)
        if (i % 11 === 0) throwSparks(i, 1, 280);
      if (from < ink.length - 1 && head === ink.length - 1)
        throwSparks(head, 30, 520, -2.3);

      const close = head < lift;
      const pen = ink[Math.min(ink.length - 1, head + 10)];
      const near = width < height ? 2.5 : 1.5;
      const ease = 1 - Math.exp(-(close ? 5 : 4.2) * delta);
      eye.x += ((close ? pen.x : frame.x) - eye.x) * ease;
      eye.y += ((close ? pen.y * 0.4 - 70 : frame.y) - eye.y) * ease;
      eye.zoom += ((close ? near : 1) - eye.zoom) * ease;
      sparks = sparks.filter((spark) => time - spark.born < spark.life);
      draw();
      if (time > length + 2.2) stop();
    };
    const stop = () => {
      gsap.ticker.remove(tick);
      running = false;
    };
    const start = () => {
      if (running || time >= 0) return;
      running = true;
      time = 0;
      head = thrown = 0;
      sparks = [];
      eye.x = ink[0].x + 60;
      eye.y = -150;
      eye.zoom = width < height ? 2.5 : 1.5;
      gsap.ticker.add(tick);
      void play("sign", 0.55);
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `850 100px ${getComputedStyle(element).fontFamily}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      fit = Math.min(width / frame.width, height / frame.height);
      if (!running) {
        eye.x = frame.x;
        eye.y = frame.y;
        eye.zoom = 1;
      }
      draw();
    };
    resize();
    const size = new ResizeObserver(resize);
    size.observe(element);
    // Signed again each time the visitor comes back to it.
    const sight = new IntersectionObserver(
      ([{ intersectionRatio, isIntersecting }]) => {
        if (intersectionRatio > 0.6) start();
        else if (isIntersecting) preload(["sign"]);
        else {
          stop();
          time = -1;
          draw();
        }
      },
      { threshold: [0, 0.05, 0.62] },
    );
    if (moving) sight.observe(element);
    return () => {
      stop();
      size.disconnect();
      sight.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className="signature"
      role="img"
      aria-label="Signed by hand: Rushan"
      data-reading=""
    />
  );
}
