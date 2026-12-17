import Link from "next/link";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { listOrdersQuerySchema } from "@/modules/orders/schema";
import { canManageOrders, listOrders } from "@/modules/orders/service";
import {
  ORDER_STATUSES,
  STATUS_LABEL,
  type OrderStatus,
} from "@/modules/orders/state-machine";
import { StatusBadge } from "@/modules/orders/ui/status-badge";

export const dynamic = "force-dynamic";

type StatusFilter = "all" | OrderStatus;

const TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "全部" },
  ...ORDER_STATUSES.map((s) => ({ value: s as StatusFilter, label: STATUS_LABEL[s] })),
];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; q?: string; customer?: string }>;
}) {
  const user = await requireUser();
  const ctx = ctxFromUser(user);

  // 网址参数不可信，过一遍 Zod 兜底：乱填就回到"全部 / 第 1 页"
  const sp = await searchParams;
  const query = listOrdersQuerySchema.parse({
    status: sp.status,
    page: sp.page,
    q: sp.q,
    customer: sp.customer,
  });

  let page = query.page;
  let result = await listOrders(ctx, {
    status: query.status,
    q: query.q,
    customer: query.customer,
    page,
  });

  // 页码超过总页数（比如手改网址成 ?page=99）就回到最后一页
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  if (page > totalPages) {
    page = totalPages;
    result = await listOrders(ctx, {
      status: query.status,
      q: query.q,
      customer: query.customer,
      page,
    });
  }

  const { items, total, pageSize } = result;
  const canManage = canManageOrders(user.role);

  // 这个页面所有链接（页签 / 翻页 / 清空搜索）统一用这个函数拼网址：
  // 改一个条件时，其他条件自动保留，不会"点个页签搜索词就没了"
  const buildHref = (patch: { status?: string; page?: number; q?: string; customer?: string }) => {
    const merged = {
      status: patch.status ?? query.status,
      page: patch.page ?? 1,
      q: patch.q ?? query.q,
      customer: patch.customer ?? query.customer,
    };
    const search = new URLSearchParams();
    if (merged.status !== "all") search.set("status", merged.status);
    if (merged.q) search.set("q", merged.q);
    if (merged.customer) search.set("customer", merged.customer);
    if (merged.page > 1) search.set("page", String(merged.page));
    const qs = search.toString();
    return qs ? `/console/orders?${qs}` : "/console/orders";
  };

  const hasFilter = query.q !== "" || query.customer !== "";

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">订单</h1>
          <p className="mt-1 text-sm text-slate-400">
            {user.role === "driver"
              ? `共 ${total} 单 · 只显示派给你的订单`
              : `共 ${total} 单 · 只显示 ${user.organization.name} 自己的订单`}
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <Link
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
              href="/console/dispatch"
            >
              去派单
            </Link>
            <Link
              className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white"
              href="/console/orders/new"
            >
              + 新建订单
            </Link>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const active = query.status === tab.value;
          return (
            <Link
              key={tab.value}
              className={
                active
                  ? "rounded-full border border-slate-500 bg-slate-800 px-3 py-1 text-xs text-slate-100"
                  : "rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-400 hover:border-slate-600 hover:text-slate-200"
              }
              href={buildHref({ status: tab.value })}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <form className="mt-4 flex flex-wrap items-center gap-2" method="get">
        <input
          className="w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
          defaultValue={query.q}
          name="q"
          placeholder="搜索单号 / 客户 / 货物"
          type="search"
        />
        <input
          className="w-40 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
          defaultValue={query.customer}
          name="customer"
          placeholder="按客户筛选（全名）"
          type="search"
        />
        <input name="status" type="hidden" value={query.status} />
        <button
          className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white"
          type="submit"
        >
          搜索
        </button>
        {hasFilter && (
          <Link
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
            href={buildHref({ q: "", customer: "" })}
          >
            清空筛选
          </Link>
        )}
      </form>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {hasFilter ? (
              <>没有找到符合条件的订单。</>
            ) : query.status === "all" ? (
              <>
                还没有订单。
                {canManage && (
                  <Link
                    className="ml-1 text-indigo-300 hover:text-indigo-200"
                    href="/console/orders/new"
                  >
                    创建第一单 →
                  </Link>
                )}
              </>
            ) : (
              <>没有「{STATUS_LABEL[query.status]}」状态的订单。</>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[540px] table-fixed text-left text-sm">
            <thead className="bg-slate-900/60 text-xs text-slate-400">
              <tr>
                <th className="w-[132px] px-2 py-3 font-normal">订单号 / 创建时间</th>
                <th className="w-[88px] px-2 py-3 font-normal">客户</th>
                <th className="w-[96px] px-2 py-3 font-normal">货物</th>
                <th className="px-2 py-3 font-normal">路线</th>
                <th className="w-[78px] px-2 py-3 font-normal">运费</th>
                <th className="w-[72px] px-2 py-3 font-normal">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {items.map((o) => (
                <tr key={o.id} className="hover:bg-slate-900/40">
                  <td className="px-2 py-2.5">
                    <Link
                      className="block truncate font-mono text-xs text-indigo-300 hover:text-indigo-200"
                      href={`/console/orders/${o.id}`}
                    >
                      {o.orderNo}
                    </Link>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      {formatDateTime(o.createdAt)}
                    </span>
                  </td>
                  <td className="truncate px-2 py-2.5" title={o.customerName}>
                    {o.customerName}
                  </td>
                  <td className="truncate px-2 py-2.5 text-slate-300" title={o.cargoName}>
                    {o.cargoName}
                  </td>
                  <td
                    className="truncate px-2 py-2.5 text-xs text-slate-400"
                    title={`${o.originAddress} → ${o.destAddress}`}
                  >
                    {o.originAddress} → {o.destAddress}
                  </td>
                  <td className="truncate px-2 py-2.5 text-slate-300" title={formatMoney(o.amountCents)}>
                    {formatMoney(o.amountCents)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5">
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
          <span>
            第 {page} / {totalPages} 页 · 每页 {pageSize} 条
          </span>
          <div className="flex gap-2">
            <PageLink
              disabled={page <= 1}
              label="← 上一页"
              href={buildHref({ page: page - 1 })}
            />
            <PageLink
              disabled={page >= totalPages}
              label="下一页 →"
              href={buildHref({ page: page + 1 })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PageLink({
  disabled,
  label,
  href,
}: {
  disabled: boolean;
  label: string;
  href: string;
}) {
  if (disabled) {
    return (
      <span className="rounded-lg border border-slate-800 px-3 py-1.5 text-slate-600">{label}</span>
    );
  }
  return (
    <Link
      className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
      href={href}
    >
      {label}
    </Link>
  );
}
