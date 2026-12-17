import { z } from "zod";

const emptyToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;

function requiredText(emptyMessage: string, max: number, maxMessage: string) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(1, emptyMessage).max(max, maxMessage),
  );
}

// 客户线路价（对标 IDTMS 的线路价格）：给「某个客户 + 起点关键词 → 终点关键词」定一个运费
export const createCustomerRouteSchema = z.object({
  customerId: requiredText("请选择客户", 50, "客户参数不合法"),
  originKeyword: requiredText("请填写起点关键词", 30, "起点关键词不能超过 30 个字"),
  destKeyword: requiredText("请填写终点关键词", 30, "终点关键词不能超过 30 个字"),
  priceYuan: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: "线路运费要填数字" })
      .min(0, "线路运费不能是负数")
      .max(10_000_000, "线路运费太大了"),
  ),
  note: z.preprocess(emptyToUndefined, z.string().trim().max(100, "备注最多 100 字").optional()),
});
export type CreateCustomerRouteInput = z.infer<typeof createCustomerRouteSchema>;
