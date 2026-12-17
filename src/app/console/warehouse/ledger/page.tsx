import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManageWarehouse, getWarehouseBoard } from "@/modules/warehouse/service";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = { in: "入库", out: "出库", adjust: "调整" };

function typeClass(type: string): string {
  if (type === "in") return "text-emerald-300";
  if (type === "out") return "text-red-300";
  return "text-amber-300";
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

// 仓库台账：按仓库存放情况 + 最近的库存流水
export default async function WarehouseLedgerPage() {
  const user = await requireUser();
  if (!canManageWarehouse(user.role)) redirect("/console");

  const board = await getWarehouseBoard(ctxFromUser(user));
  const itemName = new Map(board.items.map((i) => [i.id, `${i.name}（${i.sku}）`]));

  return (
    <div className="mx-auto max-w-5xl">
      <Link className="text-sm text-slate-500 hover:text-slate-300" href="/console/warehouse">
        ← 返回仓储
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">仓库台账</h1>
      <p className="mt-1 text-sm text-slate-400">
        入库 / 出库 / 调整流水，出库与订单送达自动扣减都在这
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {board.warehouses.map((w) => {
          const items = board.items.filter((i) => i.warehouseId === w.id);
          const total = items.reduce((s, i) => s + i.quantity, 0);
          return (
            <section
              key={w.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-slate-200">{w.name}</h2>
                <span className="text-xs text-slate-500">
                  {items.length} 种货物 · 共 {total}
                </span>
              </div>
              {items.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">还没有库存条目。</p>
              ) : (
                <table className="mt-3 w-full text-left text-xs">
                  <thead className="text-slate-500">
                    <tr>
                      <th className="py-1.5 pr-3 font-normal">货物</th>
                      <th className="py-1.5 pr-3 font-normal">SKU</th>
                      <th className="py-1.5 text-right font-normal">余量</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr className="border-t border-slate-800" key={i.id}>
                        <td className="py-2 pr-3 text-slate-200">{i.name}</td>
                        <td className="py-2 pr-3 font-mono text-slate-500">{i.sku}</td>
                        <td
                          className={
                            i.quantity === 0
                              ? "py-2 text-right text-amber-300"
                              : "py-2 text-right text-slate-200"
                          }
                        >
                          {i.quantity} {i.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })}
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">库存流水（最近 50 条）</h2>
        </div>
        {board.movements.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">还没有流水。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="px-5 py-2 font-normal">时间</th>
                  <th className="px-3 py-2 font-normal">类型</th>
                  <th className="px-3 py-2 font-normal">货物</th>
                  <th className="px-3 py-2 text-right font-normal">数量</th>
                  <th className="px-3 py-2 font-normal">关联订单</th>
                  <th className="px-3 py-2 font-normal">原因</th>
                  <th className="px-3 py-2 font-normal">操作人</th>
                </tr>
              </thead>
              <tbody>
                {board.movements.map((m) => (
                  <tr className="border-t border-slate-800" key={m.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-500">
                      {formatDateTime(m.createdAt)}
                    </td>
                    <td className={`px-3 py-2.5 ${typeClass(m.type)}`}>
                      {TYPE_LABEL[m.type] ?? m.type}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {itemName.get(m.itemId) ?? m.itemId}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-200">
                      {signed(m.quantity)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-indigo-300">
                      {m.orderId ? (
                        <Link href={`/console/orders/${m.orderId}`}>{m.orderId.slice(0, 8)}…</Link>
                      ) : (
                        <span className="text-slate-700">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-400">{m.reason ?? "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400">{m.actor?.name ?? "系统"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
