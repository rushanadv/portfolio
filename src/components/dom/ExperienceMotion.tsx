"use client";

import { useEffect } from "react";
import { gsap, registerScrollTrigger } from "@/lib/gsap";

const clamp = gsap.utils.clamp(0, 1);

export function ExperienceMotion() {
  useEffect(() => {
    const log = document.querySelector<HTMLElement>(".git-log");
    const main = log?.querySelector<SVGPathElement>("[data-git-rail]");
    if (!log || !main) return;
    registerScrollTrigger();
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const branches = [
        ...log.querySelectorAll<SVGPathElement>("[data-git-fork]"),
      ].map((path) => ({
        path,
        row: path.closest<HTMLElement>(".git-branch")!,
        from: 0,
        to: 1,
      }));
      const lines = [...log.querySelectorAll<HTMLElement>(".git-typed")].map(
        (line) => ({
          line,
          output: line.querySelector<HTMLElement>(".git-type-text")!,
          letters: Array.from(
            line.querySelector(".git-text")?.textContent ?? "",
          ),
          from: 0,
          to: 1,
          last: -1,
        }),
      );
      const nodes = [...log.querySelectorAll<HTMLElement>("[data-git-node]")];
      const playhead = { progress: 0 };
      let nodeStarts: number[] = [];
      log.dataset.gitMotion = "active";

      const measure = () => {
        const bounds = log.getBoundingClientRect();
        const height = Math.max(1, bounds.height);
        nodeStarts = nodes.map((node) =>
          clamp((node.getBoundingClientRect().top - bounds.top) / height),
        );
        branches.forEach((branch) => {
          const box = branch.row.getBoundingClientRect();
          branch.from = clamp((box.top - bounds.top) / height);
          branch.to = Math.max(
            branch.from + 0.035,
            clamp((box.bottom - bounds.top) / height),
          );
        });
        lines.forEach((item) => {
          const box = item.line.getBoundingClientRect();
          item.from = Math.max(0, (box.top - bounds.top) / height - 0.012);
          item.to = Math.min(1, item.from + Math.max(0.049, 75 / height));
        });
      };

      const paint = () => {
        const progress = playhead.progress;
        main.style.strokeDashoffset = String(1 - progress);
        branches.forEach((branch) => {
          branch.path.style.strokeDashoffset = String(
            1 - clamp((progress - branch.from) / (branch.to - branch.from)),
          );
        });
        nodes.forEach((node, index) => {
          node.toggleAttribute("data-connected", progress >= nodeStarts[index]);
        });
        lines.forEach((item) => {
          const portion = clamp(
            (progress - item.from) / Math.max(0.01, item.to - item.from),
          );
          const count = Math.floor(portion * item.letters.length);
          if (count === item.last) return;
          item.last = count;
          item.output.textContent = item.letters.slice(0, count).join("");
        });
      };

      measure();
      const timeline = gsap
        .timeline({
          onUpdate: paint,
          scrollTrigger: {
            trigger: log,
            start: "top 80%",
            end: "bottom 60%",
            scrub: 1,
            onRefresh: () => {
              measure();
              paint();
            },
          },
        })
        .to(playhead, { progress: 1, ease: "none" });
      timeline.progress(timeline.scrollTrigger?.progress ?? 0);
      paint();

      return () => {
        delete log.dataset.gitMotion;
        main.style.removeProperty("stroke-dashoffset");
        branches.forEach(({ path }) =>
          path.style.removeProperty("stroke-dashoffset"),
        );
        nodes.forEach((node) => node.removeAttribute("data-connected"));
        lines.forEach(({ output }) => {
          output.textContent = "";
        });
      };
    });
    return () => media.revert();
  }, []);

  return null;
}
