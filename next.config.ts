import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // The initial email link and the two API routes contain bearer secrets.
  logging: { incomingRequests: { ignore: [/\/member-invitations(?:\/|\?|$)/] } },
  async headers() {
    const headers = [
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Cache-Control", value: "private, no-store" },
    ];
    return ["/member-invitations/:path*", "/api/member-invitations/:path*", "/api/public/member-invitations/:path*"]
      .map((source) => ({ source, headers }));
  },
  // Keep AGENTS.md project-owned when the development server starts.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Let next-env.d.ts load one set of route types and validators per command.
    strictRouteTypes: true,
  },
};

export default nextConfig;
