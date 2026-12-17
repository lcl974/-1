// Ctx = 一次业务调用的"身份凭证"
// Service 函数的第一个参数永远是 ctx，所有查询都从 ctx.orgId 出发。
// 这样写不出"忘了过滤公司"的查询——代码里根本没有让人传裸 id 的口子。
export type Ctx = {
  orgId: string;
  userId: string;
  role: string;
};

// 从登录用户生成 ctx。只在这里把 organizationId 改名成 orgId，全项目统一叫法。
export function ctxFromUser(user: {
  id: string;
  organizationId: string;
  role: string;
}): Ctx {
  return { orgId: user.organizationId, userId: user.id, role: user.role };
}
