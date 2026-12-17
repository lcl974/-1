import { z } from "zod";

function requiredText(emptyMessage: string, max: number, maxMessage: string) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(1, emptyMessage).max(max, maxMessage),
  );
}

// 公告（对标 IDTMS 的 NOTICE / ANNOUNCEMENT）
export const createAnnouncementSchema = z.object({
  title: requiredText("请填写公告标题", 80, "公告标题不能超过 80 个字"),
  body: requiredText("请填写公告内容", 1000, "公告内容不能超过 1000 个字"),
  pinned: z.preprocess((v) => v === "on" || v === "true", z.boolean()).catch(false),
});
export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
