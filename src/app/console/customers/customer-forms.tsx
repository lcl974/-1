"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createContactAction,
  createCustomerAction,
  togglePortalAction,
  type CustomerActionState,
} from "@/modules/customer/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";
const cardClass = "rounded-2xl border border-slate-800 bg-slate-900/40 p-5";
const buttonClass =
  "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50";

function Feedback({ state }: { state: CustomerActionState }) {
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

export function CustomerForm() {
  const [state, formAction, pending] = useActionState<CustomerActionState, FormData>(
    createCustomerAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加客户</h2>
      <p className="mt-1 text-xs text-slate-500">同一家公司里客户名不能重复。</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>
            客户名称 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：城东便利店" required />
        </label>
        <label className="block">
          <span className={labelClass}>电话（选填）</span>
          <input className={inputClass} inputMode="tel" name="phone" placeholder="138****1111" />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>地址（选填）</span>
          <input className={inputClass} name="address" placeholder="客户地址" />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>备注（选填）</span>
          <input className={inputClass} name="note" placeholder="结算方式、习惯等" />
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加客户"}
      </button>
    </form>
  );
}

export function ContactForm({ customers }: { customers: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState<CustomerActionState, FormData>(
    createContactAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加联系人</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>
            属于哪个客户 <span className="text-red-400">*</span>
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
            姓名 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：王经理" required />
        </label>
        <label className="block">
          <span className={labelClass}>
            电话 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} inputMode="tel" name="phone" placeholder="139****2222" required />
        </label>
        <label className="block">
          <span className={labelClass}>职务 / 部门（选填）</span>
          <input className={inputClass} name="title" placeholder="例如：仓库主管" />
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-300 sm:col-span-2">
          <input name="isPrimary" type="checkbox" />
          设为该客户的主联系人
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加联系人"}
      </button>
    </form>
  );
}

// 开通 / 关闭客户下单门户：成功后显示完整分享链接，方便复制
export function PortalToggle({
  customerId,
  enabled,
  portalToken,
}: {
  customerId: string;
  enabled: boolean;
  portalToken: string | null;
}) {
  const [state, formAction, pending] = useActionState<CustomerActionState, FormData>(
    togglePortalAction,
    null,
  );
  // 用相对路径：不管部署在哪个域名，链接都成立
  const link = portalToken ? `/portal/${portalToken}` : "";

  return (
    <div className="mt-3">
      <form action={formAction}>
        <input name="customerId" type="hidden" value={customerId} />
        <input name="enabled" type="hidden" value={enabled ? "false" : "true"} />
        <button
          className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
          disabled={pending}
          type="submit"
        >
          {pending ? "…" : enabled ? "关闭下单门户" : "开通下单门户"}
        </button>
      </form>
      {enabled && portalToken && (
        <p className="mt-2 break-all rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-[11px] text-slate-400">
          客户链接：{link || `…/portal/${portalToken}`}
          {link && (
            <>
              {" "}
              <a
                className="text-indigo-300 hover:text-indigo-200"
                href={link}
                rel="noreferrer"
                target="_blank"
              >
                打开
              </a>
            </>
          )}
        </p>
      )}
      <Feedback state={state} />
    </div>
  );
}
