"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { certificates } from "@/content/certificates";
import { openSource } from "@/content/openSource";
import { Zoom } from "./Zoom";

const hub = {
  src: "/img/open-source/xerj-corpus-hub.webp",
  alt: "Contributor page of rushanadv on the XERJ Corpus Hub: 1 selected commit, 21 files, 1,495 lines",
  width: 1800,
  height: 964,
};

export function Proof() {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  // Fetch every picture before the drawer is on screen, so none opens empty.
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!matchMedia("(min-width: 768px)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "200% 0px" },
    );
    observer.observe(drawer.current!);
    return () => observer.disconnect();
  }, []);
  const shown = certificates[active];
  const [commit] = openSource;
  return (
    <section
      id="proof"
      className="proof"
      data-scene="proof"
      data-ground="paper"
      data-flow=""
      data-reading=""
      aria-labelledby="proof-title"
    >
      <h2 id="proof-title">Nine certificates, one drawer</h2>
      <div className="drawer" ref={drawer}>
        <ul>
          {certificates.map((certificate, i) => (
            <li key={certificate.slug}>
              <button
                type="button"
                data-active={i === active || undefined}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => {
                  setActive(i);
                  dialog.current?.showModal();
                }}
              >
                <span className="drawer-title">{certificate.title}</span>
                <span className="drawer-host">
                  {certificate.host}
                  {certificate.team &&
                    (certificate.team === "Solo"
                      ? ", solo"
                      : `, team ${certificate.team}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="drawer-view" aria-hidden="true">
          <div>
            {certificates.map((certificate, i) => (
              <Image
                key={certificate.slug}
                src={certificate.image}
                alt=""
                fill
                sizes="40vw"
                loading={near ? "eager" : "lazy"}
                data-active={i === active || undefined}
                style={{ rotate: `${((i * 37) % 9) - 4}deg` }}
              />
            ))}
          </div>
        </div>
      </div>
      <dialog
        ref={dialog}
        className="certificate"
        aria-label={shown.title}
        data-lenis-prevent=""
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <Image
          src={shown.image}
          alt={`Certificate: ${shown.title}, ${shown.host}`}
          width={1400}
          height={1000}
          sizes="90vw"
        />
        <div>
          <p>{shown.note ?? shown.title}</p>
          <form method="dialog">
            <button className="button">Close</button>
          </form>
        </div>
      </dialog>

      <div className="commit">
        <div>
          <h3>One commit went further</h3>
          <p>
            <a className="link" href={commit.url}>
              {commit.title}
            </a>{" "}
            ({commit.files} files, {commit.lines?.toLocaleString("en")} lines)
            was selected for the{" "}
            <a className="link" href={commit.hubUrl}>
              XERJ Corpus Hub
            </a>
            , a reference library that AI coding agents search before they write
            code.
          </p>
        </div>
        <Zoom
          label="Enlarge: my page on the XERJ Corpus Hub"
          src={hub.src}
          alt={hub.alt}
          caption="My page on the XERJ Corpus Hub"
        >
          <Image
            {...hub}
            alt={hub.alt}
            sizes="(min-width: 768px) 50vw, 100vw"
          />
        </Zoom>
      </div>
    </section>
  );
}
