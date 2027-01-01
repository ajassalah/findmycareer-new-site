const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker/Coolify builds set NEXT_OUTPUT=standalone for a small self-contained server bundle.
  // The existing PM2 workflow (next start) keeps the default output.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" } : {}),
  poweredByHeader: false,
  images: {
    disableStaticImages: true,
  },
  async redirects() {
    return [
      // One canonical host. (HTTP→HTTPS is handled at Cloudflare/the proxy.)
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.findmycareer.org.uk" }],
        destination: "https://findmycareer.org.uk/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      // CMS media uploaded at runtime lives outside public/ (persistent volume) and is streamed by an API route.
      { source: "/uploads/:path*", destination: "/api/uploads/:path*" },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // .jfif is JPEG, but it is served as application/octet-stream by default.
      { source: "/blog-images/:path*", headers: [{ key: "Content-Type", value: "image/jpeg" }] },
      { source: "/_next/static/media/:filename.jfif", headers: [{ key: "Content-Type", value: "image/jpeg" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/admin", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.(png|jpe?g|jfif|webp|mp4)$/i,
      type: "asset/resource",
      generator: {
        filename: "static/media/[name].[hash][ext]",
      },
    });

    return config;
  },
};

export default nextConfig;
