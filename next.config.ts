import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  devIndicators: {
    position: "bottom-right",
  },
  async redirects() {
    return [
      {
        source: "/attendance/scan",
        destination: "/classes/scan",
        permanent: false,
      },
      {
        source: "/attendance/history",
        destination: "/classes/history",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
