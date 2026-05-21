import type { NextConfig } from "next";

// @ts-ignore - Mengabaikan peringatan tipe bawaan jika belum ter-update
const nextConfig: NextConfig = {
  allowedDevOrigins: ['172.3.3.237'],
  experimental: {
    allowedDevOrigins: ['172.3.3.237'],
  }
};

export default nextConfig;
