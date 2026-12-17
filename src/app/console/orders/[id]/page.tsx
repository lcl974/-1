import Link from "next/link";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManageOrders, getOrderDetail } from "@/modules/orders/service";
import {
  isOrderStatus,
  nextStatuses,
  STATUS_LABEL,
  transitionLabel,
} from "@/modules/orders/state-machine";
import { StatusBadge } from "@/modules/orders/ui/status-badge";
import { StatusActions } from "./status-actions";

export const dynamic = "force-dynamic";

function statusText(status: string): string {
  return isOrderStatus(status) ? STATUS_LABEL[status] : status;
}

function Info({
  label,
  value,
  wide,
}: {
  label: string;
  value: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-200">{value}</dd>
    </div>
  );
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  let order;
  try {
    order = await getOrderDetail(ctxFromUser(user), id);
  } catch (error) {
    // 订单不存在，或者是别家公司的订单：同一句提示，不泄露"这个 id 存在"
    if (error instanceof AppError) {
      return (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-sm text-slate-300">{error.message}</p>
          <Link
            className="mt-4 inline-block text-sm text-indigo-300 hover:text-indigo-200"
            href="/console/orders"
          >
            ← 回订单列表
          </Link>
        </div>
      );
    }
    throw error;
  }

  const canManage = canManageOrders(user.role);
  const steps = canManage
    ? nextStatuses(order.status).map((to) => ({
        to,
        label: transitionLabel(order.status, to),
      }))
    : [];

  return (
    <div className="mx-auto max-w-3xl">
      <Link className="text-sm text-slate-500 hover:text-slate-300" href="/console/orders">
        ← 返回订单列表
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-semibold">{order.orderNo}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {order.customerName} · 创建于 {formatDateTime(order.createdAt)}
            {order.createdBy ? ` · 由 ${order.createdBy.name} 创建` : ""}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-sm font-medium text-slate-300">订单信息</h2>
        <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Info label="客户" value={order.customerName} />
          <Info label="客户电话" value={order.customerPhone ?? "—"} />
          <Info label="货物" value={order.cargoName} />
          <Info
            label="重量"
            value={order.cargoWeightKg != null ? `${order.cargoWeightKg} 公斤` : "—"}
          />
          <Info label="起点" value={order.originAddress} />
          <Info label="终点" value={order.destAddress} />
          <Info label="运费" value={formatMoney(order.amountCents)} />
          <Info label="备注" value={order.remark ?? "—"} />
        </dl>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-300">推进订单</h2>
          <span className="text-xs text-slate-500">当前：{statusText(order.status)}</span>
        </div>

        {steps.length > 0 ? (
          <StatusActions orderId={order.id} steps={steps} />
        ) : (
          <p className="mt-3 text-sm text-slate-500">
            {canManage ? "订单已结束，没有可执行的操作。" : "当前身份为司机，只能查看，不能修改订单。"}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-sm font-medium text-slate-300">订单动态</h2>
        <ol className="mt-4 space-y-4">
          {order.activities.map((a) => (
            <li key={a.id} className="relative border-l border-slate-800 pl-4">
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border border-slate-700 bg-slate-900" />
              <p className="text-sm text-slate-200">
                {a.type === "created" ? (
                  "创建了订单"
                ) : (
                  <>
                    {a.fromStatus ? `「${statusText(a.fromStatus)}」 → ` : ""}
                    {a.toStatus ? `「${statusText(a.toStatus)}」` : "更新了订单"}
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDateTime(a.createdAt)}
                {a.actor ? ` · ${a.actor.name}` : ""}
              </p>
              {a.note && <p className="mt-1 text-xs text-slate-400">备注：{a.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
