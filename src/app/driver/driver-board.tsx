"use client";

import { useActionState, useState, useTransition } from "react";
import { changeStatusAction, type OrderActionState } from "@/modules/orders/actions";
import { reportPositionAction, type FleetActionState } from "@/modules/fleet/actions";
import { uploadProofPhotoAction, type PhotoActionState } from "@/modules/orders/actions";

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
  proofPhotoUrl: string | null;
  steps: { to: string; label: string }[];
};

// 司机端卡片：大按钮，点一下就把订单推进到下一个状态。
// 规则（司机只能按状态机往下走）由 Service 的 getStatusActionTargets 决定，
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

      {order.proofPhotoUrl && (
        <p className="mt-2 text-xs text-emerald-300">
          已存签收照片 ·{" "}
          <a
            className="text-indigo-300 underline hover:text-indigo-200"
            href={order.proofPhotoUrl}
            rel="noreferrer"
            target="_blank"
          >
            查看
          </a>
        </p>
      )}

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

      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800 pt-3">
        <PhotoUpload orderId={order.id} hasPhoto={!!order.proofPhotoUrl} />
        <ReportPosition orderId={order.id} />
      </div>
    </li>
  );
}

// 拍照签收：选一张照片 → 提交给 uploadProofPhotoAction
function PhotoUpload({ orderId, hasPhoto }: { orderId: string; hasPhoto: boolean }) {
  const [state, formAction, pending] = useActionState<PhotoActionState, FormData>(
    uploadProofPhotoAction,
    null,
  );

  return (
    <form action={formAction} className="flex flex-1 flex-wrap items-center gap-2">
      <input name="orderId" type="hidden" value={orderId} />
      <input
        accept="image/jpeg,image/png,image/webp"
        className="min-w-0 flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-400 file:mr-2 file:border-0 file:bg-transparent file:text-xs file:text-slate-300"
        name="photo"
        type="file"
      />
      <button
        className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "上传中…" : hasPhoto ? "换照片" : "上传签收照"}
      </button>
      {state && "error" in state && (
        <p className="w-full text-xs text-red-300">{state.error}</p>
      )}
      {state && "ok" in state && <p className="w-full text-xs text-emerald-300">{state.ok}</p>}
    </form>
  );
}

// 记录位置：拿浏览器 Geolocation → 交给 reportPositionAction
function ReportPosition({ orderId }: { orderId: string }) {
  const [state, setState] = useState<FleetActionState>(null);
  const [pending, startTransition] = useTransition();

  const report = () => {
    if (!navigator.geolocation) {
      setState({ error: "这个浏览器不支持定位" });
      return;
    }
    setState(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const formData = new FormData();
        formData.set("orderId", orderId);
        formData.set("latitude", String(pos.coords.latitude));
        formData.set("longitude", String(pos.coords.longitude));
        formData.set("accuracy", String(Math.round(pos.coords.accuracy)));
        startTransition(async () => {
          setState(await reportPositionAction(null, formData));
        });
      },
      () => {
        setState({ error: "拿不到位置，请允许定位权限" });
      },
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-1">
      <button
        className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        onClick={report}
        type="button"
      >
        {pending ? "定位中…" : "📍 记录位置"}
      </button>
      {state && "error" in state && <p className="text-xs text-red-300">{state.error}</p>}
      {state && "ok" in state && <p className="text-xs text-emerald-300">{state.ok}</p>}
    </div>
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
