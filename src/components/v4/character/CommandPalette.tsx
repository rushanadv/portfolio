"use client";

import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { site } from "@/content/site";
import { dots } from "@/lib/dots/api";
import { holdSmoothScroll, scrollToElement } from "@/lib/lenis";
import { setSoundEnabled } from "@/lib/v4/sound";
import { sectionLabels, useV4, v4Sections } from "@/lib/v4/store";

type Command = {
  id: string;
  label: string;
  group: string;
  run: () => void;
};

export function CommandPalette({ available }: { available: boolean }) {
  const router = useRouter();
  const home = usePathname() === "/";
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const releaseScroll = useRef<(() => void) | null>(null);
  const vortexTimer = useRef(0);
  const noticeTimer = useRef(0);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [formed, setFormed] = useState(false);
  const [notice, setNotice] = useState("");
  const id = useId();

  useEffect(() => {
    if (!available) return;

    const node = dialog.current;
    if (!node) return;

    const restore = () => {
      releaseScroll.current?.();
      releaseScroll.current = null;
      opener.current?.focus({ preventScroll: true });
      opener.current = null;
    };
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "k" ||
        (!event.metaKey && !event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        document.querySelector('[aria-modal="true"]:not(.v4-command)')
      )
        return;
      event.preventDefault();
      if (node.open) node.close();
      else open();
    };

    node.addEventListener("close", restore);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
      node.removeEventListener("close", restore);
      if (node.open) node.close();
      restore();
      window.clearTimeout(noticeTimer.current);
      if (vortexTimer.current) {
        window.clearTimeout(vortexTimer.current);
        dots.release();
      }
    };
  }, [available, home]);

  function open() {
    const node = dialog.current;
    if (!node || node.open) return;
    opener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setFormed(document.documentElement.hasAttribute("data-v4-gl"));
    setQuery("");
    setActive(0);
    node.showModal();
    releaseScroll.current = holdSmoothScroll();
    search.current?.focus();
  }

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = v4Sections.map((section, i) => ({
      id: section,
      label: `${String(i + 1).padStart(2, "0")} — ${sectionLabels[section]}`,
      group: "Go to chapter",
      run: () => {
        const target = home ? document.getElementById(section) : null;
        if (!target) {
          router.push(`/#${section}`);
          return;
        }
        scrollToElement(target);
        target.focus({ preventScroll: true });
      },
    }));

    list.push(
      {
        id: "sound",
        label: "Toggle sound",
        group: "Control",
        run: () => {
          const store = useV4.getState();
          const on = !store.sound;
          setSoundEnabled(on);
          store.setSound(on);
        },
      },
      {
        id: "copy",
        label: "Copy email",
        group: "Control",
        run: () => {
          void (async () => {
            try {
              await navigator.clipboard.writeText(site.email);
              setNotice("Email copied.");
            } catch {
              setNotice(site.email);
            }
            window.clearTimeout(noticeTimer.current);
            noticeTimer.current = window.setTimeout(() => setNotice(""), 4800);
          })();
        },
      },
    );

    if (home && formed) {
      list.push(
        {
          id: "blast",
          label: "Blast",
          group: "Particles",
          run: () => dots.burst(),
        },
        {
          id: "vortex",
          label: "Vortex",
          group: "Particles",
          run: () => {
            dots.attract(innerWidth / 2, innerHeight / 2);
            window.clearTimeout(vortexTimer.current);
            vortexTimer.current = window.setTimeout(() => {
              dots.release();
              vortexTimer.current = 0;
            }, 1600);
          },
        },
        ...["portrait", "certificates", "robotics", "opensource", "hello"].map(
          (formation) => ({
            id: `form-${formation}`,
            label: formation,
            group: "Particles",
            run: () => {
              void dots.morphTo(formation, { holdMs: 3000 }).catch(() => {});
            },
          }),
        ),
      );
    }

    for (const project of site.projects) {
      list.push({
        id: `project-${project.slug}`,
        label: project.title,
        group: "Case file",
        run: () => router.push(`/work/${project.slug}`),
      });
    }

    return list;
  }, [formed, home, router]);

  const results = commands.filter((command) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((term) =>
        `${command.label} ${command.group}`.toLowerCase().includes(term),
      ),
  );
  const selected = results[Math.min(active, results.length - 1)];

  function execute(command: Command) {
    // Finish restoring focus and releasing Lenis before navigation takes over.
    const node = dialog.current;
    if (!node?.open) return;
    node.addEventListener("close", command.run, { once: true });
    node.close();
  }

  if (!available) return null;

  return (
    <>
      <button
        type="button"
        className="v4-command-trigger"
        aria-label="⌘K Open commands"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        onClick={open}
      >
        ⌘K
      </button>
      <dialog
        ref={dialog}
        className="v4-command"
        data-lenis-prevent
        aria-labelledby={`${id}-title`}
        onClick={(event) => {
          if (event.currentTarget === event.target) event.currentTarget.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Tab") {
            event.preventDefault();
            if (document.activeElement === search.current)
              closeButton.current?.focus();
            else search.current?.focus();
          }
        }}
      >
        <div className="v4-command-panel">
          <div className="v4-command-header">
            <h2 id={`${id}-title`} className="v4-label">
              Commands
            </h2>
            <button
              ref={closeButton}
              type="button"
              aria-label="Esc: close commands"
              onClick={() => dialog.current?.close()}
            >
              Esc
            </button>
          </div>
          <input
            ref={search}
            type="text"
            role="combobox"
            aria-label="Find a command"
            aria-controls={`${id}-results`}
            aria-expanded={true}
            aria-activedescendant={selected && `${id}-${selected.id}`}
            aria-autocomplete="list"
            spellCheck={false}
            autoComplete="off"
            placeholder="Jump or run a command"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !results.length) return;
              if (event.key === "Enter" && selected) {
                event.preventDefault();
                execute(selected);
              }
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const next =
                  (active +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    results.length) %
                  results.length;
                setActive(next);
                document
                  .getElementById(`${id}-${results[next].id}`)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <div
            role="listbox"
            id={`${id}-results`}
            aria-label="Matching commands"
            className="v4-command-results"
          >
            {results.map((command, index) => (
              <div
                key={command.id}
                id={`${id}-${command.id}`}
                role="option"
                aria-selected={command === selected}
                onPointerMove={(event) => {
                  if (event.pointerType === "mouse") setActive(index);
                }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => execute(command)}
              >
                <span>{command.label}</span>
                <span className="v4-label">{command.group}</span>
              </div>
            ))}
          </div>
          {results.length === 0 && (
            <p className="v4-command-empty" role="status">
              No matching commands.
            </p>
          )}
        </div>
      </dialog>
      {notice &&
        createPortal(
          <div className="v4-command-notice" role="status">
            {notice}
          </div>,
          document.body,
        )}
    </>
  );
}
