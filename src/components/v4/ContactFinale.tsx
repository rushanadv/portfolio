"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  contactFields,
  contactLimits,
  type ContactField,
  type ContactMessage,
  validateContactField,
} from "@/lib/contactFields";
import { dots } from "@/lib/dots/api";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { scrollToElement } from "@/lib/lenis";
import { playSuccess, playTick } from "@/lib/v4/sound";
import { CopyEmail, LocalTime, MagneticSocialPill } from "./ContactBits";
import { TransitionLink } from "./TransitionLink";
import { DoNotPress } from "./character/DoNotPress";
import { useMagnetic } from "./useMagnetic";

type FormStatus = "idle" | "sending" | "sent" | "error";

export function ContactFinale({
  name,
  email,
  socials,
  year,
}: {
  name: string;
  email: string;
  socials: { label: string; href: string }[];
  year: number;
}) {
  const [values, setValues] = useState<ContactMessage>({
    name: "",
    email: "",
    message: "",
  });
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>(
    {},
  );
  const [status, setStatus] = useState<FormStatus>("idle");
  const [serverError, setServerError] = useState<string | null>(null);

  const sendBtnRef = useMagnetic<HTMLButtonElement>(10, 80);
  const formationRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const nameId = useId();
  const emailId = useId();
  const msgId = useId();

  useEffect(() => {
    const wordmark = wordmarkRef.current;
    const footer = footerRef.current;
    if (!wordmark || !footer) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      wordmark.style.transform = "translate3d(0, 0, 0)";
      return;
    }
    registerScrollTrigger();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordmark,
        { yPercent: 30 },
        {
          yPercent: 0,
          ease: "none",
          scrollTrigger: {
            trigger: footer,
            start: "top bottom",
            end: "bottom bottom",
            scrub: true,
          },
        },
      );
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const formation = formationRef.current;
    if (
      status !== "sent" ||
      !formation ||
      !document.documentElement.hasAttribute("data-v4-gl") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const burstWhenVisible = () => {
      const box = formation.getBoundingClientRect();
      const y = box.top + box.height / 2;
      if (y < innerHeight * 0.2 || y > innerHeight * 0.8) return false;
      dots.burst(box.left + box.width / 2, y);
      return true;
    };
    if (burstWhenVisible()) return;

    const observer = new IntersectionObserver(
      () => {
        if (burstWhenVisible()) observer.disconnect();
      },
      { rootMargin: "-20% 0px -20% 0px", threshold: 0.5 },
    );
    observer.observe(formation);
    const { height } = formation.getBoundingClientRect();
    scrollToElement(formation, -(innerHeight - height) / 2);
    const timeout = window.setTimeout(() => observer.disconnect(), 1800);
    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, [status]);

  function updateField(field: ContactField, next: string) {
    setValues((prev) => ({ ...prev, [field]: next }));
    if (errors[field]) {
      const err = validateContactField(field, next.trim());
      setErrors((prev) => ({ ...prev, [field]: err ?? undefined }));
    }
    if (status === "error") setStatus("idle");
  }

  function validateAll() {
    const nextErrors: Partial<Record<ContactField, string>> = {};
    const trimmed: ContactMessage = {
      name: values.name.trim(),
      email: values.email.trim(),
      message: values.message.trim(),
    };
    for (const field of contactFields) {
      const err = validateContactField(field, trimmed[field]);
      if (err) nextErrors[field] = err;
    }
    setErrors(nextErrors);
    return { valid: Object.keys(nextErrors).length === 0, trimmed };
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status === "sending") return;
    const { valid, trimmed } = validateAll();
    if (!valid) return;

    setStatus("sending");
    setServerError(null);
    playTick();

    try {
      const submissionId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : undefined;
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(submissionId ? { "Idempotency-Key": submissionId } : {}),
        },
        body: JSON.stringify(trimmed),
      });
      if (response.ok) {
        setStatus("sent");
        playSuccess();
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setServerError(
        data?.error ??
          "Delivery could not be confirmed. Try again or use the email link.",
      );
      setStatus("error");
    } catch {
      setServerError(
        "Network error while sending. Try again or use the email link.",
      );
      setStatus("error");
    }
  }

  const sent = status === "sent";

  const heroSpread = (
    <div className="v4-contact-scene">
      <div
        ref={formationRef}
        className="v4-formation v4-formation--hello"
        data-dots="hello"
        data-stage="contact"
        aria-hidden="true"
      >
        <span className="v4-formation-fallback">hello</span>
      </div>
      <div className="v4-contact-direct">
        <h1 id="contact-title" className="v4-scene-title">
          <CopyEmail email={email} hero />
        </h1>
        <div className="v4-buttons">
          <CopyEmail email={email} />
          {socials.map((link) => (
            <MagneticSocialPill
              key={link.label}
              label={link.label}
              href={link.href}
            />
          ))}
        </div>
        <DoNotPress />
      </div>
    </div>
  );

  return (
    <>
      {heroSpread}
      <details className="v4-message">
        <summary>Send a message</summary>
        <div className="v4-contact-grid">
          <form className="v4-form" onSubmit={onSubmit} noValidate>
            <div className="v4-form-fields">
              <div className="v4-field">
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={contactLimits.name}
                  placeholder=" "
                  value={values.name}
                  disabled={sent || status === "sending"}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? `${nameId}-err` : undefined}
                  onChange={(e) => updateField("name", e.target.value)}
                  onBlur={() => {
                    const err = validateContactField(
                      "name",
                      values.name.trim(),
                    );
                    setErrors((p) => ({ ...p, name: err ?? undefined }));
                  }}
                />
                <label htmlFor={nameId}>Name</label>
                {errors.name && (
                  <p id={`${nameId}-err`} className="v4-field-err" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="v4-field">
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={contactLimits.email}
                  placeholder=" "
                  value={values.email}
                  disabled={sent || status === "sending"}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? `${emailId}-err` : undefined}
                  onChange={(e) => updateField("email", e.target.value)}
                  onBlur={() => {
                    const err = validateContactField(
                      "email",
                      values.email.trim(),
                    );
                    setErrors((p) => ({ ...p, email: err ?? undefined }));
                  }}
                />
                <label htmlFor={emailId}>Email</label>
                {errors.email && (
                  <p
                    id={`${emailId}-err`}
                    className="v4-field-err"
                    role="alert"
                  >
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="v4-field v4-field--full">
                <textarea
                  id={msgId}
                  name="message"
                  rows={3}
                  maxLength={contactLimits.message}
                  placeholder=" "
                  value={values.message}
                  disabled={sent || status === "sending"}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? `${msgId}-err` : undefined}
                  onChange={(e) => updateField("message", e.target.value)}
                  onBlur={() => {
                    const err = validateContactField(
                      "message",
                      values.message.trim(),
                    );
                    setErrors((p) => ({ ...p, message: err ?? undefined }));
                  }}
                />
                <label htmlFor={msgId}>What are we building?</label>
                {errors.message && (
                  <p id={`${msgId}-err`} className="v4-field-err" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>
            </div>

            <div className="v4-form-foot">
              <div className="v4-form-status" aria-live="polite">
                {status === "error" && serverError && (
                  <p className="v4-form-err">
                    {serverError}{" "}
                    <a href={`mailto:${email}`}>Email directly →</a>
                  </p>
                )}
                {sent && (
                  <p className="v4-form-ok">
                    Thanks, {values.name.trim()}. I&rsquo;ll reply shortly.{" "}
                    <button
                      type="button"
                      className="v4-link-reset"
                      onClick={() => {
                        setValues({ name: "", email: "", message: "" });
                        setErrors({});
                        setStatus("idle");
                      }}
                    >
                      Send another
                    </button>
                  </p>
                )}
              </div>

              <button
                ref={sendBtnRef}
                type="submit"
                className="v4-send"
                disabled={status === "sending" || sent}
                data-cursor={sent || status === "sending" ? undefined : "Send"}
              >
                <span data-magnetic-label>
                  {status === "sending" ? "Sending…" : sent ? "Sent" : "Send"}
                </span>
              </button>
            </div>
          </form>
        </div>
      </details>

      <footer ref={footerRef} className="v4-footer-wrap">
        <div className="v4-footer">
          <span>
            © {year} {name}
          </span>
          <LocalTime dot />
          <div className="v4-footer-links">
            {socials.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                data-cursor="Open"
              >
                {link.label}
              </a>
            ))}
            <TransitionLink href="/" data-cursor="Top">
              Back to Me ↑
            </TransitionLink>
          </div>
        </div>
        <div className="v4-wordmark-crop" aria-hidden="true">
          <div ref={wordmarkRef} className="v4-footer-wordmark">
            {name}
          </div>
        </div>
      </footer>
    </>
  );
}
