"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { playSound } from "@/lib/audio";
import { certificates } from "@/content/certificates";
import { openSource } from "@/content/openSource";
import { robotics } from "@/content/robotics";
import { site, socialLinks } from "@/content/site";
import { contactLimits, validateContactField } from "@/lib/contactFields";
import { launchGlyphFireworks } from "@/lib/terminalEffects";
import { isTheme, themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { printTerminal, useTerminalStore } from "@/store/useTerminalStore";
import { SectionLink } from "../../ui/SectionLink";
import styles from "./terminal.module.css";

const commands = {
  help: "List commands",
  about: "Read my bio",
  projects: "Browse selected work",
  stack: "See what I build with",
  opensource: "Read the contribution log",
  robotics: "Read the robotics log",
  certificates: "List certificates",
  contact: "Send a message",
  socials: "Open social links",
  resume: "Download the PDF",
  "theme <name>": "Use ice, amber, acid, or blood",
  "sudo hire-me": "Request hiring privileges",
  clear: "Clear the terminal",
  history: "List previous commands",
};
const completions = [
  ...Object.keys(commands).filter((command) => !command.startsWith("theme")),
  ...Object.keys(themes).map((theme) => `theme ${theme}`),
];
const host =
  site.name
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "") || "signal";
const prompt = `guest@${host}:~$`;
const set = useTerminalStore.setState;
const prompts = {
  name: "Your name",
  email: "Your email",
  message: "Your message",
  password: "Simulated password. Press Enter to continue.",
  sending: "Sending…",
  command: "Terminal command",
};

function runCommand(value: string) {
  const command = value.toLowerCase().replace(/\s+/g, " ");
  switch (command) {
    case "help":
      printTerminal(
        Object.entries(commands)
          .map(([name, description]) => `${name.padEnd(14)} ${description}`)
          .join("\n") +
          "\n↑/↓ recalls commands · Tab completes · ~ opens console",
      );
      return;
    case "about":
      printTerminal(site.bio, {
        links: [{ label: "About →", section: "about" }],
      });
      return;
    case "projects":
      printTerminal(
        `${site.projects.length} selected projects · ${site.projects.map(({ title }) => title).join(" / ")}`,
        { links: [{ label: "Selected work →", section: "work" }] },
      );
      return;
    case "stack":
      printTerminal(site.stack.map(({ name }) => name).join(" / "), {
        links: [{ label: "Stack →", section: "stack" }],
      });
      return;
    case "opensource":
      printTerminal(
        openSource.map(({ title, repo }) => `${title} · ${repo}`).join(" / "),
        {
          links: [{ label: "Open source →", section: "open-source" }],
        },
      );
      return;
    case "robotics":
      printTerminal(robotics.map(({ title }) => title).join(" / "), {
        links: [{ label: "Robotics →", section: "robotics" }],
      });
      return;
    case "certificates":
      printTerminal(certificates.map(({ title }) => title).join("\n"));
      return;
    case "contact":
      set({ mode: "name", submissionId: crypto.randomUUID() });
      printTerminal(
        "Enter your name, email, and message to send. Escape cancels.",
      );
      return;
    case "socials":
      printTerminal(
        socialLinks.length
          ? "Find me here."
          : "Social links haven’t been added yet.",
        {
          links: socialLinks,
        },
      );
      return;
    case "resume": {
      const href = site.socials.resume;
      if (!href) {
        printTerminal("The résumé PDF hasn’t been added yet.");
        return;
      }
      const link = document.createElement("a");
      link.href = href;
      link.download = "";
      link.click();
      printTerminal("Résumé PDF", {
        links: [{ label: "Download →", href, download: true }],
      });
      return;
    }
    case "sudo hire-me":
      set({ mode: "password" });
      printTerminal("Simulated password prompt. Press Enter to continue.");
      return;
    case "clear":
      set({ lines: [] });
      return;
    case "history":
      printTerminal(
        useTerminalStore
          .getState()
          .history.map((item, i) => `${i + 1}  ${item}`)
          .join("\n"),
      );
      return;
    default: {
      if (command === "theme" || command.startsWith("theme ")) {
        const theme = command.slice(6);
        if (isTheme(theme)) {
          useSiteStore.getState().setTheme(theme);
          printTerminal(`Phosphor set to ${theme.toUpperCase()}.`, {
            tone: "success",
          });
        } else
          printTerminal("Usage: theme <ice|amber|acid|blood>", {
            tone: "error",
          });
        return;
      }
      playSound("terminal-error");
      printTerminal(`Command lost in the static: ${value}. Try help.`, {
        tone: "error",
      });
    }
  }
}

function resetCommandPrompt() {
  set({
    mode: "command",
    draft: "",
    submissionId: null,
    contact: { name: "", email: "" },
  });
}

async function sendMessage(message: string) {
  const { contact, submissionId } = useTerminalStore.getState();
  set({ mode: "sending" });
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(submissionId ? { "Idempotency-Key": submissionId } : {}),
      },
      body: JSON.stringify({ ...contact, message }),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      printTerminal(
        typeof result.error === "string"
          ? result.error
          : "Delivery could not be confirmed.",
        {
          tone: "error",
          links: [{ label: "Email instead →", href: `mailto:${site.email}` }],
        },
      );
      set({ mode: "message" });
      return;
    }
    printTerminal("Message sent. Thanks for reaching out.", {
      tone: "success",
    });
    resetCommandPrompt();
  } catch {
    printTerminal(
      "Delivery could not be confirmed. Try again or use the email link.",
      {
        tone: "error",
        links: [{ label: "Email instead →", href: `mailto:${site.email}` }],
      },
    );
    set({ mode: "message" });
  }
}

export function TerminalWindow({
  overlay = false,
  onFollow,
}: {
  overlay?: boolean;
  onFollow?: () => void;
}) {
  const { lines, history, mode, draft } = useTerminalStore();
  const output = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const historyIndex = useRef<number | null>(null);
  const beforeHistory = useRef("");
  const keepFocus = useRef(false);

  useEffect(() => {
    const log = output.current;
    if (log) log.scrollTop = log.scrollHeight;
    if (keepFocus.current && mode !== "sending") {
      keepFocus.current = false;
      form.current
        ?.querySelector<HTMLElement>("input, textarea")
        ?.focus({ preventScroll: true });
    }
  }, [lines, mode]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { draft, mode } = useTerminalStore.getState();
    const value = draft.trim();
    if (mode === "sending" || (mode === "command" && !value)) return;
    playSound("terminal-enter");
    if (mode === "command") {
      keepFocus.current = true;
      historyIndex.current = null;
      set(({ history }) => ({
        history: [...history.slice(-49), value],
        draft: "",
      }));
      printTerminal(`${prompt} ${value}`, { tone: "command" });
      runCommand(value);
      return;
    }
    keepFocus.current = true;
    if (mode === "password") {
      set({ mode: "command", draft: "" });
      printTerminal("permission granted. let's talk.", {
        tone: "success",
        links: [{ label: "Open email →", href: `mailto:${site.email}` }],
      });
      launchGlyphFireworks();
      window.location.href = `mailto:${site.email}`;
      return;
    }
    const error = validateContactField(mode, value);
    if (error) {
      printTerminal(error, { tone: "error" });
      return;
    }
    if (mode === "message") {
      void sendMessage(value);
      return;
    }
    set(({ contact }) => ({
      contact: { ...contact, [mode]: value },
      draft: "",
      mode: mode === "name" ? "email" : "message",
    }));
  }

  return (
    <div className={styles.window} data-terminal-window="">
      <div className={styles.titlebar}>
        <span>
          <i aria-hidden="true" /> SIGNAL / TERMINAL
        </span>
        <span aria-hidden="true">{overlay ? "DROP-DOWN" : "TTY 01"}</span>
      </div>
      <div
        className={styles.log}
        ref={output}
        role="log"
        aria-label="Terminal output"
        data-lenis-prevent
      >
        {lines.length === 0 && (
          <p className={styles.hint}>
            Type <strong>help</strong> for available commands.
          </p>
        )}
        {lines.map(({ id, text, links, tone }) => (
          <div className={styles.line} key={id} data-tone={tone}>
            <p>{text}</p>
            {!!links?.length && (
              <div className={styles.links}>
                {links.map((link) =>
                  "section" in link ? (
                    <SectionLink
                      key={link.label}
                      section={link.section}
                      onFollow={onFollow}
                    >
                      {link.label}
                    </SectionLink>
                  ) : (
                    <a
                      key={link.label}
                      href={link.href}
                      download={link.download || undefined}
                    >
                      {link.label}
                    </a>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <form
        ref={form}
        className={styles.form}
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (
            mode !== "sending" &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.altKey &&
            (event.key.length === 1 ||
              event.key === "Backspace" ||
              event.key === "Delete")
          )
            playSound("terminal-key");
          if (mode === "message" && event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
            return;
          }
          if (mode !== "command") {
            if (event.key === "Escape" && mode !== "sending" && !overlay) {
              keepFocus.current = true;
              resetCommandPrompt();
              printTerminal("Cancelled.");
            }
            return;
          }
          if (!(event.target instanceof HTMLInputElement)) return;
          if (
            (event.key === "ArrowUp" || event.key === "ArrowDown") &&
            history.length
          ) {
            if (event.key === "ArrowDown" && historyIndex.current === null)
              return;
            event.preventDefault();
            if (historyIndex.current === null) beforeHistory.current = draft;
            const next = Math.max(
              0,
              Math.min(
                history.length,
                (historyIndex.current ?? history.length) +
                  (event.key === "ArrowUp" ? -1 : 1),
              ),
            );
            historyIndex.current = next === history.length ? null : next;
            set({ draft: history[next] ?? beforeHistory.current });
            return;
          }
          if (event.key === "Tab" && !event.shiftKey && draft.trim()) {
            const prefix = draft.toLowerCase().trimStart();
            const matches = completions.filter((candidate) =>
              candidate.startsWith(prefix),
            );
            if (matches.length === 1 && matches[0] !== draft) {
              event.preventDefault();
              set({ draft: matches[0] });
            }
            if (matches.length > 1) {
              const common = matches.reduce((first, match) => {
                let count = 0;
                while (count < first.length && first[count] === match[count])
                  count++;
                return first.slice(0, count);
              });
              if (common.length > prefix.length) {
                event.preventDefault();
                set({ draft: common });
              }
              printTerminal(matches.join("  "));
            }
          }
        }}
      >
        <label
          htmlFor={`terminal-${overlay ? "overlay" : "dock"}`}
          className={styles.prompt}
        >
          <span aria-hidden={mode === "command" || undefined}>
            {mode === "command" ? prompt : prompts[mode]}
          </span>
          {mode === "command" && (
            <span className="sr-only">{prompts.command}</span>
          )}
        </label>
        <div className={styles.entry}>
          {mode === "message" ? (
            <textarea
              id={`terminal-${overlay ? "overlay" : "dock"}`}
              value={draft}
              onChange={(event) => set({ draft: event.target.value })}
              maxLength={contactLimits.message}
              rows={2}
            />
          ) : (
            <input
              key={mode === "password" ? "simulated" : "input"}
              id={`terminal-${overlay ? "overlay" : "dock"}`}
              type={mode === "password" ? "password" : "text"}
              inputMode={mode === "email" ? "email" : undefined}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize={mode === "name" ? "words" : "off"}
              disabled={mode === "sending"}
              readOnly={mode === "password"}
              value={mode === "password" || mode === "sending" ? "" : draft}
              placeholder={mode === "password" ? "••••••••" : undefined}
              maxLength={
                mode === "name" || mode === "email" ? contactLimits[mode] : 512
              }
              onChange={(event) => {
                historyIndex.current = null;
                set({ draft: event.target.value });
              }}
            />
          )}
          {mode === "command" && !draft && (
            <span className={styles.caret} aria-hidden="true" />
          )}
        </div>
        <button
          type="submit"
          disabled={mode === "sending"}
          aria-label="Submit terminal input"
        >
          [ ↵ ]
        </button>
        {mode !== "command" && mode !== "sending" && (
          <button
            type="button"
            aria-label="Cancel terminal input"
            onClick={() => {
              keepFocus.current = true;
              resetCommandPrompt();
              printTerminal("Cancelled.");
            }}
          >
            [ × ]
          </button>
        )}
      </form>
    </div>
  );
}
