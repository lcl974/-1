import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import * as openApi from "@/modules/openapi/service";
import {
  ApiKeyForm,
  ToggleKeyButton,
  ToggleWebhookButton,
  WebhookForm,
} from "./developers-forms";

export const dynamic = "force-dynamic";

const API_EXAMPLES = [
  {
    title: "查订单",
    code: `curl -H "Authorization: Bearer $YUNCE_KEY" \\
  "${"http://localhost:3000"}/api/v1/orders?limit=20"`,
  },
  {
    title: "建订单",
    code: `curl -X POST -H "Authorization: Bearer $YUNCE_KEY" \\
  -H "Content-Type: application/json" -d '{
    "customerName":"城东便利店","cargoName":"饮料 10 箱",
    "originAddress":"安吉中心仓","destAddress":"城东大道 1 号",
    "dueAt":"2026-12-18T10:00"
  }' ${"http://localhost:3000"}/api/v1/orders`,
  },
  {
    title: "推进状态",
    code: `curl -X POST -H "Authorization: Bearer $YUNCE_KEY" \\
  -H "Content-Type: application/json" -d '{"to":"in_transit"}' \\
  ${"http://localhost:3000"}/api/v1/orders/<订单id>/status`,
  },
];

export default async function DevelopersPage() {
  const user = await requireUser();
  if (!openApi.canManageOpenApi(user.role)) redirect("/console");
  const ctx = ctxFromUser(user);

  const [keys, hooks] = await Promise.all([
    openApi.listApiKeys(ctx),
    openApi.listWebhooks(ctx),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">开放接口</h1>
        <p className="mt-1 text-sm text-slate-400">
          给外部系统（ERP / 小程序 / 自己的脚本）对接用：API Key 调 REST API，Webhook 接收订单事件
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ApiKeyForm />
        <WebhookForm />
      </div>

      <section>
        <h2 className="text-sm font-medium text-slate-300">我的 API Key</h2>
        {keys.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-slate-800 p-8 text-center text-sm text-slate-500">
            还没有 API Key。
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {keys.map((k) => (
              <li
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/30 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-slate-100">
                    {k.name}
                    {!k.isActive && (
                      <span className="ml-2 rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                        已停用
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono">{k.prefix}</span> · 权限 {k.scopes} ·{" "}
                    {k.lastUsedAt ? `最近使用 ${formatDateTime(k.lastUsedAt)}` : "从未使用"}
                  </p>
                </div>
                <ToggleKeyButton id={k.id} isActive={k.isActive} name={k.name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-medium text-slate-300">我的 Webhook</h2>
        {hooks.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-slate-800 p-8 text-center text-sm text-slate-500">
            还没有 Webhook。
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {hooks.map((h) => (
              <li key={h.id} className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-all text-sm text-slate-100">{h.url}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      事件：{h.events} · 签名密钥：<span className="font-mono">{h.secret}</span>
                      {!h.isActive && " · 已停用"}
                    </p>
                  </div>
                  <ToggleWebhookButton id={h.id} isActive={h.isActive} url={h.url} />
                </div>
                {h.deliveries.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-slate-800 pt-2">
                    {h.deliveries.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={
                            d.ok
                              ? "rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300"
                              : "rounded bg-red-500/15 px-1.5 py-0.5 text-red-300"
                          }
                        >
                          {d.ok ? "成功" : "失败"} {d.statusCode ?? ""}
                        </span>
                        <span className="text-slate-400">{d.event}</span>
                        <span className="text-slate-600">{formatDateTime(d.createdAt)}</span>
                        {d.error && <span className="text-red-300">{d.error}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-medium text-slate-300">REST API 速查</h2>
        <p className="mt-1 text-xs text-slate-500">
          请求头带 <span className="font-mono">Authorization: Bearer &lt;你的 Key&gt;</span>。所有接口只返回你这家公司的数据。
        </p>
        <div className="mt-3 space-y-3">
          {API_EXAMPLES.map((ex) => (
            <div key={ex.title} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <p className="text-xs font-medium text-slate-300">{ex.title}</p>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-slate-400">
                {ex.code}
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
