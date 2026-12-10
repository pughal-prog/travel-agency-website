import type { NextConfig } from "next";
const config: NextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  poweredByHeader: false,
  // Docker (VPS) builds set STANDALONE=1; Cloudflare and Vercel use their own output.
  output: process.env.STANDALONE ? "standalone" : undefined,
};
export default config;
