"use client";

import { useEffect, useRef, useActionState } from "react";
import { createDriverAction, type FleetActionState } from "@/modules/fleet/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";

// 创建司机账号：建好后把邮箱和初始密码告诉司机本人，他就能登录
export function DriverForm() {
  const [state, formAction, pending] = useActionState<FleetActionState, FormData>(
    createDriverAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5"
      ref={formRef}
    >
      <h2 className="text-sm font-medium text-slate-300">创建司机账号</h2>
      <p className="mt-1 text-xs text-slate-500">
        司机登录后只能看到派给自己的订单，能点「开始运输」和「确认送达」。
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-400">
            姓名 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：王师傅" required type="text" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-400">
            登录邮箱 <span className="text-red-400">*</span>
          </span>
          <input
            className={inputClass}
            name="email"
            placeholder="wang@demo.com"
            required
            type="email"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs text-slate-400">
            初始密码 <span className="text-red-400">*</span>
          </span>
          <input
            className={inputClass}
            minLength={8}
            name="password"
            placeholder="至少 8 位，建好后告诉司机本人"
            required
            type="password"
          />
        </label>
      </div>

      {state && "error" in state && (
        <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {state.error}
        </p>
      )}
      {state && "ok" in state && (
        <p className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {state.ok}
        </p>
      )}

      <button
        className="mt-4 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "正在创建…" : "创建司机账号"}
      </button>
    </form>
  );
}
