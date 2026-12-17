import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import {
  canManageAnnouncements,
  listAnnouncements,
} from "@/modules/announcement/service";
import {
  AnnouncementForm,
  DeleteAnnouncementButton,
  MarkAllReadButton,
  MarkReadButton,
} from "./announcement-actions";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const user = await requireUser();
  const ctx = ctxFromUser(user);
  const [items, canManage] = await Promise.all([
    listAnnouncements(ctx),
    Promise.resolve(canManageAnnouncements(user.role)),
  ]);
  const unread = items.filter((a) => !a.isRead).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">公告</h1>
          <p className="mt-1 text-sm text-slate-400">
            共 {items.length} 条 · 未读 {unread} 条 · 发布后全公司都会收到一条站内消息
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </div>

      {canManage && <AnnouncementForm />}

      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="rounded-2xl border border-slate-800 p-10 text-center text-sm text-slate-500">
            还没有公告。
          </p>
        ) : (
          items.map((a) => (
            <article
              className={
                a.isRead
                  ? "rounded-2xl border border-slate-800 bg-slate-900/30 p-5"
                  : "rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-5"
              }
              key={a.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-base font-medium text-slate-100">
                    {!a.isRead && (
                      <span className="inline-block h-2 w-2 rounded-full bg-indigo-400" />
                    )}
                    {a.title}
                    {a.pinned && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                        置顶
                      </span>
                    )}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {a.authorName} · {formatDateTime(a.createdAt)} · 已读 {a.readCount} 人
                    {a.isRead ? " · 你已读" : " · 你未读"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!a.isRead && <MarkReadButton id={a.id} />}
                  {canManage && <DeleteAnnouncementButton id={a.id} />}
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                {a.body}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
