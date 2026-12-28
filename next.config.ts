import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Keep AGENTS.md project-owned when the development server starts.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
