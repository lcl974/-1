import { createHash, createHmac, randomBytes } from "node:crypto";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import * as repo from "./repository";
import type { CreateApiKeyInput, CreateWebhookInput } from "./schema";

// 开放能力：给外部系统调 API、收 Webhook。
// API Key 和登录会话一样：原文只在创建时显示一次，数据库只存 SHA-256 哈希。
export function canManageOpenApi(role: string): boolean {
  return role === "owner";
}

function assertOwner(ctx: Ctx) {
  if (!canManageOpenApi(ctx.role)) {
    throw new AppError("FORBIDDEN", "只有老板可以管理 API Key 和 Webhook", 403);
  }
}

export function hashKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function listApiKeys(ctx: Ctx) {
  assertOwner(ctx);
  return repo.listApiKeys(ctx.orgId);
}

export async function createApiKey(ctx: Ctx, input: CreateApiKeyInput) {
  assertOwner(ctx);
  const raw = `yc_${randomBytes(24).toString("base64url")}`;
  const prefix = raw.slice(0, 10) + "…";
  const saved = await repo.insertApiKey({
    orgId: ctx.orgId,
    name: input.name,
    keyHash: hashKey(raw),
    prefix,
    scopes: input.scopes.join(" "),
  });
  return { id: saved.id, raw, prefix, name: saved.name };
}

export async function setApiKeyActive(ctx: Ctx, input: { id: string; isActive: boolean }) {
  assertOwner(ctx);
  const r = await repo.setApiKeyActive(ctx.orgId, input.id, input.isActive);
  if (r.count === 0) throw new AppError("API_KEY_NOT_FOUND", "API Key 不存在", 404);
}

export function listWebhooks(ctx: Ctx) {
  assertOwner(ctx);
  return repo.listWebhooks(ctx.orgId);
}

export async function createWebhook(ctx: Ctx, input: CreateWebhookInput) {
  assertOwner(ctx);
  const secret = randomBytes(20).toString("base64url");
  return repo.insertWebhook({
    orgId: ctx.orgId,
    url: input.url,
    secret,
    events: input.events.join(","),
  });
}

export async function setWebhookActive(ctx: Ctx, input: { id: string; isActive: boolean }) {
  assertOwner(ctx);
  const r = await repo.setWebhookActive(ctx.orgId, input.id, input.isActive);
  if (r.count === 0) throw new AppError("WEBHOOK_NOT_FOUND", "Webhook 不存在", 404);
}

// 验 API Key：Authorization: Bearer <key> 或 X-API-Key: <key>
// 返回的 Ctx 里 userId 用 API Key 自己的 id（不是某个人），role 固定 dispatcher：
// 这样建单、看订单的 Service 都能复用；但"删/改 Key"之类只有老板能做的事做不了。
export async function authenticateApiKey(
  header: string | null,
): Promise<{ ctx: Ctx; scopes: string } | null> {
  if (!header) return null;
  const raw = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!raw || raw.length > 200) return null;
  const key = await repo.findApiKeyByHash(hashKey(raw));
  if (!key || !key.isActive) return null;
  // 订单的 createdById、动态的 actorId 都是指向 User 的外键，所以这里要给一个真实用户 id：
  // 用这家公司的老板（API Key 本来就是公司签发的）。找不到就不放行。
  const actor = await repo.findOrgOwnerId(key.organizationId);
  if (!actor) return null;
  // 顺手记一下最近使用时间（失败不影响请求）
  repo.touchApiKey(key.id, new Date()).catch(() => {});
  return {
    ctx: { orgId: key.organizationId, userId: actor.id, role: "dispatcher" },
    scopes: key.scopes,
  };
}

export function keyHasScope(scopes: string, need: string): boolean {
  return scopes.split(/\s+/).includes(need);
}

// Webhook 签名：HMAC-SHA256(secret, 原始请求体)，放进 X-Yunce-Signature 头
export function signPayload(secret: string, body: string): string {
  return "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
}

// 触发事件：给这家公司所有启用的 webhook 发 POST，记录投递结果。
// 用 fire-and-forget（不 await 发送结果，错误只记日志和投递表），不拖慢订单操作。
export async function emitEvent(orgId: string, event: string, payload: Record<string, unknown>) {
  try {
    const hooks = await repo.listActiveWebhooksByOrg(orgId);
    const matched = hooks.filter((h) => h.events.split(",").map((s) => s.trim()).includes(event));
    if (matched.length === 0) return;
    const body = JSON.stringify({ event, data: payload, sentAt: new Date().toISOString() });

    await Promise.all(
      matched.map(async (hook) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(hook.url, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-yunce-event": event,
              "x-yunce-signature": signPayload(hook.secret, body),
            },
            body,
            signal: controller.signal,
          });
          await repo.insertDelivery({
            webhookId: hook.id,
            event,
            payload: body,
            statusCode: res.status,
            error: res.ok ? null : `HTTP ${res.status}`,
            ok: res.ok,
          });
        } catch (error) {
          await repo.insertDelivery({
            webhookId: hook.id,
            event,
            payload: body,
            statusCode: null,
            error: error instanceof Error ? error.message.slice(0, 200) : "发送失败",
            ok: false,
          }).catch(() => {});
        } finally {
          clearTimeout(timer);
        }
      }),
    );
  } catch (error) {
    console.error("[openapi] emitEvent 失败", error);
  }
}

// ===== REST API 用 =====

export const API_ORDER_PAGE = 50;

// GET /api/v1/orders：本公司的订单列表（最多 50 条，status 可选筛选）
export async function listOrdersForApi(
  ctx: Ctx,
  params: { status?: string; limit?: number },
) {
  const limit = Math.min(Math.max(params.limit ?? API_ORDER_PAGE, 1), API_ORDER_PAGE);
  const status = params.status && /^[a-z_]+$/.test(params.status) ? params.status : undefined;
  const orders = await repo.listOrdersForApi({ orgId: ctx.orgId, status, limit });
  return orders.map((o) => ({ ...o, amountYuan: o.amountCents == null ? null : o.amountCents / 100 }));
}

// 错误 → HTTP 状态码：给 REST API 用
export function httpStatusOf(error: unknown): number {
  if (error instanceof AppError) return error.status;
  console.error("[openapi] 未预期的错误", error);
  return 500;
}

// 给外部调用方看的错误文案：不把内部细节吐出去
export function apiMessageOf(error: unknown): string {
  if (error instanceof AppError) return error.message;
  return "服务器内部错误";
}
