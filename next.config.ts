import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 关掉 Next 16 的 cacheComponents：
  // 运策是后台系统，90% 的页面都要按"当前登录的人"实时查数据库，
  // 提前静态预渲染意义不大，反而容易出错。需要缓存的页面以后单独加。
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
