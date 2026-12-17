import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManageOrders, getDashboardData } from "@/modules/orders/service";
import { AutoRefresh } from "./auto-refresh";
import { CoordGrid } from "./coord-grid";

export const dynamic = "force-dynamic";

// 调度看板：数字卡片（待派单 / 在途车辆 / 今日送达）+ 订单坐标网格 + 司机最新位置
export default async function DashboardPage() {
  const user = await requireUser();
  if (!canManageOrders(user.role)) redirect("/console");

  const ctx = ctxFromUser(user);
  const data = await getDashboardData(ctx);

  const cards = [
    { label: "待派单", value: `${data.pending} 单` },
    { label: "在途车辆", value: `${data.activeDrivers} 辆` },
    { label: "今日送达", value: `${data.deliveredToday} 单` },
    { label: "在途订单", value: `${data.activeOrders.length} 单` },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">调度看板</h1>
          <p className="mt-1 text-sm text-slate-400">
            {user.organization.name} · 当前在途和待派单情况
          </p>
        </div>
        <div className="flex items-center gap-3">
          <AutoRefresh />
          <Link
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            href="/console/dispatch"
          >
            去派单 →
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4" key={c.label}>
            <p className="text-xs text-slate-500">{c.label}</p>
            <p className="mt-1.5 text-lg font-semibold">{c.value}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-sm font-medium text-slate-300">订单坐标网格</h2>
        <p className="mt-1 text-xs text-slate-500">
          有坐标的在途订单：圆点是起点，方块是终点，连线是这一单的运输方向。坐标在建单时可选填写。
        </p>
        <CoordGrid orders={data.activeOrders} />
      </section>

      {data.overdue.length > 0 && (
        <section className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <h2 className="text-sm font-medium text-red-200">
            超时未送达（{data.overdue.length} 单）
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            过了要求送达时间还没到。调度和老板已收到站内提醒（同一单只提醒一次）。
          </p>
          <ul className="mt-3 divide-y divide-slate-800">
            {data.overdue.map((o) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" key={o.id}>
                <Link className="font-mono text-xs text-indigo-300 hover:text-indigo-200" href={`/console/orders/${o.id}`}>
                  {o.orderNo}
                </Link>
                <span className="text-xs text-slate-400">
                  {o.customerName}
                  {o.driverName ? ` · ${o.driverName}` : " · 还没派司机"}
                </span>
                <span className="text-xs text-red-300">
                  要求 {o.dueAt ? formatDateTime(o.dueAt) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-sm font-medium text-slate-300">司机最新位置</h2>
        {data.positions.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            还没有司机上报位置。司机在司机端卡片点「📍 记录位置」后，这里会出现。
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {data.positions.map((p) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" key={p.id}>
                <span className="text-slate-200">{p.driver.name}</span>
                <span className="font-mono text-xs text-slate-500">
                  {p.latitude.toFixed(4)}, {p.longitude.toFixed(4)}
                  {p.accuracy != null ? ` · 精度 ${Math.round(p.accuracy)}m` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
