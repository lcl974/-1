import { z } from "zod";

// 用户填进来的所有东西，先过这里。
// 表单上写 required 只是体验，这里才是真正拦得住的地方。

// 表单里"没填"是空字符串；转成 undefined，这样选填项才能留空
const emptyToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;

// 必填文本：表单里没这个字段时 FormData.get 返回 null，先转成空串，
// 这样一定会走到我们写的中文提示，而不是 Zod 默认的英文。
function requiredText(
  emptyMessage: string,
  min: number,
  minMessage: string,
  max: number,
  maxMessage: string,
) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(min, minMessage).max(max, maxMessage),
  );
}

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

// 可选坐标：留空 = 不填；填了就要在合法范围内
function optionalCoord(label: string, min: number, max: number) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label}要填数字` })
      .min(min, `${label}要在 ${min} 到 ${max} 之间`)
      .max(max, `${label}要在 ${min} 到 ${max} 之间`)
      .optional(),
  );
}

export const createOrderSchema = z.object({
  // 从客户列表里选（可空：手填客户名时不用）
  customerId: optionalText(50, "客户参数不合法"),
  customerName: requiredText("请填写客户名称", 1, "请填写客户名称", 50, "客户名称太长了"),
  customerPhone: optionalText(30, "客户电话太长了"),
  cargoName: requiredText("请填写货物名称", 1, "请填写货物名称", 50, "货物名称太长了"),
  cargoWeightKg: optionalInt("重量", 1, 100000),
  originAddress: requiredText(
    "请填写起点地址",
    2,
    "起点地址至少 2 个字",
    120,
    "起点地址太长了",
  ),
  destAddress: requiredText(
    "请填写终点地址",
    2,
    "终点地址至少 2 个字",
    120,
    "终点地址太长了",
  ),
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
  // 优先级（对标 IDTMS 的「优先级 / 加急」）：选填，不填默认普通
  priority: z.preprocess(
    (v) => (v == null || v === "" ? undefined : v),
    z.enum(["normal", "urgent", "high"], { error: "优先级只能是普通 / 加急 / 特急" }).optional(),
  ),
  // 要求送达时间（选填）：<input type="datetime-local"> 传 `YYYY-MM-DDTHH:mm`，按北京时间理解
  dueAt: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "要求送达时间格式不对")
      .refine((v) => !Number.isNaN(Date.parse(v + ":00+08:00")), "要求送达时间不是合法时间")
      .optional(),
  ),
  // 起终点坐标（可选）：调度看板在坐标网格上画点用
  originLat: optionalCoord("起点纬度", -90, 90),
  originLng: optionalCoord("起点经度", -180, 180),
  destLat: optionalCoord("终点纬度", -90, 90),
  destLng: optionalCoord("终点经度", -180, 180),
});

export const changeStatusSchema = z.object({
  orderId: requiredText("缺少订单编号", 1, "缺少订单编号", 100, "订单编号太长了"),
  to: requiredText("缺少目标状态", 1, "缺少目标状态", 50, "目标状态不对"),
  note: optionalText(200, "备注最多 200 字"),
});

// 派单 / 改派（派单页）：可以一次勾选多单，但必须指定一名本公司的司机和一辆在用的车
// 表单里每个勾选框都叫 orderIds，提交上来是数组；去重和"必须真的是本公司的单"由 Service 再查
export const dispatchOrdersSchema = z.object({
  orderIds: z.preprocess(
    (v) => {
      const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      return raw
        .map((s) => (typeof s === "string" ? s.trim() : ""))
        .filter((s) => s !== "");
    },
    z
      .array(z.string().max(100, "订单编号太长了"))
      .min(1, "请先勾选要派单的订单")
      .max(50, "一次最多派 50 单"),
  ),
  driverId: requiredText("请选择司机", 1, "请选择司机", 100, "司机参数不对"),
  vehicleId: requiredText("请选择车辆", 1, "请选择车辆", 100, "车辆参数不对"),
});

// 搜索框里打的关键词：去掉首尾空格，太长截断，没填就是空串
// 空串在 Repository 里会被当成"不搜索"，所以不用区分 undefined
// 用 .catch 兜底：手改网址塞超长内容时截断，而不是抛错变成 500
const searchText = (max = 50) =>
  z
    .string()
    .trim()
    .max(max)
    .catch("")
    .transform((s) => s.slice(0, max));

// 批量取消（订单列表页）：勾选多单一起取消，状态可以是待处理 / 已派单 / 运输中
// 同一批里允许混着不同状态（都能取消），但"这单是不是本公司的、能不能取消"由 Service 再查
// 取消原因（对标 IDTMS 的取消原因）：选填，会写进订单动态
export const CANCEL_REASONS = [
  "客户主动取消",
  "运输需求变更",
  "车辆 / 运力不足",
  "价格未谈拢",
  "其他原因",
] as const;

export const cancelOrdersSchema = z.object({
  orderIds: z.preprocess(
    (v) => {
      const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
      return raw
        .map((s) => (typeof s === "string" ? s.trim() : ""))
        .filter((s) => s !== "");
    },
    z
      .array(z.string().max(100, "订单编号太长了"))
      .min(1, "请先勾选要取消的订单")
      .max(50, "一次最多取消 50 单"),
  ),
  reason: z.preprocess(
    (v) => (v == null || v === "" ? undefined : v),
    z.enum(CANCEL_REASONS, { error: "取消原因不对" }).optional(),
  ),
});

// 列表页的网址参数不可信（用户能随便改 ?status=hack&page=-5），一律兜底
export const listOrdersQuerySchema = z.object({
  status: z
    .enum([
      "all",
      "created",
      "assigned",
      "in_transit",
      "loaded",
      "arriving",
      "delivered",
      "cancelled",
    ])
    .catch("all"),
  q: searchText(50).optional(),
  customer: searchText(50).optional(),
  // 优先级筛选：all = 不筛
  priority: z.enum(["all", "normal", "urgent", "high"]).catch("all"),
  page: z.coerce.number().int().min(1).catch(1),
});

// 取消原因：列表页的「取消选中订单」旁边选，也会写进订单动态
export type CancelReason = (typeof CANCEL_REASONS)[number];

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;
export type DispatchOrdersInput = z.infer<typeof dispatchOrdersSchema>;
export type CancelOrdersInput = z.infer<typeof cancelOrdersSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
