import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

/** The song station looks up a pasted link and shows that site's player. */
const spotify = "https://open.spotify.com";

/**
 * Only this site may supply what a page loads or talks to. Pages are built
 * ahead of time, so their inline scripts cannot carry a nonce: that is why
 * 'unsafe-inline' stays.
 */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self'",
  `connect-src 'self' ${spotify}${dev ? " ws:" : ""}`,
  "object-src 'none'",
  `frame-src ${spotify}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(process.env.VERCEL === "1" ? ["upgrade-insecure-requests"] : []),
].join("; ");

const headers = {
  "Content-Security-Policy": policy,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()",
};

const config: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  // The project's first name. Old links and search results still use it.
  redirects: async () => [
    {
      source: "/work/fasalsathi",
      destination: "/work/fasalniti",
      permanent: true,
    },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
    },
    {
      source: "/api/:path*",
      headers: [{ key: "Cache-Control", value: "no-store" }],
    },
  ],
};

export default config;
