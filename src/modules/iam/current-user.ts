import { redirect } from "next/navigation";
import { getSessionUser } from "./session";

// 页面里要知道"现在是谁"：用 getCurrentUser()，没登录返回 null
export async function getCurrentUser() {
  return getSessionUser();
}

// 页面要求必须登录：没登录直接踢到登录页
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
