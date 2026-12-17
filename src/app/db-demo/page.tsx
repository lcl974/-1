import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/modules/iam/current-user";

export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export default async function DbDemoPage() {
  const user = await requireUser();

  // 只查当前登录用户自己的公司 —— 这就是"多租户隔离"
  const organization = await db.organization.findUnique({
    where: { id: user.organizationId },
    include: { users: { orderBy: { createdAt: "asc" } } },
  });

  if (!organization) return null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link className="text-sm text-slate-500 hover:text-slate-300" href="/console">
        ← 回控制台
      </Link>

      <h1 className="mt-6 text-2xl font-semibold">数据库里有什么</h1>
      <p className="mt-2 text-sm text-slate-400">
        这个页面每次打开都从数据库现查。而且只查你自己公司的数据。
      </p>

      <div className="mt-8">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-medium">{organization.name}</h2>
            <span className="text-xs text-slate-500">
              共 {organization.users.length} 人
            </span>
          </div>
          <p className="mt-1 font-mono text-xs text-slate-600">
            slug: {organization.slug} · id: {organization.id}
          </p>

          <ul className="mt-4 divide-y divide-slate-800">
            {organization.users.map((u) => (
              <li className="flex items-center justify-between py-2.5" key={u.id}>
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
      </div>
    </main>
  );
}
