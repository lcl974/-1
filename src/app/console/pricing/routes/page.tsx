import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { listCustomersForSelect } from "@/modules/customer/service";
import { listRoutes } from "@/modules/customerroute/service";
import { RouteForm, DeleteRouteButton } from "./route-forms";

export const dynamic = "force-dynamic";

export default async function CustomerRoutesPage() {
  const user = await requireUser();
  if (user.role !== "owner" && user.role !== "dispatcher") redirect("/console");

  const ctx = ctxFromUser(user);
  const [routes, customers] = await Promise.all([
    listRoutes(ctx),
    listCustomersForSelect(ctx),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <Link className="text-sm text-slate-500 hover:text-slate-300" href="/console/pricing">
        ← 返回计价
      </Link>
      <div className="mt-4">
        <h1 className="text-2xl font-semibold">客户线路价</h1>
        <p className="mt-1 text-sm text-slate-400">
          给「某个客户的某条线路」单独定运费：建单选了客户、且起点 / 终点地址包含关键词时，运费留空就按这里走
        </p>
      </div>

      <div className="mt-6">
        <RouteForm customers={customers.map((c) => ({ id: c.id, name: c.name }))} />
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">线路价列表</h2>
          <span className="text-xs text-slate-500">共 {routes.length} 条</span>
        </div>
        {routes.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            还没有线路价，先在上面添加一条。
          </p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {routes.map((r) => (
              <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5" key={r.id}>
                <div className="min-w-0">
                  <p className="text-sm text-slate-200">
                    <span className="text-slate-400">{r.customer.name}</span>
                    {" · "}
                    <span className="font-mono">{r.originKeyword}</span>
                    {" → "}
                    <span className="font-mono">{r.destKeyword}</span>
                    <span className="ml-3 text-slate-100">{formatMoney(r.priceCents)}</span>
                  </p>
                  {r.note && <p className="mt-1 text-xs text-slate-500">{r.note}</p>}
                </div>
                <DeleteRouteButton id={r.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
