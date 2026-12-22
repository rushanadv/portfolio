import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  contactFields,
  type ContactMessage,
  trapField,
  validateContactField,
} from "@/lib/contactFields";

const maxBodyBytes = 20_000;
const windowMs = 10 * 60_000;
const maxRequests = 5;
const maxClients = 4096;
const clients = new Map<string, { attempts: number; expiresAt: number }>();

function retryAfter(request: Request) {
  const client =
    (process.env.VERCEL === "1"
      ? request.headers.get("x-vercel-forwarded-for")
      : null
    )
      ?.split(",")[0]
      ?.trim() || "local";
  const now = Date.now();
  const existing = clients.get(client);
  if (existing && existing.expiresAt > now) {
    if (existing.attempts >= maxRequests) {
      return Math.ceil((existing.expiresAt - now) / 1000);
    }
    existing.attempts++;
    return 0;
  }

  if (clients.size >= maxClients) {
    for (const [key, entry] of clients) {
      if (entry.expiresAt <= now) clients.delete(key);
    }
    if (clients.size >= maxClients) return 60;
  }
  clients.set(client, { attempts: 1, expiresAt: now + windowMs });
  return 0;
}

async function readMessage(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) throw new Error("Body too large");
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** Browsers say which site a request comes from, and pages cannot fake it. */
function fromElsewhere(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

/** Keep one-line fields on one line, and drop invisible control characters.
 * The two that stay are joiners, which Hindi and other scripts need. */
const clean = (value: string, lines: boolean) =>
  value
    .replace(/\r\n?/g, "\n")
    .replace(
      lines ? /[^\P{C}\n\t\u200c\u200d]/gu : /[^\P{C}\u200c\u200d]+/gu,
      lines ? "" : " ",
    )
    .trim();

export async function POST(request: Request) {
  if (fromElsewhere(request)) {
    return NextResponse.json(
      { error: "Please use the form on this site." },
      { status: 403 },
    );
  }

  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return NextResponse.json(
      { error: "Send a JSON message." },
      { status: 415 },
    );
  }

  const delay = retryAfter(request);
  if (delay) {
    return NextResponse.json(
      {
        error:
          "Too many requests. Try again in a few minutes or use the email address.",
      },
      { status: 429, headers: { "Retry-After": String(delay) } },
    );
  }

  let data: unknown;
  try {
    data = await readMessage(request);
  } catch {
    return NextResponse.json(
      { error: "Send a valid JSON message under 20 KB." },
      { status: 400 },
    );
  }

  const body =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  // Say it worked, so the program does not try another way.
  if (body[trapField]) return NextResponse.json({ ok: true });
  const payload: ContactMessage = { name: "", email: "", message: "" };
  for (const field of contactFields) {
    const value = body[field];
    payload[field] =
      typeof value === "string" ? clean(value, field === "message") : "";
    const error = validateContactField(field, payload[field]);
    if (error) return NextResponse.json({ error }, { status: 422 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !from || !to) {
    return NextResponse.json(
      {
        error:
          "This form is not connected right now. Please use the email address.",
      },
      { status: 503 },
    );
  }

  const submissionId = request.headers.get("idempotency-key");
  const idempotencyKey =
    submissionId && /^[0-9a-f-]{36}$/i.test(submissionId)
      ? createHash("sha256")
          .update(submissionId)
          .update(JSON.stringify(payload))
          .digest("hex")
      : null;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(idempotencyKey
          ? { "Idempotency-Key": `portfolio/${idempotencyKey}` }
          : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: payload.email,
        subject: "New portfolio message",
        text: `From: ${payload.name} <${payload.email}>\n\n${payload.message}`,
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (response.ok) return NextResponse.json({ ok: true });
  } catch {
    // A timeout and a rejected delivery use the same public response.
  }
  return NextResponse.json(
    {
      error:
        "Delivery could not be confirmed. Try again or use the email address.",
    },
    { status: 502 },
  );
}
