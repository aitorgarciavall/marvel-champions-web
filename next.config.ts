import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "marvelcdb.com",
      },
      {
        protocol: "https",
        hostname: "hallofheroeslcg.com",
      },
    ],
  },
};

export default nextConfig;
