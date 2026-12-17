"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthState } from "@/modules/iam/actions";

function Field(props: {
  label: string;
  name: string;
  type: string;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-slate-400">{props.label}</span>
      <input
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
        name={props.name}
        placeholder={props.placeholder}
        required
        type={props.type}
      />
    </label>
  );
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    loginAction,
    null,
  );

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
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
          <h1 className="text-xl font-semibold">登录运策</h1>
          <p className="mt-1 text-sm text-slate-500">进入你的公司控制台</p>

          <form action={formAction} className="mt-6 space-y-4">
            <Field label="邮箱" name="email" placeholder="you@company.com" type="email" />
            <Field label="密码" name="password" placeholder="••••••••" type="password" />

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
              {pending ? "登录中…" : "登录"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            还没有账号？{" "}
            <Link className="text-indigo-300 hover:text-indigo-200" href="/register">
              创建一个公司
            </Link>
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-xs leading-relaxed text-slate-500">
          想直接看效果？用示例账号登录：
          <br />
          <span className="text-slate-300">anji@demo.com</span> /{" "}
          <span className="text-slate-300">demo1234</span>
        </div>
      </div>
    </div>
  );
}
