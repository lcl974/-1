import { z } from "zod";

// 仓储模块的输入校验：和 orders / fleet 一样，表单上写 required 只是体验，这里才是真正拦得住的地方。

const emptyToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;

function requiredText(emptyMessage: string, max: number, maxMessage: string) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(1, emptyMessage).max(max, maxMessage),
  );
}

function optionalText(max: number, message: string) {
  return z.preprocess(emptyToUndefined, z.string().trim().max(max, message).optional());
}

function positiveInt(label: string, max: number) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label}要填数字` })
      .int(`${label}要填整数`)
      .min(1, `${label}必须大于 0`)
      .max(max, `${label}不能大于 ${max}`),
  );
}

function signedInt(label: string, min: number, max: number) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label}要填数字` })
      .int(`${label}要填整数`)
      .min(min, `${label}不能小于 ${min}`)
      .max(max, `${label}不能大于 ${max}`),
  );
}

export const createWarehouseSchema = z.object({
  name: requiredText("请填写仓库名称", 50, "仓库名称不能超过 50 个字"),
  address: optionalText(120, "地址不能超过 120 个字"),
});
export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;

export const createItemSchema = z.object({
  warehouseId: requiredText("请选择仓库", 50, "仓库参数不合法"),
  sku: requiredText("请填写货物编码", 40, "货物编码不能超过 40 个字"),
  name: requiredText("请填写货物名称", 60, "货物名称不能超过 60 个字"),
  unit: optionalText(10, "单位不能超过 10 个字"),
});
export type CreateItemInput = z.infer<typeof createItemSchema>;

export const stockInSchema = z.object({
  itemId: requiredText("请选择货物", 50, "货物参数不合法"),
  quantity: positiveInt("入库数量", 1_000_000),
  reason: optionalText(120, "备注不能超过 120 个字"),
});
export type StockInInput = z.infer<typeof stockInSchema>;

export const stockOutSchema = z.object({
  itemId: requiredText("请选择货物", 50, "货物参数不合法"),
  quantity: positiveInt("出库数量", 1_000_000),
  orderId: optionalText(50, "关联订单参数不合法"),
  reason: optionalText(120, "备注不能超过 120 个字"),
});
export type StockOutInput = z.infer<typeof stockOutSchema>;

export const stockAdjustSchema = z.object({
  itemId: requiredText("请选择货物", 50, "货物参数不合法"),
  quantity: signedInt("调整数量", -1_000_000, 1_000_000),
  reason: optionalText(120, "备注不能超过 120 个字"),
});
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
