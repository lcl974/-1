import Link from "next/link";
import { db } from "@/lib/db";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { getOrderStats } from "@/modules/orders/service";
import { ORDER_STATUSES, STATUS_LABEL } from "@/modules/orders/state-machine";

export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export default async function ConsolePage() {
  const user = await requireUser();
  const ctx = ctxFromUser(user);

  // 注意：这条查询只查"我的公司"，别的公司的人不会出现
  const [members, stats] = await Promise.all([
    db.user.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: "asc" },
    }),
    getOrderStats(ctx),
  ]);

  const cards = [
    { label: "公司", value: user.organization.name },
    { label: "我的身份", value: roleLabel[user.role] ?? user.role },
    { label: "公司成员", value: `${members.length} 人` },
    { label: "待处理订单", value: `${stats.counts.created} 单` },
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
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-300">订单概览</h2>
          <Link
            className="text-xs text-indigo-300 hover:text-indigo-200"
            href="/console/orders"
          >
            查看全部订单 →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
              <span>
                {m.name}
                <span className="ml-2 text-xs text-slate-500">{m.email}</span>
              </span>
              <span className="text-xs text-slate-500">
                {roleLabel[m.role] ?? m.role}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
