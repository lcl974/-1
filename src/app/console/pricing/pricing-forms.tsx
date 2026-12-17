"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createPricingRuleAction,
  quoteOrderAction,
  togglePricingRuleAction,
  type PricingActionState,
} from "@/modules/pricing/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";
const cardClass = "rounded-2xl border border-slate-800 bg-slate-900/40 p-5";
const buttonClass =
  "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50";

function Feedback({ state }: { state: PricingActionState }) {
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

export function RuleForm() {
  const [state, formAction, pending] = useActionState<PricingActionState, FormData>(
    createPricingRuleAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加计费规则</h2>
      <p className="mt-1 text-xs text-slate-500">
        按重量：起步价 + 超出免费重量的公斤数 × 单价；按距离：起步价 + 公里数 × 单价；固定价：只有一个价。
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={labelClass}>
            规则名称 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：按重量·小件" required />
        </label>
        <label className="block">
          <span className={labelClass}>算价方式</span>
          <select className={inputClass} defaultValue="weight" name="type">
            <option value="weight">按重量（公斤）</option>
            <option value="distance">按距离（公里）</option>
            <option value="flat">固定价</option>
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>起步价 / 固定价（元）</span>
          <input className={inputClass} inputMode="decimal" name="baseFeeYuan" placeholder="30" />
        </label>
        <label className="block">
          <span className={labelClass}>单价（元/公斤 或 元/公里）</span>
          <input className={inputClass} inputMode="decimal" name="unitRateYuan" placeholder="0.5" />
        </label>
        <label className="block">
          <span className={labelClass}>免费重量（公斤，仅按重量用）</span>
          <input className={inputClass} inputMode="numeric" name="freeKg" placeholder="50" />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>说明（选填）</span>
          <input className={inputClass} name="note" placeholder="例如：同城小件参考价" />
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加规则"}
      </button>
    </form>
  );
}

export function QuoteForm() {
  const [state, formAction, pending] = useActionState<PricingActionState, FormData>(
    quoteOrderAction,
    null,
  );
  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-slate-300">试算运费</h2>
      <p className="mt-1 text-xs text-slate-500">填重量 / 距离，按启用的规则算一遍，取平均价作推荐价。</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>货物重量（公斤）</span>
          <input className={inputClass} inputMode="numeric" name="cargoWeightKg" placeholder="240" />
        </label>
        <label className="block">
          <span className={labelClass}>距离（公里）</span>
          <input className={inputClass} inputMode="decimal" name="distanceKm" placeholder="12.5" />
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在试算…" : "试算"}
      </button>
    </form>
  );
}

export function RuleList({
  rules,
}: {
  rules: {
    id: string;
    name: string;
    type: string;
    baseFeeCents: number;
    unitRateCents: number;
    freeKg: number | null;
    note: string | null;
    isActive: boolean;
  }[];
}) {
  if (rules.length === 0) {
    return (
      <p className="p-6 text-sm text-slate-500">
        还没有计费规则，先在上面添加一条。建单时不填运费会自动按这些规则估价。
      </p>
    );
  }
  return (
    <ul className="divide-y divide-slate-800">
      {rules.map((r) => (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5" key={r.id}>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm text-slate-100">{r.name}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                {r.type === "weight" ? "按重量" : r.type === "distance" ? "按距离" : "固定价"}
              </span>
              {!r.isActive && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-500">
                  已停用
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              起步价 ¥{(r.baseFeeCents / 100).toFixed(2)}
              {r.type !== "flat" && <> · 单价 ¥{(r.unitRateCents / 100).toFixed(2)}</>}
              {r.type === "weight" && r.freeKg != null && <> · 免费 {r.freeKg}kg</>}
              {r.note && <> · {r.note}</>}
            </p>
          </div>
          <ToggleButton id={r.id} isActive={r.isActive} name={r.name} />
        </li>
      ))}
    </ul>
  );
}

function ToggleButton({ id, isActive, name }: { id: string; isActive: boolean; name: string }) {
  const [state, formAction, pending] = useActionState<PricingActionState, FormData>(
    togglePricingRuleAction,
    null,
  );
  return (
    <form action={formAction}>
      <input name="id" type="hidden" value={id} />
      <input name="isActive" type="hidden" value={isActive ? "false" : "true"} />
      <button
        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        title={state && "error" in state ? state.error : undefined}
        type="submit"
      >
        {pending ? "…" : isActive ? `停用 ${name}` : `启用 ${name}`}
      </button>
    </form>
  );
}
