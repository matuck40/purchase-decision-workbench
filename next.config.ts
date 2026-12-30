import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind runs as a Turbopack loader for every CSS file.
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
