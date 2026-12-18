import Link from "next/link";
import { db } from "@/lib/db";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { getOrderStats } from "@/modules/orders/service";
import { ORDER_STATUSES, STATUS_LABEL } from "@/modules/orders/state-machine";
import { formatDateTime } from "@/lib/format";
import { listRecentActivities } from "@/modules/orders/repository";

export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export default async function ConsolePage() {
  const user = await requireUser();
  const ctx = ctxFromUser(user);
  const isDriver = user.role === "driver";

  // 注意：这两条查询都只查"我的公司"；订单统计在司机身份下还会再按 driverId 过滤
  const [members, stats, recentActivities] = await Promise.all([
    isDriver
      ? Promise.resolve([])
      : db.membership.findMany({
          where: { organizationId: user.organizationId },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        }),
    getOrderStats(ctx),
    isDriver ? Promise.resolve([]) : listRecentActivities(ctx.orgId, 10),
  ]);

  const inProgress =
    stats.counts.assigned + stats.counts.in_transit + stats.counts.loaded + stats.counts.arriving;
  const cards = isDriver
    ? [
        { label: "公司", value: user.organization.name },
        { label: "我的身份", value: roleLabel[user.role] ?? user.role },
        { label: "派给我的订单", value: `${stats.total} 单` },
        { label: "进行中（已派单到卸货点）", value: `${inProgress} 单` },
      ]
    : [
        { label: "公司", value: user.organization.name },
        { label: "我的身份", value: roleLabel[user.role] ?? user.role },
        { label: "公司成员", value: `${members.length} 人` },
        { label: "待派单", value: `${stats.counts.created} 单` },
      ];

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold">欢迎回来，{user.name}</h1>
      <p className="mt-1 text-sm text-slate-400">
        你已经登录。这个页面只有登录后才能打开。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
            key={c.label}
          >
            <p className="text-xs text-slate-500">{c.label}</p>
            <p className="mt-1.5 truncate text-sm font-medium" title={c.value}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-slate-300">订单概览</h2>
          <Link
            className="shrink-0 text-xs text-indigo-300 hover:text-indigo-200"
            href="/console/orders"
          >
            {isDriver ? "查看我的订单 →" : "查看全部订单 →"}
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {ORDER_STATUSES.map((status) => (
            <Link
              className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 transition hover:border-slate-600"
              href={`/console/orders?status=${status}`}
              key={status}
            >
              <p className="text-xs text-slate-500">{STATUS_LABEL[status]}</p>
              <p className="mt-1 text-lg font-semibold">{stats.counts[status]}</p>
            </Link>
          ))}
        </div>
      </section>

      {!isDriver && (
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-slate-300">最近操作记录</h2>
            <span className="text-xs text-slate-500">全公司最近 10 条动态</span>
          </div>
          {recentActivities.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">还没有操作记录。</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-800">
              {recentActivities.map((a) => (
                <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs" key={a.id}>
                  <span className="min-w-0">
                    <Link
                      className="font-mono text-indigo-300 hover:text-indigo-200"
                      href={`/console/orders/${a.order.id}`}
                    >
                      {a.order.orderNo}
                    </Link>
                    <span className="ml-2 text-slate-400">
                      {a.actor?.name ?? "系统"}
                      {a.note ? ` · ${a.note}` : ""}
                    </span>
                  </span>
                  <span className="text-slate-600">{formatDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isDriver ? (
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-sm font-medium text-slate-300">为什么你只看到派给自己的订单？</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            司机进入订单页时，Service 会自动把{" "}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-200">
              driverId = 你的用户 id
            </code>{" "}
            带进查询条件：未派单、已取消或派给其他司机的订单都查不到。你能点「开始运输」和「确认送达」，但不能取消订单。
          </p>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="text-sm font-medium text-slate-300">数据隔离是怎么生效的</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            下面的查询只带了{" "}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-200">
              where: {"{"} organizationId: user.organizationId {"}"}
            </code>
            ，所以查到的只有{" "}
            <span className="text-slate-200">{user.organization.name}</span>{" "}
            的人，看不到别人公司的。
          </p>
          <ul className="mt-4 divide-y divide-slate-800">
            {members.map((m) => (
              <li className="flex items-center justify-between py-2.5 text-sm" key={m.id}>
                <span className="min-w-0 truncate">
                  {m.user.name}
                  <span className="ml-2 text-xs text-slate-500">{m.user.email}</span>
                </span>
                <span className="shrink-0 text-xs text-slate-500">
                  {roleLabel[m.role] ?? m.role}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
