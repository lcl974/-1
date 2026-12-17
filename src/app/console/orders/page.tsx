import Link from "next/link";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { listOrdersQuerySchema } from "@/modules/orders/schema";
import { canManageOrders, listOrders } from "@/modules/orders/service";
import {
  ORDER_STATUSES,
  STATUS_LABEL,
  type OrderStatus,
} from "@/modules/orders/state-machine";
import { PRIORITY_LABEL } from "@/modules/orders/priority";
import { OrdersTable } from "./orders-table";

export const dynamic = "force-dynamic";

type StatusFilter = "all" | OrderStatus;

const TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "全部" },
  ...ORDER_STATUSES.map((s) => ({ value: s as StatusFilter, label: STATUS_LABEL[s] })),
];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    page?: string;
    q?: string;
    customer?: string;
    priority?: string;
  }>;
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
    priority: sp.priority,
  });

  let page = query.page;
  let result = await listOrders(ctx, {
    status: query.status,
    q: query.q,
    customer: query.customer,
    priority: query.priority,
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
      priority: query.priority,
      page,
    });
  }

  const { items, total, pageSize } = result;
  const canManage = canManageOrders(user.role);

  // 这个页面所有链接（页签 / 翻页 / 清空搜索）统一用这个函数拼网址：
  // 改一个条件时，其他条件自动保留，不会"点个页签搜索词就没了"
  const buildHref = (patch: {
    status?: string;
    page?: number;
    q?: string;
    customer?: string;
    priority?: string;
  }) => {
    const merged = {
      status: patch.status ?? query.status,
      page: patch.page ?? 1,
      q: patch.q ?? query.q,
      customer: patch.customer ?? query.customer,
      priority: patch.priority ?? query.priority,
    };
    const search = new URLSearchParams();
    if (merged.status !== "all") search.set("status", merged.status);
    if (merged.q) search.set("q", merged.q);
    if (merged.customer) search.set("customer", merged.customer);
    if (merged.priority !== "all") search.set("priority", merged.priority);
    if (merged.page > 1) search.set("page", String(merged.page));
    const qs = search.toString();
    return qs ? `/console/orders?${qs}` : "/console/orders";
  };

  const hasFilter = query.q !== "" || query.customer !== "" || query.priority !== "all";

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
        <select
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          defaultValue={query.priority}
          name="priority"
        >
          <option value="all">全部优先级</option>
          <option value="high">特急</option>
          <option value="urgent">加急</option>
          <option value="normal">普通</option>
        </select>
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
            href={buildHref({ q: "", customer: "", priority: "all" })}
          >
            清空筛选
          </Link>
        )}
      </form>

      {hasFilter && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">当前筛选：</span>
          {query.q && (
            <Link
              className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-slate-200 hover:border-slate-500"
              href={buildHref({ q: "" })}
              title="点掉这个条件"
            >
              关键词「{query.q}」 ×
            </Link>
          )}
          {query.customer && (
            <Link
              className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-slate-200 hover:border-slate-500"
              href={buildHref({ customer: "" })}
              title="点掉这个条件"
            >
              客户「{query.customer}」 ×
            </Link>
          )}
          {query.status !== "all" && (
            <Link
              className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-slate-200 hover:border-slate-500"
              href={buildHref({ status: "all" })}
              title="点掉这个条件"
            >
              状态「{STATUS_LABEL[query.status]}」 ×
            </Link>
          )}
          {query.priority !== "all" && (
            <Link
              className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-slate-200 hover:border-slate-500"
              href={buildHref({ priority: "all" })}
              title="点掉这个条件"
            >
              优先级「{PRIORITY_LABEL[query.priority]}」 ×
            </Link>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800">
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
        </div>
      ) : (
        <OrdersTable
          canManage={canManage}
          items={items.map((o) => ({
            id: o.id,
            orderNo: o.orderNo,
            customerName: o.customerName,
            cargoName: o.cargoName,
            originAddress: o.originAddress,
            destAddress: o.destAddress,
            amountCents: o.amountCents,
            status: o.status,
            paymentStatus: o.paymentStatus,
            priority: o.priority,
            createdAt: o.createdAt,
          }))}
        />
      )}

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
