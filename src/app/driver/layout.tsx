import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/modules/iam/actions";
import { getCurrentUser } from "@/modules/iam/current-user";

// 司机端外壳：不走 /console 的侧边栏，全屏手机优先布局。
// 只有司机能进；老板 / 调度进来会被送回控制台（他们用 /console/orders 就好）。
export default async function DriverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "driver") redirect("/console");

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <Link className="flex items-center gap-2" href="/driver">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-[11px] font-bold text-slate-950">
              运
            </span>
            <span className="text-sm font-semibold">运策司机端</span>
          </Link>
          <div className="flex items-center gap-2">
            {user.memberships.length > 1 && (
              <Link
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                href="/console"
              >
                切换机构
              </Link>
            )}
            <form action={logoutAction}>
              <button className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white">
                退出
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-4 pb-16">{children}</main>
    </div>
  );
}
