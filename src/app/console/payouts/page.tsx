import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManagePricing, getDriverPayouts } from "@/modules/pricing/service";

export const dynamic = "force-dynamic";

// 司机钱包流水：只记账（运费 - 10% 平台抽成 = 司机收入），不接线上支付。
// 司机进来只看自己的；老板 / 调度看全部。
export default async function PayoutsPage() {
  const user = await requireUser();
  if (!canManagePricing(user.role) && user.role !== "driver") redirect("/console");

  const { payouts, summary, total, scopedToMe } = await getDriverPayouts(ctxFromUser(user));

  const driverName = (id: string) => payouts.find((p) => p.driverId === id)?.driver.name ?? "—";

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">司机账单</h1>
          <p className="mt-1 text-sm text-slate-400">
            {scopedToMe
              ? "只显示你自己的收入记录"
              : `只显示 ${user.organization.name} 自己的司机收入记录`}
            {" · "}每笔：运费 − 10% 平台抽成 = 司机收入
          </p>
        </div>
        {!scopedToMe && (
          <Link
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            href="/console/pricing"
          >
            ← 回计价
          </Link>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Card label="记录数" value={`${total.count} 笔`} />
        <Card label="运费合计" value={formatMoney(total.freightCents)} />
        <Card label="平台抽成" value={formatMoney(total.platformFeeCents)} />
        <Card label="司机收入合计" value={formatMoney(total.driverCents)} />
      </div>

      {!scopedToMe && summary.length > 0 && (
        <section className="mt-6 rounded-2xl border border-slate-800">
          <div className="border-b border-slate-800 px-5 py-3.5">
            <h2 className="text-sm font-medium text-slate-300">按司机汇总</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-900/60 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-normal">司机</th>
                  <th className="px-4 py-3 text-right font-normal">单数</th>
                  <th className="px-4 py-3 text-right font-normal">运费</th>
                  <th className="px-4 py-3 text-right font-normal">平台抽成</th>
                  <th className="px-4 py-3 text-right font-normal">司机收入</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {summary.map((s) => (
                  <tr key={s.driverId}>
                    <td className="px-4 py-3 text-slate-100">{driverName(s.driverId)}</td>
                    <td className="px-4 py-3 text-right text-slate-300">{s._count._all}</td>
                    <td className="px-4 py-3 text-right text-slate-300">
                      {formatMoney(s._sum.freightCents ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-300">
                      {formatMoney(s._sum.platformFeeCents ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-300">
                      {formatMoney(s._sum.driverCents ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">流水明细</h2>
        </div>
        {payouts.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            还没有收入记录。订单在详情页登记「已收款」后，如果这一单有司机，就会自动记一笔。
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-900/60 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-normal">时间</th>
                  <th className="px-4 py-3 font-normal">订单</th>
                  {!scopedToMe && <th className="px-4 py-3 font-normal">司机</th>}
                  <th className="px-4 py-3 text-right font-normal">运费</th>
                  <th className="px-4 py-3 text-right font-normal">抽成</th>
                  <th className="px-4 py-3 text-right font-normal">司机收入</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {payouts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(p.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-indigo-300">
                        {p.order.orderNo}
                      </span>
                      <span className="ml-2 text-xs text-slate-400">{p.order.customerName}</span>
                    </td>
                    {!scopedToMe && <td className="px-4 py-3 text-slate-200">{p.driver.name}</td>}
                    <td className="px-4 py-3 text-right text-slate-300">
                      {formatMoney(p.freightCents)}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-300">
                      {formatMoney(p.platformFeeCents)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-300">
                      {formatMoney(p.driverCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-4 text-xs text-slate-500">
        说明：这是内部记账流水，不是真实打款。抽成比例先固定 10%，后面可在设置里做成可配置。
      </p>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1.5 text-lg font-semibold">{value}</p>
    </div>
  );
}
