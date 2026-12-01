import type { NextConfig } from "next";
import { site } from "./src/content/site";

const config: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingIncludes: {
    "/": [site.avatar.model, site.avatar.image, site.avatar.depth]
      .filter(Boolean)
      .map((url) => `./public${url}`),
  },
};

export default config;
