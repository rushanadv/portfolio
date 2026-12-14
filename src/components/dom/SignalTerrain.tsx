"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  calendarIndex,
  contributionGlyphs,
  glyphLevel,
  type ContributionCalendar,
} from "@/lib/contributionData";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { terrainSignal } from "@/lib/terrainSignal";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./signalTerrain.module.css";

const numberFormat = new Intl.NumberFormat("en-US");
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortMonth = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function Count({ value, play }: { value: number; play: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = text.current;
    if (
      !play ||
      !node ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const counter = { value: 0 };
    const animation = gsap.to(counter, {
      value,
      duration: 0.9,
      ease: "power3.out",
      onUpdate() {
        node.textContent = numberFormat.format(Math.round(counter.value));
      },
    });
    return () => {
      animation.kill();
      node.textContent = numberFormat.format(value);
    };
  }, [play, value]);
  return (
    <>
      <span className="sr-only">{numberFormat.format(value)}</span>
      <span ref={text} aria-hidden="true">
        {numberFormat.format(value)}
      </span>
    </>
  );
}

export function SignalTerrain({
  calendar,
  username,
}: {
  calendar: ContributionCalendar;
  username: string;
}) {
  const {
    days,
    total,
    longestStreak,
    currentStreak,
    busiestDay,
    busiestWeekday,
  } = calendar;
  const first = days[0].date;
  const last = days.at(-1)!.date;
  const section = useRef<HTMLElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const available = useSiteStore((state) => state.terrainAvailable);
  const live = useSiteStore((state) => state.introState === "live");
  const noFlash = useSiteStore((state) => state.noFlash);
  const rich = available && live && !noFlash;
  const play = seen && !noFlash;
  const peakIndex = busiestDay ? calendarIndex(busiestDay.date, first) : -1;
  let previousMonth = "";
  const months = days
    .flatMap(({ date }) => {
      const month = date.slice(0, 7);
      if (month === previousMonth) return [];
      previousMonth = month;
      return [
        {
          month,
          name: shortMonth.format(new Date(date)),
          column: Math.floor(calendarIndex(date, first) / 7),
        },
      ];
    })
    .filter(
      (month, index, list) =>
        index !== 0 || !list[1] || list[1].column - month.column >= 4,
    );

  useEffect(() => {
    if (!live || !deck.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.18 },
    );
    observer.observe(deck.current);
    return () => observer.disconnect();
  }, [live]);

  useLayoutEffect(() => {
    const wrapper = section.current;
    const panel = deck.current;
    const node = plot.current;
    if (!rich || !wrapper || !panel || !node) return;
    const store = useSiteStore.getState();
    registerScrollTrigger();
    terrainSignal.plot = node;
    terrainSignal.tooltip = tooltip.current;
    terrainSignal.progress = 0;
    terrainSignal.measure = true;

    const requestMeasure = () => {
      terrainSignal.measure = true;
    };
    const resize = new ResizeObserver(requestMeasure);
    resize.observe(node);
    window.addEventListener("scroll", requestMeasure, { passive: true });
    const observer = new IntersectionObserver(
      ([entry]) => {
        store.setTerrainActive(entry.isIntersecting);
        requestMeasure();
      },
      { threshold: 0.04 },
    );
    observer.observe(node);

    const animation = gsap.to(terrainSignal, {
      progress: 1,
      ease: "none",
      scrollTrigger: {
        trigger: wrapper,
        pin: panel,
        start: "top top",
        end: () => `+=${Math.round(window.innerHeight * 1.2)}`,
        scrub: 1.2,
        anticipatePin: 1,
        onRefresh: requestMeasure,
      },
    });

    return () => {
      animation.scrollTrigger?.kill();
      animation.kill();
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", requestMeasure);
      store.setTerrainActive(false);
      terrainSignal.plot = null;
      if (terrainSignal.tooltip) terrainSignal.tooltip.hidden = true;
      terrainSignal.tooltip = null;
      terrainSignal.hovered =
        terrainSignal.pointerX =
        terrainSignal.pointerY =
          -1;
    };
  }, [rich]);

  return (
    <section
      ref={section}
      id="signal-log"
      className={styles.section}
      aria-labelledby="signal-log-title"
      tabIndex={-1}
    >
      <div
        ref={deck}
        className={styles.deck}
        data-renderer={rich ? "webgl" : "grid"}
        data-seen={play}
      >
        <header className={styles.header}>
          <p className={styles.label}>04 / signal log</p>
          <h2 id="signal-log-title" data-decrypt="">
            Signal terrain
          </h2>
          <p className={styles.period}>
            GitHub activity <span aria-hidden="true">/</span>{" "}
            {dateFormat.format(new Date(first))} –{" "}
            {dateFormat.format(new Date(last))}
          </p>
        </header>
        <div className={styles.body}>
          <dl className={styles.stats}>
            <div className={styles.total}>
              <dt>Total contributions</dt>
              <dd>
                <Count value={total} play={play} />
              </dd>
            </div>
            <div>
              <dt>Longest streak</dt>
              <dd>
                <Count value={longestStreak} play={play} />
                <span className={styles.unit}> days</span>
              </dd>
            </div>
            <div>
              <dt>Current streak</dt>
              <dd>
                <Count value={currentStreak} play={play} />
                <span className={styles.unit}> days</span>
              </dd>
            </div>
            <div>
              <dt>Busiest day</dt>
              <dd>
                {busiestDay ? (
                  <>
                    {rich ? (
                      <button
                        type="button"
                        aria-label={`Highlight busiest day with ${busiestDay.count} contributions`}
                        onClick={() => {
                          terrainSignal.pulse++;
                        }}
                      >
                        <Count value={busiestDay.count} play={play} />
                      </button>
                    ) : (
                      <Count value={busiestDay.count} play={play} />
                    )}
                    <span className={styles.statDetail}>
                      {dateFormat.format(new Date(busiestDay.date))}
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>Peak weekday</dt>
              <dd className={styles.weekday}>
                {busiestWeekday === null ? "—" : weekdays[busiestWeekday]}
              </dd>
            </div>
          </dl>
          <figure className={styles.figure}>
            <div
              ref={plot}
              className={styles.plot}
              data-terrain-plot=""
              onPointerMove={(event) => {
                if (!rich || event.pointerType !== "mouse") return;
                terrainSignal.pointerX = event.clientX;
                terrainSignal.pointerY = event.clientY;
              }}
              onPointerLeave={() => {
                terrainSignal.pointerX = terrainSignal.pointerY = -1;
              }}
              onClick={() => {
                if (
                  rich &&
                  peakIndex >= 0 &&
                  terrainSignal.hovered === peakIndex
                )
                  terrainSignal.pulse++;
              }}
            >
              <div
                className={styles.grid}
                role="list"
                aria-label="Daily GitHub contributions"
              >
                {days.map((day) => {
                  const index = calendarIndex(day.date, first);
                  const row = index % 7;
                  const column = Math.floor(index / 7);
                  const level = glyphLevel(day, busiestDay);
                  const label = `${dateFormat.format(new Date(day.date))} · ${day.count} contribution${day.count === 1 ? "" : "s"}`;
                  return (
                    <span
                      key={day.date}
                      data-level={level}
                      role="listitem"
                      title={label}
                      aria-label={label}
                      style={
                        {
                          gridColumn: column + 1,
                          gridRow: row + 1,
                          "--wave": `${(column + row) * 12}ms`,
                        } as React.CSSProperties
                      }
                    >
                      {contributionGlyphs[level]}
                    </span>
                  );
                })}
              </div>
              <span
                ref={tooltip}
                className={styles.tooltip}
                hidden
                aria-hidden="true"
              />
            </div>
            <div className={styles.months} aria-hidden="true">
              {months.map(({ month, name, column }) => (
                <span key={month} style={{ gridColumn: column + 1 }}>
                  {name}
                </span>
              ))}
            </div>
            <figcaption className="sr-only">
              GitHub activity calendar with one cell per day. Higher activity
              produces denser glyphs and taller columns.
            </figcaption>
            <div className={styles.figureFooter}>
              <span className={styles.scale} aria-hidden="true">
                Less <i>. : + # @</i> More
              </span>
              <a href={`https://github.com/${username}`}>
                github.com/{username} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
