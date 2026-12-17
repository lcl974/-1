"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// 看板自动刷新：浏览器端定时调 router.refresh()，让服务端组件重新取数。
// 不引第三方库、不用 SSE / WebSocket：每 30 秒刷一次，够看板用的。
// 浏览器标签页切到后台时暂停（省流量），切回来立刻刷一次。
const REFRESH_SECONDS = 30;

export function AutoRefresh() {
  const router = useRouter();
  const [remain, setRemain] = useState(REFRESH_SECONDS);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  // 倒计时完全在 effect 里跑：每秒减 1，减到 0 时 refresh 并重置。
  // 不在渲染期间调 Date.now()：React 要求组件渲染是"纯"的。
  useEffect(() => {
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      setRemain((s) => {
        if (s <= 1) {
          router.refresh();
          return REFRESH_SECONDS;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [router]);

  // 切到后台暂停，切回来立刻刷一次并重置倒计时
  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      pausedRef.current = hidden;
      setPaused(hidden);
      if (!hidden) {
        setRemain(REFRESH_SECONDS);
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router]);

  return (
    <span className="text-xs text-slate-500" title="每 30 秒自动刷新一次">
      {paused ? "已暂停自动刷新" : `${remain} 秒后自动刷新`}
    </span>
  );
}
