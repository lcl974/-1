"use client";

import Link from "next/link";
import { useState } from "react";

export default function LoginPage() {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-8 flex items-center justify-center gap-3 text-sm text-slate-400 hover:text-slate-200"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-sky-500 text-xs font-bold text-slate-950">
            运
          </span>
          返回首页
        </Link>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
          <h1 className="text-xl font-semibold">登录控制台</h1>
          <p className="mt-1 text-sm text-slate-500">运策 YunCe</p>

          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setMessage("登录系统还没接入，下一步就做这个。");
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-xs text-slate-400">邮箱</span>
              <input
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
                placeholder="you@company.com"
                type="email"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs text-slate-400">密码</span>
              <input
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
                placeholder="••••••••"
                type="password"
              />
            </label>
            <button
              className="w-full rounded-lg bg-slate-100 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-white"
              type="submit"
            >
              登录
            </button>
          </form>

          {message && (
            <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {message}
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          当前为界面预览，账号与权限将在 M1 接入
        </p>
      </div>
    </div>
  );
}
