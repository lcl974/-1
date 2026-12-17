"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createRouteAction,
  deleteRouteAction,
  type RouteActionState,
} from "@/modules/customerroute/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";

function Feedback({ state }: { state: RouteActionState }) {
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

export function RouteForm({ customers }: { customers: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState<RouteActionState, FormData>(
    createRouteAction,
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
      <h2 className="text-sm font-medium text-slate-300">添加线路价</h2>
      <p className="mt-1 text-xs text-slate-500">
        起点 / 终点填「关键词」：地址里包含这个词就算命中，比如起点关键词「安吉」能匹配「安吉县递铺街道仓库 A 区」。
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>
            客户 <span className="text-red-400">*</span>
          </span>
          <select className={inputClass} name="customerId" required>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>
            线路运费（元） <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} inputMode="decimal" name="priceYuan" placeholder="180" required />
        </label>
        <label className="block">
          <span className={labelClass}>
            起点关键词 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="originKeyword" placeholder="例如：安吉" required />
        </label>
        <label className="block">
          <span className={labelClass}>
            终点关键词 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="destKeyword" placeholder="例如：杭州" required />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>备注（选填）</span>
          <input className={inputClass} name="note" placeholder="例如：包卸货、走高速" />
        </label>
      </div>
      <Feedback state={state} />
      <button
        className="mt-4 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "正在添加…" : "添加线路价"}
      </button>
    </form>
  );
}

export function DeleteRouteButton({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<RouteActionState, FormData>(
    deleteRouteAction,
    null,
  );
  return (
    <form action={formAction}>
      <input name="id" type="hidden" value={id} />
      <button
        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-red-500/50 hover:text-red-300 disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : "删除"}
      </button>
      {state && "error" in state && (
        <span className="ml-2 text-xs text-red-300">{state.error}</span>
      )}
    </form>
  );
}
