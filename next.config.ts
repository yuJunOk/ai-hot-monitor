import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 本地监控工具需要实时读库，关闭 Cache Components 简化动态页面
  cacheComponents: false,
  serverExternalPackages: ["nodemailer", "cheerio", "rss-parser"],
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
