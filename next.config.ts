import type { NextConfig } from "next";

/** Statický export: Capacitor servíruje `out/` ze souborů v telefonu, server tam neběží. */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
};

export default nextConfig;
