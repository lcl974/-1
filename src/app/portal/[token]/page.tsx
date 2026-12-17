import { getPortalByToken } from "@/modules/customer/service";
import { formatDateTime, formatMoney } from "@/lib/format";
import { STATUS_LABEL, type OrderStatus } from "@/modules/orders/state-machine";

export const dynamic = "force-dynamic";

// 客户下单门户（分享链接，不需要登录）：
// 链接里的令牌对应一家客户，只能看到这家客户自己的订单。
export default async function PortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const portal = await getPortalByToken(token);

  if (!portal) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md items-center justify-center p-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center">
          <h1 className="text-lg font-semibold">链接无效或已关闭</h1>
          <p className="mt-2 text-sm text-slate-400">请联系你的物流服务商获取新的下单链接。</p>
        </div>
      </div>
    );
  }

  const { customer, orders } = portal;

  return (
    <div className="mx-auto min-h-screen max-w-3xl p-5 lg:p-8">
      <header className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-xs font-bold text-slate-950">
          运
        </span>
        <span className="font-semibold">
          运策 <span className="text-xs font-normal text-slate-500">客户下单门户</span>
        </span>
      </header>

      <h1 className="mt-8 text-2xl font-semibold">{customer.name}</h1>
      <p className="mt-1 text-sm text-slate-400">
        你好！这里是你的订单进度页，共 {orders.length} 单（最近 50 单）。
      </p>

      {orders.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-slate-800 p-10 text-center text-sm text-slate-500">
          还没有订单。下单请直接联系你的业务对接人，下单后会在这里看到进度。
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((o) => {
            const label =
              o.status in STATUS_LABEL ? STATUS_LABEL[o.status as OrderStatus] : o.status;
            return (
              <li key={o.id} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-400">{o.orderNo}</span>
                  <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-200">
                    {label}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-100">
                  {o.cargoName} · {formatMoney(o.amountCents)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {o.originAddress} → {o.destAddress}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  下单：{formatDateTime(o.createdAt)}
                  {o.deliveredAt ? ` · 送达：${formatDateTime(o.deliveredAt)}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
