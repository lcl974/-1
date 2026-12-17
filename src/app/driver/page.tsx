import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { listOrders, getStatusActionTargets } from "@/modules/orders/service";
import { transitionLabel } from "@/modules/orders/state-machine";
import { ConnectivityBanner } from "./connectivity-banner";
import { DriverBoard, type DriverOrderCard } from "./driver-board";

export const dynamic = "force-dynamic";

// 司机端首页：只看派给自己的单，按「待处理 → 已派单 → 运输中」分组，大按钮推进。
// 数据范围由 Service 的 scopedDriverId 决定（ctx.role === "driver" → driverId = 自己）。
export default async function DriverPage() {
  const user = await requireUser();
  if (user.role !== "driver") redirect("/console");

  const ctx = ctxFromUser(user);
  // 司机单量不大：按状态各取第 1 页（每页 20），够司机用
  const [assigned, inTransit, loaded, arriving, delivered] = await Promise.all([
    listOrders(ctx, { status: "assigned", priority: "all", page: 1 }),
    listOrders(ctx, { status: "in_transit", priority: "all", page: 1 }),
    listOrders(ctx, { status: "loaded", priority: "all", page: 1 }),
    listOrders(ctx, { status: "arriving", priority: "all", page: 1 }),
    listOrders(ctx, { status: "delivered", priority: "all", page: 1 }),
  ]);

  const toCard = (
    o: (typeof assigned.items)[number],
  ): DriverOrderCard => ({
    id: o.id,
    orderNo: o.orderNo,
    customerName: o.customerName,
    cargoName: o.cargoName,
    originAddress: o.originAddress,
    destAddress: o.destAddress,
    status: o.status,
    driverName: user.name,
    plateNo: o.vehicle?.plateNo ?? null,
    proofPhotoUrl: o.proofPhotoUrl ?? null,
    steps: getStatusActionTargets(ctx, { status: o.status, driverId: user.id }).map((to) => ({
      to,
      label: transitionLabel(o.status, to),
    })),
  });

  return (
    <div>
      <ConnectivityBanner />
      <h1 className="text-xl font-semibold">我的订单</h1>
      <p className="mt-1 text-xs text-slate-400">
        {user.organization.name} · {user.name}
      </p>

      <DriverBoard
        groups={[
          { key: "assigned", title: "待出发", orders: assigned.items.map(toCard) },
          { key: "in_transit", title: "运输中", orders: inTransit.items.map(toCard) },
          { key: "loaded", title: "已装车", orders: loaded.items.map(toCard) },
          { key: "arriving", title: "到达卸货点", orders: arriving.items.map(toCard) },
          { key: "delivered", title: "已送达", orders: delivered.items.map(toCard) },
        ]}
      />
    </div>
  );
}
