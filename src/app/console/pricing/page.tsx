import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { canManagePricing, listPricingRules } from "@/modules/pricing/service";
import { QuoteForm, RuleForm, RuleList } from "./pricing-forms";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await requireUser();
  if (!canManagePricing(user.role)) redirect("/console");

  const rules = await listPricingRules(ctxFromUser(user));
  const activeCount = rules.filter((r) => r.isActive).length;

  return (
    <div className="mx-auto max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold">计价</h1>
        <p className="mt-1 text-sm text-slate-400">
          {rules.length} 条规则，其中 {activeCount} 条启用 · 只显示 {user.organization.name}{" "}
          自己的规则
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            className="inline-block rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            href="/console/pricing/statement"
          >
            查看对账单 →
          </Link>
          <Link
            className="inline-block rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            href="/console/pricing/routes"
          >
            客户线路价 →
          </Link>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        <RuleForm />
        <QuoteForm />
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">计费规则</h2>
          <span className="text-xs text-slate-500">共 {rules.length} 条</span>
        </div>
        <RuleList rules={rules} />
      </section>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        建单时「运费」留空：会自动按启用规则算一个推荐价写进订单；手填的运费优先，不会被覆盖。
      </p>
    </div>
  );
}
