"use client";

import { useActionState } from "react";
import { changeStatusAction, type OrderActionState } from "@/modules/orders/actions";

export type DriverOrderCard = {
  id: string;
  orderNo: string;
  customerName: string;
  cargoName: string;
  originAddress: string;
  destAddress: string;
  status: string;
  driverName: string | null;
  plateNo: string | null;
  steps: { to: string; label: string }[];
};

// 司机端卡片：大按钮，点一下就把订单推进到下一个状态。
// 规则（司机只能「开始运输 / 确认送达」）由 Service 的 getStatusActionTargets 决定，
// 这里只管把拿到的 steps 画成按钮。
function DriverOrderItem({ order }: { order: DriverOrderCard }) {
  const [state, formAction, pending] = useActionState<OrderActionState, FormData>(
    changeStatusAction,
    null,
  );

  return (
    <li className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-xs text-indigo-300">{order.orderNo}</p>
        <span className="shrink-0 text-xs text-slate-400">
          {order.plateNo ? `车牌 ${order.plateNo}` : ""}
        </span>
      </div>

      <p className="mt-2 text-base font-medium">{order.customerName}</p>
      <p className="mt-1 text-sm text-slate-400">{order.cargoName}</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        {order.originAddress} → {order.destAddress}
      </p>

      {order.steps.length > 0 && (
        <form action={formAction} className="mt-3 space-y-2">
          <input name="orderId" type="hidden" value={order.id} />
          {state?.error && (
            <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {state.error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {order.steps.map((step) => (
              <button
                key={step.to}
                className="flex-1 rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
                disabled={pending}
                name="to"
                type="submit"
                value={step.to}
              >
                {pending ? "处理中…" : step.label}
              </button>
            ))}
          </div>
        </form>
      )}
    </li>
  );
}

export function DriverBoard({
  groups,
}: {
  groups: { key: string; title: string; orders: DriverOrderCard[] }[];
}) {
  const empty = groups.every((g) => g.orders.length === 0);
  if (empty) {
    return (
      <p className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-500">
        现在没有派给你的订单。
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {groups.map(
        (g) =>
          g.orders.length > 0 && (
            <section key={g.key}>
              <h2 className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-300">
                {g.title}
                <span className="text-xs text-slate-500">{g.orders.length}</span>
              </h2>
              <ul className="space-y-3">
                {g.orders.map((o) => (
                  <DriverOrderItem key={o.id} order={o} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
