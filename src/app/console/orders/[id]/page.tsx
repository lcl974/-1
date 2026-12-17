import Link from "next/link";
import { ctxFromUser } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import {
  canManageOrders,
  getOrderDetail,
  getStatusActionTargets,
} from "@/modules/orders/service";
import {
  activityTitle,
  isOrderStatus,
  STATUS_LABEL,
  transitionLabel,
} from "@/modules/orders/state-machine";
import { StatusBadge } from "@/modules/orders/ui/status-badge";
import { PriorityBadge } from "@/modules/orders/ui/priority-badge";
import { PRIORITY_LABEL, isOrderPriority } from "@/modules/orders/priority";
import { PaymentToggle } from "./payment-toggle";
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
  const ctx = ctxFromUser(user);
  const { id } = await params;

  let order;
  try {
    order = await getOrderDetail(ctx, id);
  } catch (error) {
    // 订单不存在、是别家公司的、或者是司机但没派给他：同一句提示，不泄露订单是否存在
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
  // 派单 / 改派统一去「派单」页做（那里可以多选订单）；详情页只展示派单结果 + 跳转链接
  const canAssign =
    canManage && (order.status === "created" || order.status === "assigned");

  // 和 Service 用同一个函数决定显示哪些按钮：页面少写一套权限判断
  const steps = getStatusActionTargets(ctx, order).map((to) => ({
    to,
    label: transitionLabel(order.status, to),
  }));

  const ended = order.status === "delivered" || order.status === "cancelled";
  // 超时：有要求送达时间、已经过了、还没到送达 / 取消
  // 服务端组件里直接读当前时间（不在渲染函数里调用 Date.now，避开 react-compiler 的纯函数检查）
  const now = new Date();
  const overdue = !ended && !!order.dueAt && order.dueAt.getTime() < now.getTime();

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
        <div className="flex items-center gap-2">
          {overdue && (
            <span className="rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-xs text-red-300">
              超时未送达
            </span>
          )}
          <PriorityBadge priority={order.priority} />
          <StatusBadge status={order.status} />
        </div>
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
          <Info
            label="优先级"
            value={
              <span className="inline-flex items-center gap-2">
                {isOrderPriority(order.priority) ? PRIORITY_LABEL[order.priority] : order.priority}
                <PriorityBadge priority={order.priority} />
              </span>
            }
          />
          <Info
            label="要求送达时间"
            value={
              order.dueAt ? (
                <>
                  {formatDateTime(order.dueAt)}
                  {overdue && (
                    <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] text-red-300">
                      已超时
                    </span>
                  )}
                </>
              ) : (
                "—"
              )
            }
          />
          <Info label="备注" value={order.remark ?? "—"} />
        </dl>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-300">派单信息</h2>
          {!order.driver && (
            <span className="text-xs text-slate-500">还未派单</span>
          )}
        </div>

        <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Info label="司机" value={order.driver?.name ?? "—"} />
          <Info
            label="车辆"
            value={
              order.vehicle
                ? `${order.vehicle.plateNo}${order.vehicle.vehicleType ? ` · ${order.vehicle.vehicleType}` : ""}`
                : "—"
            }
          />
          <Info
            label="派单时间"
            value={order.assignedAt ? formatDateTime(order.assignedAt) : "—"}
          />
          {order.deliveredAt && (
            <Info label="送达时间" value={formatDateTime(order.deliveredAt)} />
          )}
        </dl>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
          <span className="text-xs text-slate-500">收款</span>
          {canManage && (
            <PaymentToggle orderId={order.id} paid={order.paymentStatus === "paid"} />
          )}
          {order.paidAt && (
            <span className="text-xs text-slate-500">收款时间 {formatDateTime(order.paidAt)}</span>
          )}
        </div>

        {order.proofPhotoUrl && (
          <div className="mt-5 border-t border-slate-800 pt-4">
            <p className="text-xs font-medium text-slate-400">签收照片</p>
            {/* 普通 img 即可：照片存在本地 public/uploads，不经过 Next 图片优化 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="签收照片"
              className="mt-2 max-h-64 rounded-lg border border-slate-800 object-contain"
              src={order.proofPhotoUrl}
            />
          </div>
        )}

        {canAssign && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
            <Link
              className="rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-200 transition hover:border-indigo-400/60 hover:text-indigo-100"
              href={
                order.status === "assigned"
                  ? `/console/dispatch?tab=reassign&order=${order.id}`
                  : `/console/dispatch?order=${order.id}`
              }
            >
              {order.status === "assigned" ? "去派单页改派 →" : "去派单页派单 →"}
            </Link>
            <span className="text-xs text-slate-500">
              在「派单」页可以一次勾选多单，派给同一组司机和车辆
            </span>
          </div>
        )}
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
            {ended
              ? "订单已结束，没有可执行的操作。"
              : "当前身份只能查看，不能修改订单。"}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-sm font-medium text-slate-300">订单动态</h2>
        <ol className="mt-4 space-y-4">
          {order.activities.map((a) => {
            // 动态标题统一由状态机构造（activityTitle），页面只负责展示
            const title = activityTitle(a);
            const note = a.type === "created" || a.type === "assigned" ? null : a.note;

            return (
              <li key={a.id} className="relative border-l border-slate-800 pl-4">
                <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border border-slate-700 bg-slate-900" />
                <p className="text-sm text-slate-200">{title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDateTime(a.createdAt)}
                  {a.actor ? ` · ${a.actor.name}` : ""}
                </p>
                {note && <p className="mt-1 text-xs text-slate-400">备注：{note}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
