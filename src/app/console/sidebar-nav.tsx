"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 侧边栏导航：加 usePathname 才知道"现在在哪个页面"，好把当前项高亮。
// usePathname 只能在客户端组件里用，所以单独拆出来。
// showFleet：司机看不到"车队"入口（直接敲网址也会被页面送回控制台）。
export function SidebarNav({ showFleet }: { showFleet: boolean }) {
  const pathname = usePathname();

  const items = [
    { href: "/console", label: "概览", exact: true },
    { href: "/console/orders", label: "订单", exact: false },
    ...(showFleet ? [{ href: "/console/fleet", label: "车队", exact: false }] : []),
    { href: "/db-demo", label: "数据隔离演示", exact: false },
  ];

  return (
    <nav className="space-y-1 text-sm">
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            className={
              active
                ? "block rounded-lg bg-slate-800/70 px-3 py-2 text-slate-100"
                : "block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
            }
            href={item.href}
          >
            {item.label}
          </Link>
        );
      })}
      <span className="block rounded-lg px-3 py-2 text-slate-600">仓储（下一步）</span>
    </nav>
  );
}
