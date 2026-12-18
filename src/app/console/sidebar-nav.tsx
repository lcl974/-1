"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; exact?: boolean };

// 侧边栏导航：加 usePathname 才知道"现在在哪个页面"，好把当前项高亮。
// usePathname 只能在客户端组件里用，所以单独拆出来。
// 按"数据 / 调度"分组：
// - 数据：订单、车队（记录"有什么"）
// - 调度：派单（把订单和运力配到一起的动作）
// 司机看不到「车队」和「派单」（直接敲网址也会被页面送回控制台）。
export function SidebarNav({
  showFleet,
  showDispatch,
  showGroup = false,
  showDriverApp = false,
  unreadCount = 0,
  announcementUnread = 0,
}: {
  showFleet: boolean;
  showDispatch: boolean;
  showGroup?: boolean;
  showDriverApp?: boolean;
  unreadCount?: number;
  announcementUnread?: number;
}) {
  const pathname = usePathname();

  const groups: { label: string | null; items: NavItem[] }[] = [
    {
      label: null,
      items: [
        { href: "/console", label: "概览", exact: true },
        {
          href: "/console/notifications",
          label: unreadCount > 0 ? `消息（${unreadCount}）` : "消息",
        },
        {
          href: "/console/announcements",
          label:
            announcementUnread > 0 ? `公告（${announcementUnread}）` : "公告",
        },
      ],
    },
    {
      label: "数据",
      items: [
        { href: "/console/orders", label: "订单" },
        ...(showDispatch ? [{ href: "/console/customers", label: "客户" }] : []),
        ...(showFleet ? [{ href: "/console/fleet", label: "车队" }] : []),
        ...(showDispatch ? [{ href: "/console/warehouse", label: "仓储" }] : []),
        ...(showDispatch ? [{ href: "/console/warehouse/ledger", label: "仓库台账" }] : []),
        ...(showDispatch ? [{ href: "/console/pricing", label: "计价" }] : []),
      ],
    },
    ...(showDispatch
      ? [
          {
            label: "调度",
            items: [
              { href: "/console/dashboard", label: "看板" },
              { href: "/console/dispatch", label: "派单" },
              { href: "/console/payouts", label: "司机账单" },
            ],
          },
          {
            label: "系统",
            items: [
              { href: "/console/developers", label: "开放接口" },
              ...(showGroup
                ? [{ href: "/console/group", label: "集团与机构" }]
                : []),
            ],
          },
        ]
      : []),
    ...(showDriverApp
      ? [
          {
            label: "司机端",
            items: [
              { href: "/driver", label: "我的订单（手机版）" },
              { href: "/console/payouts", label: "我的账单" },
            ],
          },
        ]
      : []),
    { label: null, items: [{ href: "/db-demo", label: "数据隔离演示" }] },
  ];

  return (
    <nav className="space-y-4 text-sm">
      {groups.map((group, index) => (
        <div className="space-y-1" key={group.label ?? `group-${index}`}>
          {group.label && (
            <p className="px-3 pb-1 text-[11px] tracking-wide text-slate-600">{group.label}</p>
          )}
          {group.items.map((item) => {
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
        </div>
      ))}
    </nav>
  );
}
