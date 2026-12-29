export const siteOrigin = new URL(
  process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"),
);

export const isIndexable =
  process.env.VERCEL_ENV === "production" ||
  (Boolean(process.env.SITE_URL) && process.env.VERCEL_ENV !== "preview");
