import { db } from "@/lib/db";
import { requireUser } from "@/modules/iam/current-user";

export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export default async function ConsolePage() {
  const user = await requireUser();

  // 注意：这条查询只查"我的公司"，别的公司的人不会出现
  const members = await db.user.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "asc" },
  });

  const cards = [
    { label: "公司", value: user.organization.name },
    { label: "我的身份", value: roleLabel[user.role] ?? user.role },
    { label: "登录邮箱", value: user.email },
    { label: "公司成员", value: `${members.length} 人` },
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

      <section className="mt-6 rounded-2xl border border-dashed border-slate-800 p-6 text-sm text-slate-500">
        下一步：把左侧的「订单」做出来。下单 → 派给司机 → 送达，就是整个系统的第一条主线。
      </section>
    </div>
  );
}
