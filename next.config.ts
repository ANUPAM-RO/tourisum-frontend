import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Headless Chrome for the quotation PDF route: load with plain Node `require`, not the bundler.
  serverExternalPackages: ["puppeteer-core", "@sparticuz/chromium"],
  // Ship the compressed Chromium binary with the PDF route on serverless hosts (e.g. Vercel).
  outputFileTracingIncludes: {
    "/quotation/\\[token\\]/pdf": ["./node_modules/@sparticuz/chromium/bin/**/*"],
  },
};

export default nextConfig;
