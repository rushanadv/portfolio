"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { site } from "@/content/site";
import {
  contactFields,
  contactLimits,
  trapField,
  validateContactField,
  type ContactField,
  type ContactMessage,
} from "@/lib/contactFields";
import { Roll } from "./Roll";

type Status = { kind: "idle" | "sending" | "sent" | "error"; text: string };

export function Contact() {
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });
  const [errors, setErrors] = useState<Partial<ContactMessage>>({});
  const [copied, setCopied] = useState(false);
  const attempt = useRef("");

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
      <h2 id="contact-title">Your turn to write.</h2>
      <form data-reading="tall" noValidate onSubmit={send}>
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
