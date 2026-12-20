import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app opens on the dashboard
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
};

export default nextConfig;
