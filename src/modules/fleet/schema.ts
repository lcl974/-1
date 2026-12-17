import { z } from "zod";

// 车队模块的输入校验：添加车辆、创建司机账号

const emptyToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;

export const createVehicleSchema = z.object({
  plateNo: z
    .string({ error: "请填写车牌号" })
    .trim()
    .min(5, "车牌号至少 5 位")
    .max(12, "车牌号太长了")
    // 去掉空格、字母转大写：" 浙e 8k521 " → "浙E8K521"
    .transform((s) => s.replace(/\s+/g, "").toUpperCase()),
  vehicleType: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(20, "车型太长了").optional(),
  ),
  capacityKg: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: "载重要填数字" })
      .int("载重要填整数")
      .min(1, "载重不能小于 1 公斤")
      .max(100000, "载重不能大于 100000 公斤")
      .optional(),
  ),
});

export const createDriverSchema = z.object({
  name: z
    .string({ error: "请填写司机姓名" })
    .trim()
    .min(1, "请填写司机姓名")
    .max(30, "姓名太长了"),
  email: z.string({ error: "请填写邮箱" }).trim().email("邮箱格式不对"),
  password: z
    .string({ error: "请填写初始密码" })
    .min(8, "初始密码至少 8 位")
    .max(72, "密码太长了"),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type CreateDriverInput = z.infer<typeof createDriverSchema>;
