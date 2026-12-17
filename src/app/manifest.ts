import type { MetadataRoute } from "next";

// PWA 清单：Next 会把这份导出自动生成成 /manifest.webmanifest，
// 手机浏览器看到它就能"添加到主屏幕"（司机端装到桌面用）。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "运策司机端",
    short_name: "运策",
    description: "运策 YunCe 物流平台 · 司机端",
    start_url: "/driver",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#020617",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
