import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/modules/iam/actions";
import { getCurrentUser } from "@/modules/iam/current-user";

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

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-900/40 p-4">
        <Link className="mb-8 flex items-center gap-2.5 px-2" href="/console">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-xs font-bold text-slate-950">
            运
          </span>
          <span className="font-semibold">
            运策 <span className="text-xs font-normal text-slate-500">控制台</span>
          </span>
        </Link>

        <nav className="space-y-1 text-sm">
          <Link
            className="block rounded-lg bg-slate-800/70 px-3 py-2 text-slate-100"
            href="/console"
          >
            概览
          </Link>
          <span className="block rounded-lg px-3 py-2 text-slate-600">订单（下一步）</span>
          <span className="block rounded-lg px-3 py-2 text-slate-600">车队（下一步）</span>
          <Link
            className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
            href="/db-demo"
          >
            数据隔离演示
          </Link>
        </nav>

        <div className="mt-auto space-y-3 border-t border-slate-800 pt-4">
          <div className="px-1">
            <p className="text-sm">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 truncate text-xs text-slate-500">
              {user.organization.name} · {roleLabel[user.role] ?? user.role}
            </p>
          </div>
          <form action={logoutAction}>
            <button className="w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-300 hover:border-slate-500 hover:text-white">
              退出登录
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-8">{children}</main>
    </div>
  );
}
