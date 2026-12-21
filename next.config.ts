import type { NextConfig } from "next";

/**
 * Site pages: Next.js needs inline bootstrap scripts and styles, so script-src keeps
 * 'unsafe-inline'; everything else is locked to this origin. Images may come from
 * Wikipedia/Open Library covers used by encyclopedia records.
 */
const siteCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  /* Configuration for standalone server output (optimal for Docker). */
  output: "standalone",
  poweredByHeader: false,
  compress: true,

  /* Keep database drivers and Prisma out of the bundled client layer. */
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],

  /* The reverse-geocode route reads its boundary index from disk at runtime. */
  outputFileTracingIncludes: {
    "/api/v1/reverse-geocode": ["./data/geo/boundary-index.json"],
    "/api/v1/banks": ["./data/reference/bank-branches.json"],
    "/api/v1/bank-branches": ["./data/reference/bank-branches.json"],
    "/api/v1/bank-branches/[routing]": ["./data/reference/bank-branches.json"],
    "/api/v1/river-registry": ["./data/reference/river-registry.json"],
    "/api/v1/river-registry/[id]": ["./data/reference/river-registry.json"],
  },

  async headers() {
    return [
      {
        // Everything except the public JSON API gets the page policy.
        source: "/((?!api/).*)",
        headers: [...commonHeaders, { key: "Content-Security-Policy", value: siteCsp }, { key: "X-Frame-Options", value: "DENY" }],
      },
      {
        // API responses are data: forbid rendering them as documents or framing them.
        source: "/api/:path*",
        headers: [...commonHeaders, { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" }],
      },
      {
        // Boundary files are large and change rarely: cache hard at the edge, allow any origin.
        source: "/geo/:file*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400" },
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Content-Type", value: "application/geo+json" },
        ],
      },
      {
        // Embeddable widgets: any site may load them.
        source: "/widgets/:file*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
      {
        // Admin pages are never cached by shared caches and never framed.
        source: "/admin/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
