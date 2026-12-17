import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/modules/iam/current-user";
import { canManageOrders } from "@/modules/orders/service";
import { listCustomersForSelect } from "@/modules/customer/service";
import { ctxFromUser } from "@/lib/ctx";
import { NewOrderForm } from "./new-order-form";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  const user = await requireUser();

  // 司机不能建单：直接送回列表
  if (!canManageOrders(user.role)) redirect("/console/orders");

  const customers = await listCustomersForSelect(ctxFromUser(user));

  return (
    <div className="mx-auto max-w-2xl">
      <Link className="text-sm text-slate-500 hover:text-slate-300" href="/console/orders">
        ← 返回订单列表
      </Link>

      <h1 className="mt-4 text-2xl font-semibold">新建订单</h1>
      <p className="mt-1 text-sm text-slate-400">
        创建后会进入详情页，可以开始运输、确认送达或取消订单。
      </p>

      <NewOrderForm customers={customers} />
    </div>
  );
}
