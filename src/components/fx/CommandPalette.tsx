"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { site } from "@/content/site";
import { scrollToSection } from "@/lib/lenis";
import { playSound } from "@/lib/audio";
import { themes } from "@/lib/themes";
import { useSiteStore, type Section } from "@/store/useSiteStore";

interface Command {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

// Reuse the real controls so persistence and side effects stay in one place.
const press = (selector: string) =>
  document.querySelector<HTMLElement>(selector)?.click();

const go = (section: Section) => () => scrollToSection(section);

/** ⌘K / Ctrl+K: jump anywhere, switch theme, toggle sound, open the vault. */
export function CommandPalette() {
  const router = useRouter();
  const live = useSiteStore((state) => state.introState === "live");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      { id: "top", group: "go", label: "Top", hint: "hero", run: go("hero") },
      { id: "about", group: "go", label: "About", run: go("about") },
      { id: "work", group: "go", label: "Work", run: go("work") },
      {
        id: "terrain",
        group: "go",
        label: "Signal terrain",
        hint: "github",
        run: go("signal-log" as Section),
      },
      {
        id: "open-source",
        group: "go",
        label: "Open source",
        run: go("open-source"),
      },
      { id: "robotics", group: "go", label: "Robotics", run: go("robotics") },
      { id: "stack", group: "go", label: "Stack", run: go("stack") },
      {
        id: "experience",
        group: "go",
        label: "Experience",
        run: go("experience"),
      },
      { id: "contact", group: "go", label: "Contact", run: go("contact") },
      {
        id: "vault",
        group: "do",
        label: "Open the vault",
        hint: "certificates",
        run: () => press(".vault-nav"),
      },
      {
        id: "email",
        group: "do",
        label: "Copy email",
        hint: site.email,
        run: () => void navigator.clipboard?.writeText(site.email),
      },
      {
        id: "sound",
        group: "do",
        label: "Toggle sound",
        run: () => press('.hud button[aria-label="Sound"]'),
      },
      {
        id: "flash",
        group: "do",
        label: "Toggle no-flash mode",
        run: () => press('.hud button[aria-label="No-flash mode"]'),
      },
    ];
    for (const key of Object.keys(themes) as (keyof typeof themes)[])
      list.push({
        id: `theme-${key}`,
        group: "theme",
        label: `Theme: ${themes[key].label}`,
        run: () => press(`.hud button[aria-label="${themes[key].label}"]`),
      });
    for (const project of site.projects)
      list.push({
        id: `case-${project.slug}`,
        group: "case",
        label: `Case file: ${project.title}`,
        run: () => router.push(`/work/${project.slug}`),
      });
    for (const project of site.projects.filter((p) => p.links.live))
      list.push({
        id: `visit-${project.slug}`,
        group: "visit",
        label: `Visit ${project.title}`,
        hint: "new tab",
        run: () => window.open(project.links.live, "_blank", "noopener"),
      });
    return list;
  }, [router]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    // Simple subsequence match: "otv" finds "Open the vault".
    return commands.filter((c) => {
      const text = `${c.label} ${c.hint ?? ""} ${c.group}`.toLowerCase();
      let i = 0;
      for (const char of text) if (char === q[i]) i += 1;
      return i === q.length;
    });
  }, [commands, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  const run = useCallback(
    (command: Command | undefined) => {
      if (!command) return;
      playSound("ui-click");
      close();
      // Let the dialog close before scrolling or clicking.
      requestAnimationFrame(() => command.run());
    },
    [close],
  );

  useEffect(() => {
    if (!live) return;
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [live]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      node.showModal();
      playSound("key-tick");
      requestAnimationFrame(() => input.current?.focus());
    }
    if (!open && node.open) node.close();
  }, [open]);

  useEffect(() => setActive(0), [query]);

  return (
    <dialog
      ref={dialog}
      className="command-palette"
      aria-label="Command palette"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="command-box">
        <label className="command-input">
          <span aria-hidden="true">›</span>
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((i) => Math.min(results.length - 1, i + 1));
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              }
              if (event.key === "Enter") {
                event.preventDefault();
                run(results[active]);
              }
            }}
            placeholder="jump, switch theme, open the vault…"
            aria-label="Search commands"
            aria-controls="command-results"
            aria-activedescendant={
              results[active] ? `cmd-${results[active].id}` : undefined
            }
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>esc</kbd>
        </label>
        <ul id="command-results" role="listbox" className="command-list">
          {results.map((command, i) => (
            <li
              key={command.id}
              id={`cmd-${command.id}`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => setActive(i)}
              onClick={() => run(command)}
            >
              <span className="command-group">{command.group}</span>
              <span className="command-label">{command.label}</span>
              {command.hint && (
                <span className="command-hint">{command.hint}</span>
              )}
            </li>
          ))}
          {!results.length && (
            <li className="command-empty">no signal for “{query}”</li>
          )}
        </ul>
        <p className="command-foot">
          <span>↑↓ move</span>
          <span>↵ run</span>
          <span>⌘K toggle</span>
        </p>
      </div>
    </dialog>
  );
}
