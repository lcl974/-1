"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createOrderAction, type OrderActionState } from "@/modules/orders/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";

type FieldProps = {
  label: string;
  name: string;
  placeholder: string;
  required?: boolean;
  inputMode?: "text" | "decimal" | "tel";
  type?: "text" | "datetime-local";
  hint?: string;
  wide?: boolean;
};

function Field({ label, name, placeholder, required, inputMode, type = "text", hint, wide }: FieldProps) {
  return (
    <label className={wide ? "block sm:col-span-2" : "block"}>
      <span className="mb-1.5 block text-xs text-slate-400">
        {label}
        {required ? (
          <span className="text-red-400"> *</span>
        ) : (
          <span className="text-slate-600">（选填）</span>
        )}
      </span>
      <input
        className={inputClass}
        inputMode={inputMode}
        name={name}
        placeholder={placeholder}
        required={required}
        type={type}
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-600">{hint}</span>}
    </label>
  );
}

export function NewOrderForm({
  customers,
}: {
  customers: { id: string; name: string; phone: string | null }[];
}) {
  const [state, formAction, pending] = useActionState<OrderActionState, FormData>(
    createOrderAction,
    null,
  );

  return (
    <form
      action={formAction}
      className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs text-slate-400">从客户档案里选（选填，选了就不用再填客户名称）</span>
          <select className={inputClass} defaultValue="" name="customerId">
            <option value="">— 不选，手填客户名称 —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.phone ? " · " + c.phone : ""}
              </option>
            ))}
          </select>
        </label>
        <Field label="客户名称" name="customerName" placeholder="例如：城东便利店" required />
        <Field
          inputMode="tel"
          label="客户电话"
          name="customerPhone"
          placeholder="13800001111"
        />
        <Field label="货物名称" name="cargoName" placeholder="例如：饮料 20 箱" required />
        <Field
          hint="只填数字"
          inputMode="decimal"
          label="重量（公斤）"
          name="cargoWeightKg"
          placeholder="240"
        />
        <Field
          label="起点地址"
          name="originAddress"
          placeholder="从哪装货"
          required
          wide
        />
        <Field
          label="终点地址"
          name="destAddress"
          placeholder="送到哪"
          required
          wide
        />
        <Field
          hint="填数字，可带两位小数"
          inputMode="decimal"
          label="运费（元）"
          name="amountYuan"
          placeholder="180"
        />
        <Field label="备注" name="remark" placeholder="例如：上午 10 点前送到" />
        <Field
          hint="过了这个时间还没送达会标「超时」并提醒调度"
          label="要求送达时间"
          name="dueAt"
          placeholder=""
          type="datetime-local"
        />
        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-400">优先级（选填）</span>
          <select className={inputClass} defaultValue="normal" name="priority">
            <option value="normal">普通</option>
            <option value="urgent">加急（列表排前面，橙色标记）</option>
            <option value="high">特急（最优先，红色标记）</option>
          </select>
          <span className="mt-1 block text-[11px] text-slate-600">
            加急 / 特急的订单在列表里自动排到最前面
          </span>
        </label>
        <Field
          hint="选填，调度看板用来在地图上定位起点"
          inputMode="decimal"
          label="起点纬度"
          name="originLat"
          placeholder="30.27"
        />
        <Field
          hint="选填"
          inputMode="decimal"
          label="起点经度"
          name="originLng"
          placeholder="120.15"
        />
        <Field
          hint="选填"
          inputMode="decimal"
          label="终点纬度"
          name="destLat"
          placeholder="30.28"
        />
        <Field
          hint="选填"
          inputMode="decimal"
          label="终点经度"
          name="destLng"
          placeholder="120.16"
        />

        {state?.error && (
          <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300 sm:col-span-2">
            {state.error}
          </p>
        )}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          className="rounded-lg bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "正在创建…" : "创建订单"}
        </button>
        <Link
          className="rounded-lg border border-slate-700 px-5 py-2.5 text-sm text-slate-300 hover:border-slate-500 hover:text-white"
          href="/console/orders"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
