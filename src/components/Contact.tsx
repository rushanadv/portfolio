"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import {
  contactFields,
  contactLimits,
  trapField,
  validateContactField,
  type ContactField,
  type ContactMessage,
} from "@/lib/contactFields";
import { startInk } from "@/lib/ink";
import { play } from "@/lib/sound";
import { loosen } from "@/lib/stage";
import { Roll } from "./Roll";
import { Signature } from "./Signature";
import { Skyline } from "./Skyline";

type Status = { kind: "idle" | "sending" | "sent" | "error"; text: string };

export function Contact() {
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });
  const [errors, setErrors] = useState<Partial<ContactMessage>>({});
  const [copied, setCopied] = useState(false);
  const attempt = useRef("");
  const sheet = useRef<HTMLCanvasElement>(null);
  const ink = useRef<ReturnType<typeof startInk>>(null);
  const written = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!document.documentElement.classList.contains("exp")) return;
    const started = startInk(sheet.current!);
    ink.current = started;
    return () => {
      ink.current = null;
      started.stop();
    };
  }, []);

  function write(event: React.FormEvent<HTMLFormElement>) {
    const { target } = event;
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLTextAreaElement)
    )
      return;
    const { name, value } = target;
    const before = written.current[name] ?? "";
    written.current[name] = value;
    // What was typed, pasted or filled in, wherever the caret is.
    const added = (event.nativeEvent as InputEvent).data;
    if (value.length > before.length)
      ink.current?.write(added ?? value.slice(before.length), target);
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const message = Object.fromEntries(
      contactFields.map((field) => [field, String(data.get(field)).trim()]),
    ) as ContactMessage;
    const problems: Partial<ContactMessage> = {};
    for (const field of contactFields) {
      const problem = validateContactField(field, message[field]);
      if (problem) problems[field] = problem;
    }
    setErrors(problems);
    const wrong = contactFields.find((field) => problems[field]);
    if (wrong) {
      (form.elements.namedItem(wrong) as HTMLElement).focus();
      return;
    }
    setStatus({ kind: "sending", text: "Sending" });
    attempt.current ||= crypto.randomUUID();
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current,
        },
        body: JSON.stringify({
          ...message,
          [trapField]: String(data.get(trapField)),
        }),
      });
      if (!response.ok) {
        const { error } = (await response.json()) as { error: string };
        setStatus({ kind: "error", text: error });
        return;
      }
      attempt.current = "";
      form.reset();
      written.current = {};
      if (ink.current) {
        // The face comes apart, and is set again from what was written.
        loosen(true);
        void play("bloom", 0.8);
        setTimeout(() => loosen(false), 900);
      }
      setStatus({ kind: "sent", text: "Sent. I will write back by email." });
    } catch {
      setStatus({
        kind: "error",
        text: "The message did not go through. Please use the email address.",
      });
    }
  }

  const field = (name: ContactField, label: string, autoComplete?: string) => (
    <p className="field-row">
      <label htmlFor={`contact-${name}`}>{label}</label>
      {name === "message" ? (
        <textarea
          id={`contact-${name}`}
          name={name}
          rows={3}
          maxLength={contactLimits[name]}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={`contact-${name}-error`}
        />
      ) : (
        <input
          id={`contact-${name}`}
          name={name}
          type={name === "email" ? "email" : "text"}
          autoComplete={autoComplete}
          maxLength={contactLimits[name]}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={`contact-${name}-error`}
        />
      )}
      <span id={`contact-${name}-error`} className="field-error">
        {errors[name]}
      </span>
    </p>
  );

  return (
    <section
      id="contact"
      className="contact"
      data-flow=""
      data-scene="contact"
      data-ground="night"
      aria-labelledby="contact-title"
    >
      <canvas ref={sheet} className="contact-ink" aria-hidden="true" />
      <div className="contact-open">
        <Skyline id="contact-title" lines={["Your turn", "to write."]} />
        <p>Every letter you type becomes part of my face.</p>
      </div>
      <form noValidate onSubmit={send} onInput={write}>
        {field("name", "Your name", "name")}
        {field("email", "Your email", "email")}
        {field("message", "Your message")}
        <input
          className="visually-hidden"
          type="text"
          name={trapField}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <div className="contact-send">
          <button className="button" disabled={status.kind === "sending"}>
            <Roll>Send it</Roll>
          </button>
          <p role="status" data-kind={status.kind}>
            {status.text}
          </p>
        </div>
      </form>
      <div className="contact-else" data-reading="tall">
        <p>Not a fan of forms? Find me here.</p>
        <a href={site.linkedin}>
          <Roll>Connect with me on LinkedIn</Roll>
        </a>
        <a href={site.github}>
          <Roll>See my code on GitHub</Roll>
        </a>
      </div>
      <Signature />
      <footer className="footer">
        <button
          type="button"
          className="footer-mail"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(site.email);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              location.href = `mailto:${site.email}`;
            }
          }}
        >
          {site.email}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
        <Link href="/work">All work</Link>
        <a href="#top">Back to the top</a>
      </footer>
    </section>
  );
}
