/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Required for Docker standalone output
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        // In production, NEXT_PUBLIC_API_URL points to the backend App Service
        destination: `${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
