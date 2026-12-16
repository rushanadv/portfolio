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
    "/": [`./public${site.avatar.image}`],
  },
};

export default config;
