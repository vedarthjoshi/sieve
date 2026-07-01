import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root to this project so Turbopack ignores unrelated
  // lockfiles higher up the tree (e.g. one in the user's home directory).
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
