import type { NextConfig } from "next";

// @ts-ignore - Mengabaikan peringatan tipe bawaan jika belum ter-update
const nextConfig: NextConfig = {
  serverExternalPackages: ['cheerio', 'yt-search', 'spotify-url-info'],
};

export default nextConfig;
