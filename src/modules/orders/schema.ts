import { z } from "zod";

// 用户填进来的所有东西，先过这里。
// 表单上写 required 只是体验，这里才是真正拦得住的地方。

// 表单里"没填"是空字符串；转成 undefined，这样选填项才能留空
const emptyToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;

function optionalText(max: number, message: string) {
  return z.preprocess(emptyToUndefined, z.string().trim().max(max, message).optional());
}

function optionalInt(label: string, min: number, max: number) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label}要填数字` })
      .int(`${label}要填整数`)
      .min(min, `${label}不能小于 ${min}`)
      .max(max, `${label}不能大于 ${max}`)
      .optional(),
  );
}

export const createOrderSchema = z.object({
  customerName: z
    .string({ error: "请填写客户名称" })
    .trim()
    .min(1, "请填写客户名称")
    .max(50, "客户名称太长了"),
  customerPhone: optionalText(30, "客户电话太长了"),
  cargoName: z
    .string({ error: "请填写货物名称" })
    .trim()
    .min(1, "请填写货物名称")
    .max(50, "货物名称太长了"),
  cargoWeightKg: optionalInt("重量", 1, 100000),
  originAddress: z
    .string({ error: "请填写起点地址" })
    .trim()
    .min(2, "起点地址至少 2 个字")
    .max(120, "起点地址太长了"),
  destAddress: z
    .string({ error: "请填写终点地址" })
    .trim()
    .min(2, "终点地址至少 2 个字")
    .max(120, "终点地址太长了"),
  // 用户填"元"，Service 里转成"分"存库
  amountYuan: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: "运费要填数字" })
      .min(0, "运费不能是负数")
      .max(10_000_000, "运费太大了")
      .optional(),
  ),
  remark: optionalText(200, "备注最多 200 字"),
});

export const changeStatusSchema = z.object({
  orderId: z.string().min(1, "缺少订单编号"),
  to: z.string().min(1, "缺少目标状态"),
  note: optionalText(200, "备注最多 200 字"),
});

// 列表页的网址参数不可信（用户能随便改 ?status=hack&page=-5），一律兜底
export const listOrdersQuerySchema = z.object({
  status: z
    .enum(["all", "created", "in_transit", "delivered", "cancelled"])
    .catch("all"),
  page: z.coerce.number().int().min(1).catch(1),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
