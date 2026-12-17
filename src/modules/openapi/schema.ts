import { z } from "zod";

// 开放能力（API Key / Webhook）的输入校验

function requiredText(emptyMessage: string, max: number, maxMessage: string) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(1, emptyMessage).max(max, maxMessage),
  );
}

const SCOPES = ["orders:read", "orders:write"] as const;
const EVENTS = ["order.created", "order.status_changed"] as const;

export const createApiKeySchema = z.object({
  name: requiredText("请填写名称", 50, "名称不能超过 50 个字"),
  scopes: z.preprocess(
    (v) => {
      const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      return raw.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
    },
    z.array(z.enum(SCOPES)).min(1, "至少勾选一项权限"),
  ),
});
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;

export const createWebhookSchema = z.object({
  url: requiredText("请填写回调地址", 300, "回调地址不能超过 300 个字").refine(
    (v) => {
      try {
        const u = new URL(v);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    },
    "回调地址要以 http:// 或 https:// 开头",
  ),
  events: z.preprocess(
    (v) => {
      const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      return raw.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
    },
    z.array(z.enum(EVENTS)).min(1, "至少勾选一种事件"),
  ),
});
export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
