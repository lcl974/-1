"use client";

import { useActionState } from "react";
import { changeStatusAction, type OrderActionState } from "@/modules/orders/actions";

type Step = { to: string; label: string };

// 推进订单的按钮：每个按钮带一个 name="to" value="目标状态"
// 点哪个按钮，提交给服务器的表单里 to 就是哪个值
export function StatusActions({ orderId, steps }: { orderId: string; steps: Step[] }) {
  const [state, formAction, pending] = useActionState<OrderActionState, FormData>(
    changeStatusAction,
    null,
  );

  return (
    <form action={formAction} className="mt-4 space-y-4">
      <input name="orderId" type="hidden" value={orderId} />

      <label className="block">
        <span className="mb-1.5 block text-xs text-slate-400">
          备注（选填，会记在订单动态里）
        </span>
        <input
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
          name="note"
          placeholder="例如：客户要求下午 3 点前送到"
        />
      </label>

      {state?.error && (
        <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {steps.map((step) => {
          const danger = step.to === "cancelled";
          return (
            <button
              key={step.to}
              className={
                danger
                  ? "rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-50"
                  : "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
              }
              disabled={pending}
              name="to"
              type="submit"
              value={step.to}
            >
              {pending ? "处理中…" : step.label}
            </button>
          );
        })}
      </div>
    </form>
  );
}
