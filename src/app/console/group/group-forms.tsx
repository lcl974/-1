"use client";

import { useActionState } from "react";
import {
  addMemberAction,
  createBranchAction,
  removeMemberAction,
  updateMemberRoleAction,
  type GroupActionState,
} from "@/modules/group/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";
const cardClass = "rounded-2xl border border-slate-800 bg-slate-900/40 p-5";
const buttonClass =
  "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50";
const ghostButtonClass =
  "rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50";

const roles = [
  { value: "owner", label: "老板" },
  { value: "dispatcher", label: "调度" },
  { value: "driver", label: "司机" },
];

function Feedback({ state }: { state: GroupActionState }) {
  if (!state) return null;
  if ("error" in state) {
    return (
      <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
        {state.error}
      </p>
    );
  }
  return (
    <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
      {state.ok}
    </p>
  );
}

// 新建一个机构：建机构的人（必须当前是老板）自动成为新机构的老板
export function BranchForm() {
  const [state, formAction, pending] = useActionState<GroupActionState, FormData>(
    createBranchAction,
    null,
  );

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-slate-200">新建机构</h2>
      <p className="mt-1 text-xs text-slate-500">
        新机构会自动挂到本集团，你会成为它的老板；之后可在左下角切换过去。
      </p>
      <label className="mt-4 block">
        <span className={labelClass}>机构名称</span>
        <input
          className={inputClass}
          name="name"
          placeholder="例如：示例物流·杭州分公司"
          required
        />
      </label>
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "创建中…" : "新建机构"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

// 把已经注册过的账号加进集团里的某个机构，并授予一个角色
export function AddMemberForm({
  organizations,
}: {
  organizations: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<GroupActionState, FormData>(
    addMemberAction,
    null,
  );

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-slate-200">把账号加进机构</h2>
      <p className="mt-1 text-xs text-slate-500">
        对方要先注册过账号；同一个账号可以加入多个机构，在每个机构里分别定角色。
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>加入哪个机构</span>
          <select className={inputClass} defaultValue={organizations[0]?.id ?? ""} name="organizationId">
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>在这个机构里的角色</span>
          <select className={inputClass} defaultValue="driver" name="role">
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 block">
        <span className={labelClass}>对方注册时用的邮箱</span>
        <input
          className={inputClass}
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </label>
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "添加中…" : "加入机构"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

// 单个成员：改角色 / 移除。不能改自己，保证每个机构至少留一个老板在 Service 里拦。
export function MemberActions({
  membershipId,
  role,
  isSelf,
}: {
  membershipId: string;
  role: string;
  isSelf: boolean;
}) {
  const [roleState, roleAction, rolePending] = useActionState<GroupActionState, FormData>(
    updateMemberRoleAction,
    null,
  );
  const [removeState, removeAction, removePending] = useActionState<GroupActionState, FormData>(
    removeMemberAction,
    null,
  );

  if (isSelf) {
    return <span className="text-xs text-slate-500">这是你自己（请让另一位老板改）</span>;
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <form action={roleAction} className="flex items-center gap-1.5">
          <input name="membershipId" type="hidden" value={membershipId} />
          <select
            aria-label="成员角色"
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
            defaultValue={role}
            name="role"
          >
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <button className={ghostButtonClass} disabled={rolePending} type="submit">
            {rolePending ? "保存中…" : "改角色"}
          </button>
        </form>
        <form action={removeAction}>
          <input name="membershipId" type="hidden" value={membershipId} />
          <button
            className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:border-red-400/60 hover:text-red-200 disabled:opacity-50"
            disabled={removePending}
            type="submit"
          >
            {removePending ? "移除中…" : "移出机构"}
          </button>
        </form>
      </div>
      <Feedback state={roleState} />
      <Feedback state={removeState} />
    </div>
  );
}
