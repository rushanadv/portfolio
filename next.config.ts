import type { NextConfig } from "next";
import { site } from "./src/content/site";

const config: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/opengraph-image": [
      `./public${site.avatar.image}`,
      "./public/fonts/JetBrainsMono-Regular.ttf",
    ],
    "/": [
      site.avatar.model,
      site.avatar.image,
      site.avatar.depth,
      site.avatar.detail,
    ]
      .filter(Boolean)
      .map((url) => `./public${url}`),
  },
};

export default config;
