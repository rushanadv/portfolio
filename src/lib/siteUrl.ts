/** Vercel names the shortest domain of the project, which can belong to another branch. */
export const siteOrigin = new URL(
  process.env.SITE_URL ||
    (process.env.VERCEL
      ? "https://rushan-advani.vercel.app"
      : "http://localhost:3000"),
);

export const isIndexable =
  process.env.VERCEL_ENV === "production" ||
  (Boolean(process.env.SITE_URL) && process.env.VERCEL_ENV !== "preview");
