/** @type {import("next").NextConfig} */
const nextConfig = {
  // Plain static files: the server only hands them out and never sees a user's scans.
  output: "export",
  images: { unoptimized: true },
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
