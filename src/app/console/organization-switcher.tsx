"use client";

import { switchOrganizationAction } from "@/modules/iam/actions";

const roleLabel: Record<string, string> = {
  owner: "老板",
  dispatcher: "调度",
  driver: "司机",
};

export type SwitchOption = {
  id: string;
  name: string;
  role: string;
};

// 机构切换下拉：选完立刻提交一个 Server Action。
// 表单只带 organizationId；"这个人能不能切过去"由服务端按 Membership 再校验一次。
export function OrganizationSwitcher({
  currentOrganizationId,
  options,
}: {
  currentOrganizationId: string;
  options: SwitchOption[];
}) {
  if (options.length <= 1) return null;

  return (
    <form action={switchOrganizationAction} className="space-y-1.5">
      <label
        className="block px-1 text-[11px] text-slate-500"
        htmlFor="org-switch"
      >
        切换机构（{options.length} 个）
      </label>
      <select
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
        defaultValue={currentOrganizationId}
        id="org-switch"
        key={currentOrganizationId}
        name="organizationId"
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name} · {roleLabel[option.role] ?? option.role}
          </option>
        ))}
      </select>
      <noscript>
        <button
          className="w-full rounded-lg border border-slate-700 py-1.5 text-xs text-slate-300"
          type="submit"
        >
          切换
        </button>
      </noscript>
    </form>
  );
}
