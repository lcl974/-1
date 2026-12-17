import Link from "next/link";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import * as notificationService from "@/modules/notification/service";
import { MarkAllReadButton, MarkReadButton } from "./notification-actions";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser();
  const ctx = ctxFromUser(user);
  const items = await notificationService.listMyNotifications(ctx);
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">消息</h1>
          <p className="mt-1 text-sm text-slate-400">
            共 {items.length} 条{unread > 0 ? `，${unread} 条未读` : "，都看过了"}
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </div>

      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-slate-800 p-10 text-center text-sm text-slate-500">
          还没有消息。派单、订单被取消等动静会出现在这里。
        </p>
      ) : (
        <ul className="mt-6 space-y-2">
          {items.map((n) => (
            <li
              key={n.id}
              className={
                n.readAt
                  ? "rounded-xl border border-slate-800 bg-slate-900/20 px-4 py-3"
                  : "rounded-xl border border-indigo-500/40 bg-indigo-500/5 px-4 py-3"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-100">
                  {!n.readAt && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-indigo-400" />
                  )}
                  {n.title}
                </p>
                <span className="text-[11px] text-slate-500">{formatDateTime(n.createdAt)}</span>
              </div>
              {n.body && <p className="mt-1 text-xs text-slate-400">{n.body}</p>}
              <div className="mt-1.5 flex items-center gap-3">
                {n.link && (
                  <Link className="text-xs text-indigo-300 hover:text-indigo-200" href={n.link}>
                    去看看 →
                  </Link>
                )}
                {!n.readAt && <MarkReadButton id={n.id} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
