"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  markAllAnnouncementsReadAction,
  markAnnouncementReadAction,
  type AnnouncementActionState,
} from "@/modules/announcement/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";

function Feedback({ state }: { state: AnnouncementActionState }) {
  if (!state) return null;
  if ("error" in state) {
    return (
      <p className="mt-2 text-xs text-red-300">{state.error}</p>
    );
  }
  return <p className="mt-2 text-xs text-emerald-300">{state.ok}</p>;
}

export function AnnouncementForm() {
  const [state, formAction, pending] = useActionState<AnnouncementActionState, FormData>(
    createAnnouncementAction,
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
      <h2 className="text-sm font-medium text-slate-300">发布公告</h2>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className={labelClass}>
            标题 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="title" placeholder="例如：下周一起执行新的送货时效" required />
        </label>
        <label className="block">
          <span className={labelClass}>
            内容 <span className="text-red-400">*</span>
          </span>
          <textarea
            className={`${inputClass} min-h-[90px]`}
            name="body"
            placeholder="写清楚要大家知道什么、什么时候执行…"
            required
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input name="pinned" type="checkbox" />
          置顶显示
        </label>
      </div>
      <Feedback state={state} />
      <button
        className="mt-4 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "正在发布…" : "发布公告"}
      </button>
    </form>
  );
}

export function MarkReadButton({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<AnnouncementActionState, FormData>(
    markAnnouncementReadAction,
    null,
  );
  return (
    <form action={formAction}>
      <input name="id" type="hidden" value={id} />
      <button
        className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : "标为已读"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function MarkAllReadButton() {
  const [state, formAction, pending] = useActionState<AnnouncementActionState, FormData>(
    async () => markAllAnnouncementsReadAction(),
    null,
  );
  return (
    <form action={formAction}>
      <button
        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : "全部标为已读"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function DeleteAnnouncementButton({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<AnnouncementActionState, FormData>(
    deleteAnnouncementAction,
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
      <Feedback state={state} />
    </form>
  );
}
