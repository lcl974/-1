import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/iam/current-user";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  // 已经登录的人不用再看登录页
  const user = await getCurrentUser();
  if (user) redirect(user.role === "driver" ? "/driver" : "/console");

  return <LoginForm />;
}
