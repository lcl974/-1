"use client";

import { useEffect, useState } from "react";

// 弱网提示：司机在仓库 / 地下车库经常没信号。
// 浏览器联网状态变化时更新横幅；实现只用原生事件，不依赖任何库。
export function ConnectivityBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync(); // 首次进入页面先同步一次当前状态
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (online) return null;

  return (
    <div
      className="sticky top-0 z-20 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200"
      role="status"
    >
      当前网络不可用。点按钮后如果失败，请等恢复联网后再点一次（系统不会自动重试，避免重复提交）。
    </div>
  );
}
