import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { canManageOrders, getDispatchBoard } from "@/modules/orders/service";
import { DispatchBoard, type DispatchOrderOption } from "./dispatch-board";

export const dynamic = "force-dynamic";

type Tab = "pending" | "reassign";

// 派单页：订单和车队在这里"见面"。
// 页面只负责取数 + 决定显示哪个页签 + 搜索/分页；权限、校验、事务都在 Service / Repository。
export default async function DispatchPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; order?: string; q?: string; page?: string }>;
}) {
  const user = await requireUser();
  // 和车队页同一道门：司机不能进派单页，直接送回概览
  if (!canManageOrders(user.role)) redirect("/console");

  const ctx = ctxFromUser(user);
  const sp = await searchParams;

  // 网址参数不可信：搜索词去首尾空格截断，页码兜底成 1
  const q = (typeof sp.q === "string" ? sp.q.trim() : "").slice(0, 50);
  const rawPage = Number.parseInt(typeof sp.page === "string" ? sp.page : "", 10);
  let page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  let board = await getDispatchBoard(ctx, { q, page });

  // 页码超过总页数（手改网址 ?page=99）就回到最后一页
  const lastPage = Math.max(
    1,
    Math.ceil(
      Math.max(board.pendingMeta.total, board.assignedMeta.total) / board.pendingMeta.pageSize,
    ),
  );
  if (page > lastPage) {
    page = lastPage;
    board = await getDispatchBoard(ctx, { q, page });
  }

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
    cargoWeightKg: o.cargoWeightKg,
    recommendations: (board.recommendations.get(o.id) ?? []).slice(0, 3).map((r) => ({
      driverId: r.driverId,
      score: r.score,
      distanceKm: r.distanceKm,
      reasons: r.reasons,
    })),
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
  const meta = tab === "reassign" ? board.assignedMeta : board.pendingMeta;
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const tabClass = (active: boolean) =>
    active
      ? "rounded-full border border-slate-500 bg-slate-800 px-3 py-1 text-xs text-slate-100"
      : "rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-400 hover:border-slate-600 hover:text-slate-200";

  // 拼网址：改一个条件时保留其他条件（页签 / 搜索 / 页码）
  const buildHref = (patch: { tab?: Tab; q?: string; page?: number }) => {
    const merged = {
      tab: patch.tab ?? tab,
      q: patch.q ?? q,
      page: patch.page ?? 1,
    };
    const search = new URLSearchParams();
    if (merged.tab === "reassign") search.set("tab", "reassign");
    if (merged.q) search.set("q", merged.q);
    if (merged.page > 1) search.set("page", String(merged.page));
    const qs = search.toString();
    return qs ? `/console/dispatch?${qs}` : "/console/dispatch";
  };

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
        <Link className={tabClass(tab === "pending")} href={buildHref({ tab: "pending" })}>
          待派单 <span className="ml-1 opacity-70">{board.counts.pending}</span>
        </Link>
        <Link className={tabClass(tab === "reassign")} href={buildHref({ tab: "reassign" })}>
          改派 <span className="ml-1 opacity-70">{board.counts.reassign}</span>
        </Link>
      </div>

      <form className="mt-4 flex flex-wrap items-center gap-2" method="get">
        <input
          className="w-64 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
          defaultValue={q}
          name="q"
          placeholder="搜索单号 / 客户 / 货物"
          type="search"
        />
        <input name="tab" type="hidden" value={tab} />
        <button
          className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white"
          type="submit"
        >
          搜索
        </button>
        {q && (
          <Link
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
            href={buildHref({ q: "" })}
          >
            清空搜索
          </Link>
        )}
      </form>

      <DispatchBoard
        key={`${tab}|${q}|${page}`}
        mode={tab}
        orders={orders}
        drivers={board.drivers.map((d) => ({ id: d.id, name: d.name }))}
        candidates={board.candidates.map((c) => ({
          id: c.id,
          name: c.name,
          activeOrders: c.activeOrders,
          hasPosition: c.lat != null && c.lng != null,
        }))}
        vehicles={board.vehicles.map((v) => ({
          id: v.id,
          plateNo: v.plateNo,
          vehicleType: v.vehicleType,
        }))}
        initialOrderIds={initialOrderIds}
      />

      {totalPages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            第 {meta.page} / {totalPages} 页 · 共 {meta.total} 条 · 每页 {meta.pageSize} 条
          </span>
          <div className="flex gap-2">
            <PageLink
              disabled={meta.page <= 1}
              href={buildHref({ page: meta.page - 1 })}
              label="← 上一页"
            />
            <PageLink
              disabled={meta.page >= totalPages}
              href={buildHref({ page: meta.page + 1 })}
              label="下一页 →"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PageLink({
  disabled,
  href,
  label,
}: {
  disabled: boolean;
  href: string;
  label: string;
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
