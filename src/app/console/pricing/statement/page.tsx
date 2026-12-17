import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManagePricing, getStatement } from "@/modules/pricing/service";

export const dynamic = "force-dynamic";

// 对账单：按客户 + 时间段汇总运费（取消的订单不计入），可打印 / 另存为 PDF
export default async function StatementPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const user = await requireUser();
  if (!canManagePricing(user.role)) redirect("/console");

  const sp = await searchParams;
  // 默认最近 30 天
  const today = new Date();
  const ymd = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(d);
  const defaultTo = ymd(today);
  const defaultFrom = ymd(new Date(today.getTime() - 29 * 24 * 3600 * 1000));

  const from = (typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)
    ? sp.from
    : defaultFrom);
  const to = (typeof sp.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.to) ? sp.to : defaultTo);

  const { rows, total } = await getStatement(ctxFromUser(user), { fromYmd: from, toYmd: to });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-semibold">对账单</h1>
          <p className="mt-1 text-sm text-slate-400">
            {user.organization.name} · 按客户汇总运费（已取消订单不计入）
          </p>
        </div>
        <Link
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
          href="/console/pricing"
        >
          ← 回计价
        </Link>
      </div>

      <form
        className="mt-4 flex flex-wrap items-end gap-2 print:hidden"
        method="get"
      >
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">开始日期</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            defaultValue={from}
            name="from"
            type="date"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">结束日期</span>
          <input
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            defaultValue={to}
            name="to"
            type="date"
          />
        </label>
        <button
          className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white"
          type="submit"
        >
          查询
        </button>
        <a
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
          href={`/console/pricing/statement?from=${from}&to=${to}`}
          rel="noopener"
          target="_blank"
        >
          打印 / 存 PDF
        </a>
      </form>

      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-4">
          <h2 className="text-base font-semibold text-slate-100">
            {user.organization.name} 运费对账单
          </h2>
          <span className="text-xs text-slate-500">
            统计区间：{from} ~ {to}
          </span>
        </div>

        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            这段时间里没有需要结算的订单。
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-4 w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-normal">客户</th>
                  <th className="py-2 pr-4 text-right font-normal">订单数</th>
                  <th className="py-2 pr-4 text-right font-normal">应收金额</th>
                  <th className="py-2 pr-4 text-right font-normal">已收</th>
                  <th className="py-2 text-right font-normal">未收</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.customerName}>
                    <td className="py-2.5 pr-4 text-slate-100">{r.customerName}</td>
                    <td className="py-2.5 pr-4 text-right text-slate-300">{r.orderCount}</td>
                    <td className="py-2.5 pr-4 text-right text-slate-200">
                      {formatMoney(r.totalCents)}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-emerald-300">
                      {formatMoney(r.paidCents)}
                    </td>
                    <td
                      className={
                        "py-2.5 text-right " +
                        (r.unpaidCents > 0 ? "text-amber-300" : "text-slate-500")
                      }
                    >
                      {formatMoney(r.unpaidCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-700 text-sm font-semibold">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-200">合计</td>
                  <td className="py-2.5 pr-4 text-right text-slate-200">{total.orderCount}</td>
                  <td className="py-2.5 pr-4 text-right text-slate-100">
                    {formatMoney(total.totalCents)}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-emerald-300">
                    {formatMoney(total.paidCents)}
                  </td>
                  <td className="py-2.5 text-right text-amber-300">
                    {formatMoney(total.unpaidCents)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <p className="mt-5 text-xs text-slate-500">
          说明：金额按订单创建时间归入区间；取消的订单不统计。「打印 / 存 PDF」会打开打印预览，选择「另存为
          PDF」即可存档。
        </p>
      </section>
    </div>
  );
}
