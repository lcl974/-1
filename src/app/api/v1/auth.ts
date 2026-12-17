import { NextResponse } from "next/server";
import type { Ctx } from "@/lib/ctx";
import { authenticateApiKey, keyHasScope } from "@/modules/openapi/service";

// REST API 的统一入口校验：验 API Key + 查权限范围。
// 返回 { ctx } 或 { response }（401 / 403 已经拼好的 JSON）。
export async function authorizeApi(
  request: Request,
  needScope: "orders:read" | "orders:write",
): Promise<{ ctx: Ctx; response?: never } | { ctx?: never; response: NextResponse }> {
  const header =
    request.headers.get("authorization") ?? request.headers.get("x-api-key");
  const auth = await authenticateApiKey(header);
  if (!auth) {
    return {
      response: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "缺少或无效的 API Key，请在 Authorization: Bearer <key> 里带上" } },
        { status: 401 },
      ),
    };
  }
  if (!keyHasScope(auth.scopes, needScope)) {
    return {
      response: NextResponse.json(
        { error: { code: "FORBIDDEN", message: `这个 API Key 没有 ${needScope} 权限` } },
        { status: 403 },
      ),
    };
  }
  return { ctx: auth.ctx };
}

export function errorJson(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
