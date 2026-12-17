import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { canManageOrders, getDispatchBoard } from "@/modules/orders/service";
import { DispatchBoard, type DispatchOrderOption } from "./dispatch-board";

export const dynamic = "force-dynamic";

type Tab = "pending" | "reassign";

// 派单页：订单和车队在这里"见面"。
// 页面只负责取数 + 决定显示哪个页签；权限、校验、事务都在 Service / Repository。
export default async function DispatchPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; order?: string }>;
}) {
  const user = await requireUser();
  // 和车队页同一道门：司机不能进派单页，直接送回概览
  if (!canManageOrders(user.role)) redirect("/console");

  const ctx = ctxFromUser(user);
  const sp = await searchParams;
  const board = await getDispatchBoard(ctx);

  const toOption = (o: (typeof board.pending)[number]): DispatchOrderOption => ({
    id: o.id,
    orderNo: o.orderNo,
    customerName: o.customerName,
    cargoName: o.cargoName,
    originAddress: o.originAddress,
    destAddress: o.destAddress,
    amountCents: o.amountCents,
    driverName: o.driver?.name ?? null,
    plateNo: o.vehicle?.plateNo ?? null,
  });

  // 页签：默认「待派单」；从订单详情带 ?order= 过来时，自动跳到那一单所在的页签并预选
  let tab: Tab = sp.tab === "reassign" ? "reassign" : "pending";
  let initialOrderIds: string[] = [];
  if (sp.order) {
    if (board.assigned.some((o) => o.id === sp.order)) {
      tab = "reassign";
      initialOrderIds = [sp.order];
    } else if (board.pending.some((o) => o.id === sp.order)) {
      tab = "pending";
      initialOrderIds = [sp.order];
    }
  }

  const orders = (tab === "reassign" ? board.assigned : board.pending).map(toOption);

  const tabClass = (active: boolean) =>
    active
      ? "rounded-full border border-slate-500 bg-slate-800 px-3 py-1 text-xs text-slate-100"
      : "rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-400 hover:border-slate-600 hover:text-slate-200";

  return (
    <div className="mx-auto max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold">派单</h1>
        <p className="mt-1 text-sm text-slate-400">
          勾选订单，再选一组司机和车辆，一次派出去。只显示 {user.organization.name}{" "}
          自己的订单和运力。
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link className={tabClass(tab === "pending")} href="/console/dispatch">
          待派单 <span className="ml-1 opacity-70">{board.counts.pending}</span>
        </Link>
        <Link className={tabClass(tab === "reassign")} href="/console/dispatch?tab=reassign">
          改派 <span className="ml-1 opacity-70">{board.counts.reassign}</span>
        </Link>
      </div>

      <DispatchBoard
        key={tab}
        mode={tab}
        orders={orders}
        drivers={board.drivers.map((d) => ({ id: d.id, name: d.name }))}
        vehicles={board.vehicles.map((v) => ({
          id: v.id,
          plateNo: v.plateNo,
          vehicleType: v.vehicleType,
        }))}
        initialOrderIds={initialOrderIds}
      />
    </div>
  );
}
