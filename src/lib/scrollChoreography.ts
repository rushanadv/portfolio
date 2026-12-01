import { portraitTransition } from "./portraitTransition";
import { gsap, ScrollTrigger } from "./gsap";
import { startSmoothScroll, scrollSignal, readLenisVelocity } from "./lenis";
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

  const lockLabel = document.querySelector<HTMLElement>(".portrait-lock");
  const heading = about.querySelector<HTMLElement>("#about-title");
  const hero = nodes[0];
  const contact = nodes[5];
  const configure = () => {
    cleanup?.();
    const cinematic = portraitTransition.enabled && !reduced.matches;
    const enhanced =
      !reduced.matches && !matchMedia("(pointer: coarse)").matches;
    const skew = gsap.utils.clamp(-6, 6);
    let previousY = window.scrollY;
    let previousVelocity = 0;
    const tick = (_: number, dt: number) => {
      if (!cinematic) return;
      const root = document.documentElement;
      const y = window.scrollY;
      const instant = gsap.utils.clamp(
        -1,
        1,
        (readLenisVelocity() ?? 0) / 34 ||
          (y - previousY) / Math.max(1, dt) / 2.1,
      );
      previousY = y;
      previousVelocity += (instant - previousVelocity) * 0.11;
      portraitTransition.velocity = previousVelocity;
      if (Math.abs(previousVelocity) > 0.002 || instant) {
        root.style.setProperty(
          "--title-skew",
          `${skew(previousVelocity * 6)}deg`,
        );
        root.style.setProperty(
          "--title-track",
          `${Math.abs(previousVelocity) * 0.08}em`,
        );
      } else if (root.style.getPropertyValue("--title-skew")) {
        root.style.removeProperty("--title-skew");
        root.style.removeProperty("--title-track");
      }
    };
    gsap.ticker.add(tick);
    const heroMotion = cinematic
      ? gsap.to(portraitTransition, {
          progress: 1,
          ease: "none",
          onUpdate: () => {
            const p = portraitTransition.progress;
            if (lockLabel) {
              const text = "TARGET LOCKED";
              const count = Math.floor(smooth(p / 0.115) * text.length);
              lockLabel.textContent =
                text.slice(0, count) +
                "▰░░#░".repeat(3).slice(0, text.length - count);
              lockLabel.style.opacity = String(
                smooth(p / 0.06) * (1 - smooth((p - 0.16) / 0.07)),
              );
            }
            if (heading) {
              heading.dataset.arrival = p > 0.84 && p < 1 ? "decrypting" : "";
              heading.style.setProperty(
                "--arrival",
                String(smooth((p - 0.84) / 0.16)),
              );
            }
            if (heading && p > 0.76 && p < 1) {
              const rect = heading.getBoundingClientRect();
              portraitTransition.targetX =
                ((rect.left + rect.width / 2) / innerWidth) * 2 - 1;
              portraitTransition.targetY = gsap.utils.clamp(
                -0.67,
                0.84,
                1 - ((rect.top + rect.height / 2) / innerHeight) * 2,
              );
            }
          },
          scrollTrigger: {
            trigger: hero,
            start: "top top",
            end: "+=135%",
            pin: true,
            scrub: true,
            refreshPriority: 2,
          },
        })
      : null;
    const contactReveal = cinematic
      ? gsap.from(contact.querySelector("[data-terminal-window]"), {
          opacity: 0.2,
          clipPath: "inset(45% 0)",
          duration: 0.72,
          ease: "expo.out",
          clearProps: "opacity,clipPath",
          scrollTrigger: { trigger: contact, start: "top 65%", once: true },
        })
      : null;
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
      workSignal.tunnel =
        playing && cinematic
          ? local(portraitTransition.progress, 0.55, 0.94)
          : playing && enhanced
            ? local(position, tunnelStart, starts[1])
            : 0;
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
        if ((previousChannel >= 0 || cinematic) && next >= 0 && playing) {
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
      gsap.ticker.remove(tick);
      heroMotion?.scrollTrigger?.kill();
      heroMotion?.kill();
      contactReveal?.scrollTrigger?.kill();
      contactReveal?.revert();
      portraitTransition.progress = 0;
      portraitTransition.velocity = 0;
      if (lockLabel) lockLabel.style.opacity = "0";
      heading?.style.removeProperty("--arrival");
      heading?.removeAttribute("data-arrival");
      document.documentElement.style.removeProperty("--title-skew");
      document.documentElement.style.removeProperty("--title-track");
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
  window.addEventListener("signal-motion-tier", configure);
  return () => {
    reduced.removeEventListener("change", configure);
    window.removeEventListener("signal-motion-tier", configure);
    cleanup?.();
    Object.assign(scrollSignal, { progress: 0, section: 0, velocity: 0 });
  };
}
