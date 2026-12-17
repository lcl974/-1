import { NextResponse } from "next/server";
import { createOrderSchema } from "@/modules/orders/schema";
import * as orderService from "@/modules/orders/service";
import * as openApi from "@/modules/openapi/service";
import { authorizeApi, errorJson } from "../auth";

export const dynamic = "force-dynamic";

// GET /api/v1/orders?status=created&limit=20 —— 查本公司的订单列表
export async function GET(request: Request) {
  const auth = await authorizeApi(request, "orders:read");
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const limitRaw = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 50) : 20;
  const status = url.searchParams.get("status") ?? undefined;

  try {
    const data = await openApi.listOrdersForApi(auth.ctx, { status, limit });
    return NextResponse.json({ data, count: data.length });
  } catch (error) {
    return errorJson(openApi.httpStatusOf(error), "INTERNAL_ERROR", openApi.apiMessageOf(error));
  }
}

// POST /api/v1/orders —— 用 API Key 建一张订单
export async function POST(request: Request) {
  const auth = await authorizeApi(request, "orders:write");
  if (auth.response) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson(400, "INVALID_JSON", "请求体要是 JSON");
  }

  // 和表单走同一套 Zod 校验：金额单位换成分
  const parsed = createOrderSchema.safeParse({
    customerId: body.customerId,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    cargoName: body.cargoName,
    cargoWeightKg: body.cargoWeightKg,
    originAddress: body.originAddress,
    destAddress: body.destAddress,
    amountYuan: body.amountYuan,
    remark: body.remark,
    priority: body.priority,
    dueAt: body.dueAt,
    originLat: body.originLat,
    originLng: body.originLng,
    destLat: body.destLat,
    destLng: body.destLng,
  });
  if (!parsed.success) {
    return errorJson(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "参数不对");
  }

  try {
    const order = await orderService.createOrder(auth.ctx, parsed.data);
    return NextResponse.json({ data: order }, { status: 201 });
  } catch (error) {
    return errorJson(openApi.httpStatusOf(error), "CREATE_FAILED", openApi.apiMessageOf(error));
  }
}
