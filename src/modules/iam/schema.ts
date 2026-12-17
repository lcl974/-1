import { z } from "zod";

// 所有"用户填进来"的东西，先过这里。
// 前端校验为了体验，这里校验为了安全——前端能绕过，这里不能。

export const registerSchema = z.object({
  orgName: z.string().trim().min(2, "公司名称至少 2 个字").max(50, "公司名称太长了"),
  name: z.string().trim().min(1, "请填写你的名字").max(30, "名字太长了"),
  email: z.string().trim().email("邮箱格式不对"),
  password: z.string().min(8, "密码至少 8 位").max(72, "密码太长了"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("邮箱格式不对"),
  password: z.string().min(1, "请输入密码"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
