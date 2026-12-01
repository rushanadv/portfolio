import { NextResponse } from "next/server";

const maxBodyBytes = 8192;

export async function POST(request: Request) {
  const webhook = process.env.CONTACT_WEBHOOK_URL;
  const token = process.env.CONTACT_WEBHOOK_TOKEN;
  if (!webhook || !token) {
    return NextResponse.json(
      {
        error:
          "Contact submissions are unavailable. Please use the email link.",
      },
      { status: 503 },
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const length = Number(request.headers.get("content-length"));
  if (!Number.isInteger(length) || length <= 0 || length > maxBodyBytes) {
    return NextResponse.json(
      { error: "Invalid request size." },
      { status: 400 },
    );
  }

  let data: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > maxBodyBytes) {
      return NextResponse.json(
        { error: "Invalid request size." },
        { status: 400 },
      );
    }
    data = JSON.parse(body);
  } catch {
    return NextResponse.json(
      { error: "Send a valid JSON object." },
      { status: 400 },
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    !("name" in data) ||
    !("email" in data) ||
    !("message" in data)
  ) {
    return NextResponse.json(
      { error: "Name, email, and message are required." },
      { status: 422 },
    );
  }

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  if (
    !name ||
    name.length > 120 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !message ||
    message.length > 4000
  ) {
    return NextResponse.json(
      { error: "Check the name, email address, and message." },
      { status: 422 },
    );
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message }),
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (response.ok) return NextResponse.json({ ok: true });
  } catch {
    // External transport failures share the same response.
  }
  return NextResponse.json(
    { error: "The message could not be delivered." },
    { status: 502 },
  );
}
