/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@trading/ui", "@trading/market-data", "@trading/types"],
  webpack(config) {
    // Allow SharedWorker in webpack 5
    config.output.globalObject = "globalThis";
    return config;
  },
  experimental: {
    // Enable SharedArrayBuffer via COOP/COEP headers (required for HotCache SAB)
    serverComponentsExternalPackages: [],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
