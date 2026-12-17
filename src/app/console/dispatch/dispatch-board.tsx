"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { formatMoney } from "@/lib/format";
import { dispatchOrdersAction, type DispatchActionState } from "@/modules/orders/actions";

export type DispatchRecommendation = {
  driverId: string;
  score: number;
  distanceKm: number | null;
  reasons: string[];
};

export type DispatchOrderOption = {
  id: string;
  orderNo: string;
  customerName: string;
  cargoName: string;
  originAddress: string;
  destAddress: string;
  amountCents: number | null;
  driverName: string | null;
  plateNo: string | null;
  cargoWeightKg: number | null;
  recommendations: DispatchRecommendation[];
};

type DriverOption = { id: string; name: string };
type VehicleOption = { id: string; plateNo: string; vehicleType: string | null };
type CandidateOption = { id: string; name: string; activeOrders: number; hasPosition: boolean };

// 派单工作台（客户端表单）：勾选订单 + 选司机/车辆 → 提交给 dispatchOrdersAction。
// 只有老板 / 调度能看到（页面层先判断，Action 和 Service 还会再拦）。
export function DispatchBoard({
  mode,
  orders,
  drivers,
  vehicles,
  candidates,
  initialOrderIds,
}: {
  mode: "pending" | "reassign";
  orders: DispatchOrderOption[];
  drivers: DriverOption[];
  vehicles: VehicleOption[];
  candidates: CandidateOption[];
  initialOrderIds: string[];
}) {
  // 选中的订单 id 存在浏览器内存里；每个勾选框都是一个 name="orderIds" 的字段，
  // 提交时 Service 用 formData.getAll("orderIds") 拿到所有勾选的 id
  const [selected, setSelected] = useState<string[]>(initialOrderIds);
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [state, setState] = useState<DispatchActionState>(null);
  const [pending, startTransition] = useTransition();

  // 没用 <form action> 是因为 React 19 会在 action 结束后自动重置整个表单，
  // 校验失败时用户刚选好的司机和车辆会被清掉。这里自己接提交：调 Server Action，
  // 成功才清空勾选（司机、车辆保留，方便接着给同一组运力派下一批）。
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await dispatchOrdersAction(state, formData);
      if (result && "ok" in result) setSelected([]);
      setState(result);
    });
  };

  // 推荐司机：选中一单时，按这一单的排序把司机列出来，点一下名字就能选中
  const selectedOrder = orders.find((o) => selected.includes(o.id)) ?? null;
  const topRecs = selectedOrder?.recommendations ?? [];
  const candidateById = new Map(candidates.map((c) => [c.id, c]));

  const allChecked = orders.length > 0 && selected.length === orders.length;
  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAll = () => setSelected(allChecked ? [] : orders.map((o) => o.id));

  const ready = drivers.length > 0 && vehicles.length > 0;
  const isReassign = mode === "reassign";
  const selectClass =
    "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-50";

  if (orders.length === 0) {
    return (
      <div className="mt-6 space-y-3">
        {state && "ok" in state && (
          <p className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {state.ok}
          </p>
        )}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-500">
          {isReassign ? (
            "没有「已派单」的订单可以改派。"
          ) : (
            <>
              没有待派单的订单。
              <Link className="ml-1 text-indigo-300 hover:text-indigo-200" href="/console/orders/new">
                去新建订单 →
              </Link>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
      onSubmit={handleSubmit}
    >
      <section className="rounded-2xl border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div>
            <h2 className="text-sm font-medium text-slate-300">第一步 · 选订单（可多选）</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isReassign
                ? "已派单的订单可以一起改派给另一组司机 / 车辆"
                : "待处理的订单可以一起派给同一组司机 / 车辆"}
            </p>
          </div>
          <button
            className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            onClick={toggleAll}
            type="button"
          >
            {allChecked ? "取消全选" : "全选"}
          </button>
        </div>

        <ul className="divide-y divide-slate-800">
          {orders.map((o) => {
            const checked = selected.includes(o.id);
            return (
              <li key={o.id} className={checked ? "bg-indigo-500/5" : undefined}>
                <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-900/40">
                  <input
                    checked={checked}
                    className="mt-1 h-4 w-4 shrink-0 accent-indigo-500"
                    name="orderIds"
                    onChange={() => toggle(o.id)}
                    type="checkbox"
                    value={o.id}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-mono text-xs text-indigo-300">{o.orderNo}</span>
                      <span className="text-sm text-slate-100">{o.customerName}</span>
                      <span className="text-xs text-slate-400">{o.cargoName}</span>
                      <span className="ml-auto text-xs text-slate-300">
                        {formatMoney(o.amountCents)}
                      </span>
                    </span>
                    <span
                      className="mt-1 block truncate text-xs text-slate-500"
                      title={`${o.originAddress} → ${o.destAddress}`}
                    >
                      {o.originAddress} → {o.destAddress}
                    </span>
                    {isReassign && (
                      <span className="mt-1 block text-xs text-slate-400">
                        现在：{o.driverName ?? "—"} · {o.plateNo ?? "—"}
                      </span>
                    )}
                    {o.recommendations.length > 0 && (
                      <span className="mt-1 block text-xs text-indigo-300/80">
                        推荐：{o.recommendations[0].driverId && (candidateById.get(o.recommendations[0].driverId)?.name ?? "—")}
                        {o.recommendations[0].distanceKm != null
                          ? `（${o.recommendations[0].distanceKm}km）`
                          : ""}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-slate-800 px-4 py-2.5 text-xs text-slate-500">
          已选 <span className="text-slate-200">{selected.length}</span> 单
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 p-4">
        <h2 className="text-sm font-medium text-slate-300">第二步 · 派给谁</h2>

        {!ready ? (
          <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs leading-relaxed text-amber-200/80">
            还没法派单：
            {drivers.length === 0 && "还没有司机账号"}
            {drivers.length === 0 && vehicles.length === 0 && "、"}
            {vehicles.length === 0 && "车队里还没有在用的车辆"}。
            <Link className="ml-1 text-indigo-300 hover:text-indigo-200" href="/console/fleet">
              去「车队」添加 →
            </Link>
          </div>
        ) : (
          <>
            {selectedOrder && topRecs.length > 0 && (
              <div className="mt-3 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-2.5">
                <p className="text-xs font-medium text-indigo-200">
                  推荐司机 · {selectedOrder.orderNo.slice(-4)} 单
                </p>
                <ul className="mt-2 space-y-1.5">
                  {topRecs.map((r, idx) => {
                    const c = candidateById.get(r.driverId);
                    if (!c) return null;
                    const active = driverId === r.driverId;
                    return (
                      <li key={r.driverId}>
                        <button
                          className={
                            "w-full rounded-md border px-2 py-1.5 text-left text-xs transition " +
                            (active
                              ? "border-indigo-400 bg-indigo-500/20 text-indigo-100"
                              : "border-slate-800 bg-slate-950/40 text-slate-300 hover:border-slate-600")
                          }
                          onClick={() => setDriverId(r.driverId)}
                          type="button"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-medium">
                              {idx + 1}. {c.name}
                              {c.hasPosition ? "" : "（无位置）"}
                            </span>
                            <span className="text-slate-400">
                              {r.distanceKm != null ? `${r.distanceKm}km · ` : ""}
                              {r.score} 分
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                            {r.reasons.join(" · ")}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  按订单起点到司机最新上报位置的距离、车辆载重、手上在途单数粗略打分，仅供参考。
                </p>
              </div>
            )}

            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-xs text-slate-500">司机</span>
                <select
                  className={selectClass}
                  name="driverId"
                  onChange={(e) => setDriverId(e.target.value)}
                  value={driverId}
                >
                  <option disabled value="">
                    请选择司机
                  </option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs text-slate-500">车辆</span>
                <select
                  className={selectClass}
                  name="vehicleId"
                  onChange={(e) => setVehicleId(e.target.value)}
                  value={vehicleId}
                >
                  <option disabled value="">
                    请选择车辆
                  </option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plateNo}
                      {v.vehicleType ? `（${v.vehicleType}）` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              {isReassign
                ? "选中的订单会一起改派给这一组，状态仍是「已派单」。"
                : "选中的订单都会派给这一组司机和车辆。"}
              只列出本公司在用的司机和车辆，提交后 Service 还会再查一遍。
            </p>

            {state && "error" in state && (
              <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {state.error}
              </p>
            )}
            {state && "ok" in state && !pending && (
              <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {state.ok}
              </p>
            )}

            <button
              className="mt-4 w-full rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
              disabled={pending}
              type="submit"
            >
              {pending
                ? "正在处理…"
                : isReassign
                  ? `确认改派（${selected.length} 单）`
                  : `确认派单（${selected.length} 单）`}
            </button>
          </>
        )}
      </section>
    </form>
  );
}
