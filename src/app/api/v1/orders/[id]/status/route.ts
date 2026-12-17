import { NextResponse } from "next/server";
import * as orderService from "@/modules/orders/service";
import * as openApi from "@/modules/openapi/service";
import { authorizeApi, errorJson } from "../../../auth";

export const dynamic = "force-dynamic";

// POST /api/v1/orders/:id/status  { "to": "in_transit", "note": "..." }
// 推进订单状态，规则和页面上的按钮完全一样（状态机 / 司机归属 / 并发保护都在 Service 里）
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request, "orders:write");
  if (auth.response) return auth.response;

  const { id } = await params;
  let body: { to?: unknown; note?: unknown };
  try {
    body = (await request.json()) as { to?: unknown; note?: unknown };
  } catch {
    return errorJson(400, "INVALID_JSON", "请求体要是 JSON");
  }
  if (typeof body.to !== "string" || !body.to) {
    return errorJson(400, "VALIDATION_ERROR", "缺少目标状态 to");
  }

  try {
    const order = await orderService.changeOrderStatus(auth.ctx, {
      orderId: id,
      to: body.to,
      note: typeof body.note === "string" ? body.note : undefined,
    });
    return NextResponse.json({ data: order });
  } catch (error) {
    return errorJson(openApi.httpStatusOf(error), "STATUS_CHANGE_FAILED", openApi.apiMessageOf(error));
  }
}
