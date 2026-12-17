"use client";

import { useEffect, useRef, useActionState } from "react";
import { createVehicleAction, type FleetActionState } from "@/modules/fleet/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";

// 添加车辆：车牌号必填，车型和载重选填。提交给 createVehicleAction
export function VehicleForm() {
  const [state, formAction, pending] = useActionState<FleetActionState, FormData>(
    createVehicleAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  // 成功后清空表单，方便接着录下一辆
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5"
      ref={formRef}
    >
      <h2 className="text-sm font-medium text-slate-300">添加车辆</h2>
      <p className="mt-1 text-xs text-slate-500">同一家公司里车牌号不能重复，字母会自动转大写。</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs text-slate-400">
            车牌号 <span className="text-red-400">*</span>
          </span>
          <input
            className={inputClass}
            name="plateNo"
            placeholder="例如：浙E8K521"
            required
            type="text"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-400">车型（选填）</span>
          <input
            className={inputClass}
            name="vehicleType"
            placeholder="厢式货车 / 面包车"
            type="text"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-400">载重（公斤，选填）</span>
          <input
            className={inputClass}
            inputMode="numeric"
            name="capacityKg"
            placeholder="2000"
            type="text"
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
        {pending ? "正在添加…" : "添加车辆"}
      </button>
    </form>
  );
}
