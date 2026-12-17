"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createApiKeyAction,
  createWebhookAction,
  toggleApiKeyAction,
  toggleWebhookAction,
  type CreateKeyResult,
  type OpenApiActionState,
} from "@/modules/openapi/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";
const cardClass = "rounded-2xl border border-slate-800 bg-slate-900/40 p-5";
const buttonClass =
  "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50";

function Feedback({ state }: { state: OpenApiActionState }) {
  if (!state) return null;
  if ("error" in state) {
    return (
      <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
        {state.error}
      </p>
    );
  }
  return (
    <p className="mt-3 break-all rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
      {state.ok}
    </p>
  );
}

export function ApiKeyForm() {
  const [state, formAction, pending] = useActionState<CreateKeyResult, FormData>(
    createApiKeyAction,
    null,
  );

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-slate-300">新建 API Key</h2>
      <p className="mt-1 text-xs text-slate-500">
        原文只在创建成功后显示这一次，请立刻复制保存；数据库只存哈希。
      </p>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className={labelClass}>
            名称 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：ERP 系统对接" required />
        </label>
        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-1.5">
            <input defaultChecked name="scopes" type="checkbox" value="orders:read" />
            读订单
          </label>
          <label className="flex items-center gap-1.5">
            <input defaultChecked name="scopes" type="checkbox" value="orders:write" />
            建单 / 改状态
          </label>
        </div>
      </div>
      {state && "error" in state && (
        <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {state.error}
        </p>
      )}
      {state && "key" in state && (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <p className="font-medium">「{state.name}」已创建，Key 原文（只显示这一次）：</p>
          <p className="mt-1 break-all font-mono text-amber-100">{state.key}</p>
        </div>
      )}
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在生成…" : "生成 API Key"}
      </button>
    </form>
  );
}

export function ToggleKeyButton({
  id,
  isActive,
  name,
}: {
  id: string;
  isActive: boolean;
  name: string;
}) {
  const [state, formAction, pending] = useActionState<OpenApiActionState, FormData>(
    toggleApiKeyAction,
    null,
  );
  return (
    <form action={formAction} title={state && "error" in state ? state.error : undefined}>
      <input name="id" type="hidden" value={id} />
      <input name="isActive" type="hidden" value={isActive ? "false" : "true"} />
      <button
        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : isActive ? `停用 ${name}` : `启用 ${name}`}
      </button>
    </form>
  );
}

export function WebhookForm() {
  const [state, formAction, pending] = useActionState<OpenApiActionState, FormData>(
    createWebhookAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加 Webhook</h2>
      <p className="mt-1 text-xs text-slate-500">
        订单创建或状态变化时，我们会往这个地址 POST 一条 JSON，并带上 X-Yunce-Signature 签名头。
      </p>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className={labelClass}>
            回调地址 <span className="text-red-400">*</span>
          </span>
          <input
            className={inputClass}
            name="url"
            placeholder="https://你的系统.example.com/webhook"
            required
            type="url"
          />
        </label>
        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-1.5">
            <input defaultChecked name="events" type="checkbox" value="order.created" />
            订单创建
          </label>
          <label className="flex items-center gap-1.5">
            <input defaultChecked name="events" type="checkbox" value="order.status_changed" />
            订单状态变化
          </label>
        </div>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加 Webhook"}
      </button>
    </form>
  );
}

export function ToggleWebhookButton({
  id,
  isActive,
  url,
}: {
  id: string;
  isActive: boolean;
  url: string;
}) {
  const [state, formAction, pending] = useActionState<OpenApiActionState, FormData>(
    toggleWebhookAction,
    null,
  );
  return (
    <form action={formAction} title={state && "error" in state ? state.error : undefined}>
      <input name="id" type="hidden" value={id} />
      <input name="isActive" type="hidden" value={isActive ? "false" : "true"} />
      <button
        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        title={url}
        type="submit"
      >
        {pending ? "…" : isActive ? "停用" : "启用"}
      </button>
    </form>
  );
}
