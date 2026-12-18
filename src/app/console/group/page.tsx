import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { canManageGroup, getGroupOverview } from "@/modules/group/service";
import { AddMemberForm, BranchForm, MemberActions } from "./group-forms";

export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

// 集团与机构：当前机构里是老板的人才能进。
// 这里管的是"人属于哪些机构、在每个机构里是什么角色"，业务数据仍然按当前机构隔离。
export default async function GroupPage() {
  const user = await requireUser();
  if (!canManageGroup(user.role)) redirect("/console");

  const { group, currentOrgId } = await getGroupOverview(ctxFromUser(user));
  const orgOptions = group.organizations.map((org) => ({ id: org.id, name: org.name }));
  const totalMembers = group.organizations.reduce(
    (sum, org) => sum + org._count.memberships,
    0,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">集团与机构</h1>
        <p className="mt-1 text-sm text-slate-400">
          {group.name} · 共 {group.organizations.length} 家机构 · {totalMembers} 个成员关系
        </p>
        <p className="mt-1 text-xs text-slate-500">
          每家机构的数据互相隔离；同一个人可以在不同机构担任不同角色。在左下角切换机构后，菜单、角色和能看到的订单都会跟着变。
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BranchForm />
        <AddMemberForm organizations={orgOptions} />
      </div>

      <div className="space-y-4">
        {group.organizations.map((org) => {
          const isCurrent = org.id === currentOrgId;
          return (
            <section
              className={
                isCurrent
                  ? "rounded-2xl border border-indigo-500/40 bg-indigo-500/5 p-5"
                  : "rounded-2xl border border-slate-800 bg-slate-900/30 p-5"
              }
              key={org.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 text-base font-medium text-slate-100">
                    {org.name}
                    {isCurrent && (
                      <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-300">
                        当前机构
                      </span>
                    )}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    订单 {org._count.orders} · 车辆 {org._count.vehicles} · 成员{" "}
                    {org._count.memberships} · 机构标识 {org.slug}
                  </p>
                </div>
              </div>

              <ul className="mt-4 divide-y divide-slate-800">
                {org.memberships.map((m) => (
                  <li
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                    key={m.id}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm">
                        {m.user.name}
                        <span className="ml-2 text-xs text-slate-500">{m.user.email}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        当前角色：{roleLabel[m.role] ?? m.role}
                      </p>
                    </div>
                    <MemberActions
                      isSelf={m.userId === user.id}
                      membershipId={m.id}
                      role={m.role}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
