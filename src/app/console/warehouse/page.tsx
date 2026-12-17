import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManageWarehouse, getWarehouseBoard } from "@/modules/warehouse/service";
import { ItemForm, StockForms, WarehouseForm } from "./warehouse-forms";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  in: "入库",
  out: "出库",
  adjust: "调整",
};

export default async function WarehousePage() {
  const user = await requireUser();
  if (!canManageWarehouse(user.role)) redirect("/console");

  const { warehouses, items, movements, orders } = await getWarehouseBoard(ctxFromUser(user));

  const totalQty = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold">仓储</h1>
        <p className="mt-1 text-sm text-slate-400">
          {warehouses.length} 个仓库 · {items.length} 种货物 · 总库存 {totalQty} 件 · 只显示{" "}
          {user.organization.name} 自己的仓库和库存
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <WarehouseForm />
        <ItemForm warehouses={warehouses.map((w) => ({ id: w.id, name: w.name }))} />
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">仓库</h2>
          <span className="text-xs text-slate-500">共 {warehouses.length} 个</span>
        </div>
        {warehouses.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">还没有仓库，先在上面添加一个。</p>
        ) : (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {warehouses.map((w) => (
              <div
                className="rounded-xl border border-slate-800 bg-slate-900/40 p-4"
                key={w.id}
              >
                <p className="text-sm font-medium text-slate-100">{w.name}</p>
                <p className="mt-1 text-xs text-slate-500">{w.address ?? "（没有填地址）"}</p>
                <p className="mt-3 text-xs text-slate-400">
                  货物 {w._count.items} 种
                  {w.isActive ? "" : " · 已停用"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">库存</h2>
          <span className="text-xs text-slate-500">共 {items.length} 种货物</span>
        </div>
        {items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">还没有货物，先在上面「添加货物」。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-900/60 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-normal">仓库</th>
                  <th className="px-4 py-3 font-normal">编码</th>
                  <th className="px-4 py-3 font-normal">货物</th>
                  <th className="px-4 py-3 font-normal">单位</th>
                  <th className="px-4 py-3 text-right font-normal">余量</th>
                  <th className="px-4 py-3 font-normal">更新时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {items.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 text-slate-300">{i.warehouse.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-indigo-300">{i.sku}</td>
                    <td className="px-4 py-3 text-slate-100">{i.name}</td>
                    <td className="px-4 py-3 text-slate-400">{i.unit}</td>
                    <td
                      className={
                        "px-4 py-3 text-right font-semibold " +
                        (i.quantity === 0 ? "text-amber-300" : "text-slate-100")
                      }
                    >
                      {i.quantity}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(i.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6">
        <StockForms
          items={items.map((i) => ({
            id: i.id,
            sku: i.sku,
            name: i.name,
            unit: i.unit,
            quantity: i.quantity,
          }))}
          orders={orders}
        />
      </section>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">最近流水</h2>
          <span className="text-xs text-slate-500">最近 {movements.length} 条</span>
        </div>
        {movements.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">还没有库存变动，入库 / 出库 / 调整后会出现。</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {movements.map((m) => (
              <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 text-xs" key={m.id}>
                <span
                  className={
                    "w-10 rounded px-1.5 py-0.5 text-center " +
                    (m.type === "in"
                      ? "bg-emerald-500/10 text-emerald-300"
                      : m.type === "out"
                        ? "bg-amber-500/10 text-amber-300"
                        : "bg-slate-700/40 text-slate-300")
                  }
                >
                  {TYPE_LABEL[m.type] ?? m.type}
                </span>
                <span className="font-mono text-slate-400">{m.item.sku}</span>
                <span className="text-slate-200">{m.item.name}</span>
                <span className="text-slate-500">@ {m.warehouse.name}</span>
                <span
                  className={
                    "font-semibold " + (m.quantity >= 0 ? "text-emerald-300" : "text-amber-300")
                  }
                >
                  {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                  {m.item.unit}
                </span>
                {m.reason && <span className="text-slate-500">· {m.reason}</span>}
                {m.actor && <span className="text-slate-600">by {m.actor.name}</span>}
                <span className="ml-auto text-slate-600">{formatDateTime(m.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
