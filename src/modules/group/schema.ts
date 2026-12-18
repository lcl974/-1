import { z } from "zod";

export const ROLE_VALUES = ["owner", "dispatcher", "driver"] as const;

function requiredText(emptyMessage: string, max: number, maxMessage: string) {
  return z.preprocess(
    (v) => (v == null ? "" : v),
    z.string({ error: emptyMessage }).trim().min(1, emptyMessage).max(max, maxMessage),
  );
}

export const createBranchSchema = z.object({
  name: requiredText("请填写机构名称", 50, "机构名称太长了"),
});

export const addMemberSchema = z.object({
  organizationId: requiredText("请选择要加入的机构", 100, "机构参数不对"),
  email: z.preprocess(
    (v) => (v == null ? "" : v),
    z.string().trim().toLowerCase().email("邮箱格式不对"),
  ),
  role: z.enum(ROLE_VALUES, { error: "角色只能是老板 / 调度 / 司机" }),
});

export const updateMemberRoleSchema = z.object({
  membershipId: requiredText("缺少成员关系编号", 100, "成员参数不对"),
  role: z.enum(ROLE_VALUES, { error: "角色只能是老板 / 调度 / 司机" }),
});

export const removeMemberSchema = z.object({
  membershipId: requiredText("缺少成员关系编号", 100, "成员参数不对"),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type RemoveMemberInput = z.infer<typeof removeMemberSchema>;
