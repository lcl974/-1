import Link from "next/link";
import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { requireUser } from "@/modules/iam/current-user";
import { canManageCustomers, listCustomers } from "@/modules/customer/service";
import { ContactForm, CustomerForm, PortalToggle } from "./customer-forms";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const user = await requireUser();
  const canManage = canManageCustomers(user.role);
  if (!canManage) redirect("/console");

  const customers = await listCustomers(ctxFromUser(user));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">客户</h1>
        <p className="mt-1 text-sm text-slate-400">
          共 {customers.length} 家客户 · 建档后建单时可以直接选客户，联系人随客户一起管
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CustomerForm />
        <ContactForm customers={customers.map((c) => ({ id: c.id, name: c.name }))} />
      </div>

      <div className="space-y-4">
        {customers.length === 0 ? (
          <p className="rounded-2xl border border-slate-800 p-10 text-center text-sm text-slate-500">
            还没有客户，先在上面添加一家。
          </p>
        ) : (
          customers.map((c) => (
            <div key={c.id} className="rounded-2xl border border-slate-800 bg-slate-900/30 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-medium text-slate-100">{c.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.phone || "未填电话"} · {c.address || "未填地址"} · 共 {c._count.orders} 单
                  </p>
                  {c.note && <p className="mt-1 text-xs text-slate-400">{c.note}</p>}
                  <Link
                    className="mt-2 inline-block text-xs text-indigo-300 hover:text-indigo-200"
                    href={`/console/orders?customer=${encodeURIComponent(c.name)}`}
                  >
                    看这家的订单 →
                  </Link>
                </div>
                <div className="min-w-0">
                  <PortalToggle
                    customerId={c.id}
                    enabled={Boolean(c.portalToken)}
                    portalToken={c.portalToken}
                  />
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs text-slate-500">联系人</p>
                {c.contacts.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-600">还没有联系人。</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {c.contacts.map((ct) => (
                      <li
                        key={ct.id}
                        className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-300"
                      >
                        {ct.name}
                        {ct.isPrimary && (
                          <span className="ml-1 rounded bg-indigo-500/20 px-1 text-[10px] text-indigo-300">
                            主联系人
                          </span>
                        )}
                        <span className="ml-2 text-slate-500">{ct.phone}</span>
                        {ct.title && <span className="ml-1 text-slate-600">· {ct.title}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
