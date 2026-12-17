"use client";

import { useActionState } from "react";
import { setOrderPaidAction, type PaymentActionState } from "@/modules/orders/actions";

// 订单详情页的「收款标记」按钮：送达 ≠ 已收款，单独登记。
export function PaymentToggle({
  orderId,
  paid,
}: {
  orderId: string;
  paid: boolean;
}) {
  const [state, formAction, pending] = useActionState<PaymentActionState, FormData>(
    setOrderPaidAction,
    null,
  );
  return (
    <form action={formAction} className="inline-flex flex-col items-start gap-1">
      <input name="orderId" type="hidden" value={orderId} />
      <input name="paid" type="hidden" value={paid ? "false" : "true"} />
      <button
        className={
          paid
            ? "rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 hover:border-emerald-400/60"
            : "rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 hover:border-amber-400/60"
        }
        disabled={pending}
        type="submit"
      >
        {pending ? "正在保存…" : paid ? "已收款 · 点这里改成未收款" : "未收款 · 点这里登记已收款"}
      </button>
      {state && "error" in state && <span className="text-xs text-red-300">{state.error}</span>}
    </form>
  );
}
