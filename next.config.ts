import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // ✅ Ensure Vercel can serve a standalone build
  output: "standalone",

  eslint: {
    // Skip ESLint errors during build
    ignoreDuringBuilds: true,
  },

  typescript: {
    // Skip TS errors during build
    ignoreBuildErrors: true,
  },

  // ✅ Prevent caching issues - force fresh content on each deployment
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "max-age=0, must-revalidate",
          },
          {
            key: "Vercel-CDN-Cache-Control",
            value: "max-age=0, must-revalidate",
          },
          // Security headers
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },

  experimental: {
    // Enable latest Next.js optimizations
    typedRoutes: true,
    optimizePackageImports: ["lucide-react", "@/components/ui"],
  },
};

export default nextConfig;