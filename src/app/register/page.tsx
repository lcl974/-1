import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/iam/current-user";
import { RegisterForm } from "./register-form";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "driver" ? "/driver" : "/console");

  return <RegisterForm />;
}
