import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Lets a phone on the same network use the dev server's live updates (only affects `next dev`).
  // The Mac's network address: update it if it changes.
  allowedDevOrigins: ["192.168.76.210"],
};

export default nextConfig;
