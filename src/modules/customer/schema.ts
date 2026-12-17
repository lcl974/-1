import { z } from "zod";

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

export const createCustomerSchema = z.object({
  name: requiredText("请填写客户名称", 50, "客户名称不能超过 50 个字"),
  phone: optionalText(30, "电话不能超过 30 个字"),
  address: optionalText(120, "地址不能超过 120 个字"),
  note: optionalText(200, "备注不能超过 200 个字"),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const createContactSchema = z.object({
  customerId: requiredText("请选择客户", 50, "客户参数不合法"),
  name: requiredText("请填写联系人姓名", 30, "联系人姓名不能超过 30 个字"),
  phone: requiredText("请填写联系人电话", 30, "联系人电话不能超过 30 个字"),
  title: optionalText(30, "职务 / 部门不能超过 30 个字"),
  isPrimary: z.preprocess((v) => v === "on" || v === "true", z.boolean()).catch(false),
});
export type CreateContactInput = z.infer<typeof createContactSchema>;
