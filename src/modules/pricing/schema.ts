import { z } from "zod";

// 计费规则校验：规则名 + 起步价 + 单价 + 每公里/每公斤等参数。
// 金额一律以「元」填进来，Service 里转「分」存库（和运费字段一致）。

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

// 金额（元）：允许 0 到 100 万，可带两位小数；空 = 0
function yuanAmount(label: string) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label}要填数字` })
      .min(0, `${label}不能是负数`)
      .max(1_000_000, `${label}太大了`)
      .optional(),
  );
}

export const createPricingRuleSchema = z.object({
  name: requiredText("请填写规则名称", 50, "规则名称不能超过 50 个字"),
  // 规则类型：weight（按重量）| distance（按距离）| flat（固定价）
  type: z.enum(["weight", "distance", "flat"]).catch("weight"),
  baseFeeYuan: yuanAmount("起步价"),
  unitRateYuan: yuanAmount("单价"),
  // 重量规则：每公斤单价；距离规则：每公里单价；flat 固定价用 baseFeeYuan
  freeKg: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: "免费重量要填数字" })
      .int("免费重量要填整数")
      .min(0, "免费重量不能是负数")
      .max(100_000, "免费重量太大了")
      .optional(),
  ),
  note: optionalText(120, "说明不能超过 120 个字"),
});
export type CreatePricingRuleInput = z.infer<typeof createPricingRuleSchema>;

export const quoteOrderSchema = z.object({
  cargoWeightKg: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).max(100_000).optional(),
  ),
  distanceKm: z.preprocess(
    emptyToUndefined,
    z.coerce.number().min(0).max(10_000).optional(),
  ),
});
export type QuoteOrderInput = z.infer<typeof quoteOrderSchema>;
