import type { NextConfig } from "next";
import { site } from "./src/content/site";

const config: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/opengraph-image": [
      `./public${site.portrait}`,
      "./public/fonts/JetBrainsMono-Regular.ttf",
    ],
  },
};

export default config;
