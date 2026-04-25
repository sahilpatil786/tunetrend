import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  transpilePackages: ['three'],
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://127.0.0.1:5001/:path*',
      },
    ]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '100mb',
    },
    // @ts-ignore
    middlewareClientMaxBodySize: 100 * 1024 * 1024,
  },
};

export default nextConfig;
