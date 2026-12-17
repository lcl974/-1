import { db } from "@/lib/db";

// 这个页面的数据每次请求都要重新查数据库，不能被预渲染成静态页面
export const instant = false;

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export default async function DbDemoPage() {
  const organizations = await db.organization.findMany({
    include: { users: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <a className="text-sm text-slate-500 hover:text-slate-300" href="/">
        ← 回首页
      </a>

      <h1 className="mt-6 text-2xl font-semibold">数据库里有什么</h1>
      <p className="mt-2 text-sm text-slate-400">
        这个页面的数据不是写死的，是每次打开时从数据库读出来的。
      </p>

      {organizations.length === 0 && (
        <p className="mt-8 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
          数据库还是空的。运行 npx prisma db seed 塞几条示例数据。
        </p>
      )}

      <div className="mt-8 space-y-4">
        {organizations.map((org) => (
          <section
            key={org.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-medium">{org.name}</h2>
              <span className="text-xs text-slate-500">
                共 {org.users.length} 人
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-slate-600">
              slug: {org.slug} · id: {org.id}
            </p>

            <ul className="mt-4 divide-y divide-slate-800">
              {org.users.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <span className="rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-400">
                    {roleLabel[u.role] ?? u.role}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-8 text-xs text-slate-600">
        打开 http://localhost:5555 可以看到数据库的图形界面（Prisma Studio）
      </p>
    </main>
  );
}
