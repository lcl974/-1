import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/modules/iam/actions";
import { getCurrentUser } from "@/modules/iam/current-user";
import { canManageFleet } from "@/modules/fleet/service";
import { canManageOrders } from "@/modules/orders/service";
import { canManageGroup } from "@/modules/group/service";
import { countMyUnread } from "@/modules/notification/service";
import { countUnread as countUnreadAnnouncements } from "@/modules/announcement/service";
import { ctxFromUser } from "@/lib/ctx";
import { OrganizationSwitcher } from "./organization-switcher";
import { SidebarNav } from "./sidebar-nav";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

// 控制台所有页面的外壳：没登录一律踢走
export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const ctx = ctxFromUser(user);
  const [unread, announcementUnread] = await Promise.all([
    countMyUnread(ctx).catch(() => 0),
    countUnreadAnnouncements(ctx).catch(() => 0),
  ]);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-52 shrink-0 flex-col self-start overflow-y-auto border-r border-slate-800 bg-slate-900/40 p-4 lg:w-60">
        <Link className="mb-6 flex shrink-0 items-center gap-2.5 px-2" href="/console">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-xs font-bold text-slate-950">
            运
          </span>
          <span className="font-semibold">
            运策 <span className="text-xs font-normal text-slate-500">控制台</span>
          </span>
        </Link>

        {/* 导航太长时只让中间这段滚动，底部的账号 / 机构切换 / 退出始终露在屏幕上 */}
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <SidebarNav
            showFleet={canManageFleet(user.role)}
            showDispatch={canManageOrders(user.role)}
            showGroup={canManageGroup(user.role)}
            showDriverApp={user.role === "driver"}
            unreadCount={unread}
            announcementUnread={announcementUnread}
          />
        </div>

        <div className="mt-4 shrink-0 space-y-3 border-t border-slate-800 pt-4">
          <div className="px-1">
            <p className="text-sm">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 truncate text-xs text-slate-500">
              {user.organization.group
                ? `${user.organization.group.name} · `
                : ""}
              {user.organization.name} · {roleLabel[user.role] ?? user.role}
            </p>
          </div>
          <OrganizationSwitcher
            currentOrganizationId={user.organizationId}
            options={user.memberships.map((m) => ({
              id: m.organizationId,
              name: m.organization.name,
              role: m.role,
            }))}
          />
          <form action={logoutAction}>
            <button className="w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white">
              退出登录
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 lg:p-8">{children}</main>
    </div>
  );
}
