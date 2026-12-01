import { gsap, ScrollTrigger } from "./gsap";
import { startSmoothScroll, scrollSignal } from "./lenis";
import { createDecryptPainter } from "./decryption";
import { playChannelCue, playSound, setAudioProgress } from "./audio";
import { resetWorkSignal, workSignal } from "./workSignal";
import { sectionIds, useSiteStore } from "@/store/useSiteStore";

const unit = gsap.utils.clamp(0, 1);
const smooth = (n: number) => {
  const x = unit(n);
  return x * x * (3 - 2 * x);
};
const local = (position: number, from: number, to: number) =>
  unit((position - from) / Math.max(to - from, 1));
const top = (element: HTMLElement) =>
  element.getBoundingClientRect().top + window.scrollY;

export function startChoreography() {
  const main = document.querySelector<HTMLElement>(".content-layer");
  const sections = sectionIds.map((id) => document.getElementById(id));
  const about = sections[1];
  const work = sections[2];
  const tunnel = main?.querySelector<HTMLElement>(".scroll-tunnel");
  if (
    !main ||
    !about ||
    !work ||
    !tunnel ||
    sections.some((section) => !section)
  )
    return;
  const nodes = sections as HTMLElement[];
  const channels = [...work.querySelectorAll<HTMLElement>(".project-channel")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let cleanup: (() => void) | undefined;
  let initial = true;

  const configure = () => {
    cleanup?.();
    const enhanced = !reduced.matches;
    const paintBiography = createDecryptPainter(about);
    if (enhanced) main.dataset.choreography = "active";
    const stopSmooth = enhanced ? startSmoothScroll() : undefined;
    const pins = enhanced
      ? [about, ...channels].map((section) =>
          ScrollTrigger.create({
            trigger: section,
            pin: section.querySelector<HTMLElement>("[data-scroll-pin]")!,
            start: "top top",
            end: "bottom bottom",
            pinSpacing: false,
            invalidateOnRefresh: true,
          }),
        )
      : [];
    const timelinePosition = { progress: 0 };
    let viewport = 1;
    let end = 1;
    let starts: number[] = [];
    let projectStarts: number[] = [];
    let tunnelStart = 0;
    let previousChannel = -1;
    let tunnelAudible = false;
    let changedAt = 0;

    const measure = () => {
      viewport = document.documentElement.clientHeight;
      end = Math.max(1, ScrollTrigger.maxScroll(window));
      starts = nodes.map(top);
      projectStarts = channels.map(top);
      tunnelStart = top(tunnel) - viewport * 0.18;
    };

    const paint = () => {
      if (!enhanced || !starts.length) return;
      const position = timelinePosition.progress * end;
      const playing = useSiteStore.getState().introState === "live";
      workSignal.tunnel = playing ? local(position, tunnelStart, starts[1]) : 0;
      const insideTunnel = workSignal.tunnel > 0.08 && workSignal.tunnel < 0.95;
      if (insideTunnel && !tunnelAudible) playSound("tunnel-whoosh");
      tunnelAudible = insideTunnel;
      paintBiography(
        local(
          position,
          starts[1] - viewport * 0.08,
          starts[1] + viewport * 1.55,
        ),
      );
      const next =
        position < projectStarts[0] - viewport * 0.28 ||
        position > starts[3] - viewport * 0.4
          ? -1
          : projectStarts.findLastIndex(
              (from) => position >= from - viewport * 0.28,
            );
      workSignal.index = next;
      if (previousChannel !== next) {
        const now = performance.now();
        if (previousChannel >= 0 && next >= 0 && playing) {
          workSignal.wipe = 1;
          if (now - changedAt > 200 && useSiteStore.getState().soundOn)
            playChannelCue();
          changedAt = now;
        }
        previousChannel = next;
      }
      if (next < 0) {
        workSignal.lock = 0;
        return;
      }
      const progress = local(
        position,
        projectStarts[next],
        projectStarts[next + 1] ?? starts[3],
      );
      workSignal.lock =
        smooth((progress - 0.1) / 0.22) *
        (1 - smooth((progress - 0.83) / 0.17));
    };

    const update = (self: ScrollTrigger) => {
      const position = window.scrollY + viewport * 0.44;
      const next = starts.findIndex((start) => start > position);
      const index = next < 0 ? nodes.length - 1 : Math.max(0, next - 1);
      const section = sectionIds[index];
      if (useSiteStore.getState().activeSection !== section)
        useSiteStore.getState().setSection(section);
      const span =
        index >= nodes.length - 1
          ? 0
          : local(position, starts[index], starts[index + 1]);
      scrollSignal.section = index + Math.max(0, (span - 0.55) / 0.45);
      scrollSignal.progress = self.progress;
      setAudioProgress(self.progress);
      workSignal.velocity = self.getVelocity();
      scrollSignal.velocity = gsap.utils.clamp(
        -1,
        1,
        workSignal.velocity / 2000,
      );
    };

    measure();
    const settings = {
      start: 0,
      end: "max",
      onUpdate: update,
      onRefresh: (self: ScrollTrigger) => {
        measure();
        update(self);
        paint();
      },
    };
    const master = enhanced
      ? gsap
          .timeline({
            onUpdate: paint,
            scrollTrigger: { ...settings, scrub: 1 },
          })
          .to(timelinePosition, { progress: 1, duration: 1, ease: "none" })
      : null;
    const tracker = master?.scrollTrigger ?? ScrollTrigger.create(settings);
    ScrollTrigger.refresh();
    update(tracker);
    if (master) {
      master.progress(tracker.progress);
      paint();
    }
    // Native fragment navigation can run before the pinned sections reserve space.
    const anchorFrame =
      initial &&
      requestAnimationFrame(() => {
        const target = nodes.find((node) => `#${node.id}` === location.hash);
        if (!target || window.scrollY >= top(target) - 5) return;
        window.scrollTo(0, top(target));
        ScrollTrigger.update();
        master?.progress(tracker.progress);
      });
    initial = false;
    cleanup = () => {
      if (anchorFrame !== false) cancelAnimationFrame(anchorFrame);
      tracker.kill();
      master?.kill();
      pins.forEach((pin) => pin.kill());
      stopSmooth?.();
      delete main.dataset.choreography;
      about.querySelectorAll<HTMLElement>("[data-word]").forEach((word) => {
        delete word.dataset.word;
      });
      resetWorkSignal();
    };
  };

  configure();
  reduced.addEventListener("change", configure);
  return () => {
    reduced.removeEventListener("change", configure);
    cleanup?.();
    Object.assign(scrollSignal, { progress: 0, section: 0, velocity: 0 });
  };
}
