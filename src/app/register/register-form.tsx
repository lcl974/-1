"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthState } from "@/modules/iam/actions";

function Field(props: {
  label: string;
  name: string;
  type: string;
  placeholder: string;
  minLength?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-slate-400">{props.label}</span>
      <input
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
        minLength={props.minLength}
        name={props.name}
        placeholder={props.placeholder}
        required
        type={props.type}
      />
    </label>
  );
}

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    registerAction,
    null,
  );

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <Link
          className="mb-8 flex items-center justify-center gap-3 text-sm text-slate-400 hover:text-slate-200"
          href="/"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-xs font-bold text-slate-950">
            运
          </span>
          返回首页
        </Link>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
          <h1 className="text-xl font-semibold">创建你的公司</h1>
          <p className="mt-1 text-sm text-slate-500">
            注册后你就是这家公司的老板（owner），别人看不到你的数据。
          </p>

          <form action={formAction} className="mt-6 space-y-4">
            <Field label="公司名称" name="orgName" placeholder="例如：安吉同城配送" type="text" />
            <Field label="你的名字" name="name" placeholder="例如：安吉" type="text" />
            <Field label="邮箱（登录用）" name="email" placeholder="you@company.com" type="email" />
            <Field label="密码（至少 8 位）" name="password" placeholder="••••••••" type="password" minLength={8} />

            {state?.error && (
              <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {state.error}
              </p>
            )}

            <button
              className="w-full rounded-lg bg-slate-100 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-60"
              disabled={pending}
              type="submit"
            >
              {pending ? "正在创建…" : "创建公司并登录"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            已经有账号？{" "}
            <Link className="text-indigo-300 hover:text-indigo-200" href="/login">
              去登录
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
