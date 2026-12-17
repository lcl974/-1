"use client";

import { useActionState } from "react";
import { markAllReadAction, markReadAction } from "@/modules/notification/actions";

export function MarkReadButton({ id }: { id: string }) {
  const [, formAction, pending] = useActionState(markReadAction, null);
  return (
    <form action={formAction}>
      <input name="id" type="hidden" value={id} />
      <button
        className="text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : "标为已读"}
      </button>
    </form>
  );
}

export function MarkAllReadButton() {
  return (
    <form action={markAllReadAction}>
      <button
        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
        type="submit"
      >
        全部标为已读
      </button>
    </form>
  );
}
