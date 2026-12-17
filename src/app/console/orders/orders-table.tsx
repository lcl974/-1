"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cancelOrdersAction, type CancelActionState } from "@/modules/orders/actions";
import { CANCELLABLE_STATUSES } from "@/modules/orders/state-machine";
import { StatusBadge } from "@/modules/orders/ui/status-badge";
import { PriorityBadge } from "@/modules/orders/ui/priority-badge";
import { CANCEL_REASONS } from "@/modules/orders/schema";

export type OrderRow = {
  id: string;
  orderNo: string;
  customerName: string;
  cargoName: string;
  originAddress: string;
  destAddress: string;
  amountCents: number | null;
  status: string;
  paymentStatus: string;
  priority: string;
  createdAt: Date;
};

// 能取消的状态直接从状态机来（"已送达""已取消"不能再取消）：
// 这里只是让勾选框显示可选 / 不可选，真正的拦截在 Service。
const CANCELLABLE: string[] = [...CANCELLABLE_STATUSES];

export function OrdersTable({
  items,
  canManage,
}: {
  items: OrderRow[];
  canManage: boolean;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<CancelActionState>(null);
  const [pending, startTransition] = useTransition();

  const selectableIds = items.filter((o) => CANCELLABLE.includes(o.status)).map((o) => o.id);
  const allChecked =
    selectableIds.length > 0 && selectableIds.every((id) => selected.includes(id));

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAll = () => setSelected(allChecked ? [] : selectableIds);

  // 同派单页：不用 <form action>（React 19 会在 action 后重置表单），自己接 onSubmit，
  // 成功才清空勾选；失败保留勾选，方便改正。
  const handleCancel = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData();
    for (const id of selected) formData.append("orderIds", id);
    if (reason) formData.append("reason", reason);
    startTransition(async () => {
      const result = await cancelOrdersAction(state, formData);
      if (result && "ok" in result) {
        setSelected([]);
        setReason("");
      }
      setState(result);
    });
  };

  return (
    <form onSubmit={handleCancel}>
      {canManage && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">
              已选 <span className="text-slate-200">{selected.length}</span> 单
            </span>
            <button
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:border-slate-500 hover:text-white"
              onClick={toggleAll}
              type="button"
            >
              {allChecked ? "取消全选" : "全选可取消"}
            </button>
            {state && "ok" in state && (
              <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                {state.ok}
              </span>
            )}
            {state && "error" in state && (
              <span className="rounded-lg border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-red-300">
                {state.error}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="取消原因"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs outline-none focus:border-indigo-500"
              onChange={(e) => setReason(e.target.value)}
              value={reason}
            >
              <option value="">取消原因（选填）</option>
              {CANCEL_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
              disabled={pending}
              type="submit"
            >
              {pending ? "正在取消…" : `取消选中订单（${selected.length} 单）`}
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full min-w-[540px] table-fixed text-left text-sm">
          <thead className="bg-slate-900/60 text-xs text-slate-400">
            <tr>
              {canManage && <th className="w-[34px] px-2 py-3 font-normal" />}
              <th className="w-[132px] px-2 py-3 font-normal">订单号 / 创建时间</th>
              <th className="w-[88px] px-2 py-3 font-normal">客户</th>
              <th className="w-[96px] px-2 py-3 font-normal">货物</th>
              <th className="px-2 py-3 font-normal">路线</th>
              <th className="w-[78px] px-2 py-3 font-normal">运费</th>
              <th className="w-[72px] px-2 py-3 font-normal">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {items.map((o) => {
              const cancellable = CANCELLABLE.includes(o.status);
              const checked = selected.includes(o.id);
              return (
                <tr key={o.id} className={checked ? "bg-indigo-500/5" : "hover:bg-slate-900/40"}>
                  {canManage && (
                    <td className="px-2 py-2.5">
                      {cancellable && (
                        <input
                          aria-label={`选择 ${o.orderNo}`}
                          checked={checked}
                          className="h-4 w-4 accent-indigo-500"
                          name="orderIds"
                          onChange={() => toggle(o.id)}
                          type="checkbox"
                          value={o.id}
                        />
                      )}
                    </td>
                  )}
                  <td className="px-2 py-2.5">
                    <Link
                      className="block truncate font-mono text-xs text-indigo-300 hover:text-indigo-200"
                      href={`/console/orders/${o.id}`}
                    >
                      {o.orderNo}
                    </Link>
                    <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                      {formatDateTime(o.createdAt)}
                      <PriorityBadge priority={o.priority} />
                    </span>
                  </td>
                  <td className="truncate px-2 py-2.5" title={o.customerName}>
                    {o.customerName}
                  </td>
                  <td className="truncate px-2 py-2.5 text-slate-300" title={o.cargoName}>
                    {o.cargoName}
                  </td>
                  <td
                    className="truncate px-2 py-2.5 text-xs text-slate-400"
                    title={`${o.originAddress} → ${o.destAddress}`}
                  >
                    {o.originAddress} → {o.destAddress}
                  </td>
                  <td className="truncate px-2 py-2.5 text-slate-300" title={formatMoney(o.amountCents)}>
                    {formatMoney(o.amountCents)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5">
                    <StatusBadge status={o.status} />
                    {o.paymentStatus === "paid" ? (
                      <span className="ml-1 rounded bg-emerald-500/10 px-1 py-0.5 text-[10px] text-emerald-300">
                        已收
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </form>
  );
}
