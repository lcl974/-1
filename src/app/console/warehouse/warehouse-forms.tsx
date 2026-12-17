"use client";

import { useEffect, useRef, useActionState } from "react";
import {
  createItemAction,
  createWarehouseAction,
  stockAdjustAction,
  stockInAction,
  stockOutAction,
  type WarehouseActionState,
} from "@/modules/warehouse/actions";

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500";
const labelClass = "mb-1.5 block text-xs text-slate-400";
const cardClass = "rounded-2xl border border-slate-800 bg-slate-900/40 p-5";
const buttonClass =
  "rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50";

function Feedback({ state }: { state: WarehouseActionState }) {
  if (!state) return null;
  if ("error" in state) {
    return (
      <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
        {state.error}
      </p>
    );
  }
  return (
    <p className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
      {state.ok}
    </p>
  );
}

// 每次成功后清空表单（方便接着录下一条）
function useResetOnOk(ref: React.RefObject<HTMLFormElement | null>, state: WarehouseActionState) {
  useEffect(() => {
    if (state && "ok" in state) ref.current?.reset();
  }, [ref, state]);
}

export function WarehouseForm() {
  const [state, formAction, pending] = useActionState<WarehouseActionState, FormData>(
    createWarehouseAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetOnOk(formRef, state);

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加仓库</h2>
      <p className="mt-1 text-xs text-slate-500">同一家公司里仓库名不能重复。</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>
            仓库名 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：安吉中心仓" required />
        </label>
        <label className="block">
          <span className={labelClass}>地址（选填）</span>
          <input className={inputClass} name="address" placeholder="仓库地址" />
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加仓库"}
      </button>
    </form>
  );
}

export function ItemForm({ warehouses }: { warehouses: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState<WarehouseActionState, FormData>(
    createItemAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetOnOk(formRef, state);

  if (warehouses.length === 0) {
    return (
      <div className={`${cardClass} text-sm text-slate-500`}>
        先添加一个仓库，才能往里面放货物。
      </div>
    );
  }

  return (
    <form action={formAction} className={cardClass} ref={formRef}>
      <h2 className="text-sm font-medium text-slate-300">添加货物</h2>
      <p className="mt-1 text-xs text-slate-500">同一仓库里货物编码不能重复，初始库存为 0。</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={labelClass}>
            仓库 <span className="text-red-400">*</span>
          </span>
          <select className={inputClass} defaultValue="" name="warehouseId" required>
            <option disabled value="">
              请选择仓库
            </option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>
            货物编码 SKU <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="sku" placeholder="例如：YL-001" required />
        </label>
        <label className="block">
          <span className={labelClass}>单位（选填，默认「件」）</span>
          <input className={inputClass} name="unit" placeholder="件 / 箱 / 公斤" />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}>
            货物名称 <span className="text-red-400">*</span>
          </span>
          <input className={inputClass} name="name" placeholder="例如：瓶装饮用水 550ml" required />
        </label>
      </div>
      <Feedback state={state} />
      <button className={`${buttonClass} mt-4`} disabled={pending} type="submit">
        {pending ? "正在添加…" : "添加货物"}
      </button>
    </form>
  );
}

type ItemOption = { id: string; sku: string; name: string; unit: string; quantity: number };

export function StockForms({
  items,
  orders,
}: {
  items: ItemOption[];
  orders: { id: string; orderNo: string; customerName: string }[];
}) {
  const [inState, inAction, inPending] = useActionState<WarehouseActionState, FormData>(
    stockInAction,
    null,
  );
  const [outState, outAction, outPending] = useActionState<WarehouseActionState, FormData>(
    stockOutAction,
    null,
  );
  const [adjState, adjAction, adjPending] = useActionState<WarehouseActionState, FormData>(
    stockAdjustAction,
    null,
  );

  if (items.length === 0) {
    return (
      <div className={`${cardClass} text-sm text-slate-500`}>
        还没有货物。先在上面「添加货物」，再回来入库。
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <form action={inAction} className={cardClass}>
        <h2 className="text-sm font-medium text-slate-300">入库</h2>
        <p className="mt-1 text-xs text-slate-500">货物到了，库存增加。</p>
        <label className="mt-4 block">
          <span className={labelClass}>货物</span>
          <select className={inputClass} defaultValue="" name="itemId" required>
            <option disabled value="">
              请选择货物
            </option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.sku} · {i.name}（余 {i.quantity}
                {i.unit}）
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>数量</span>
          <input
            className={inputClass}
            inputMode="numeric"
            min={1}
            name="quantity"
            placeholder="例如：100"
            required
            type="number"
          />
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>备注（选填）</span>
          <input className={inputClass} name="reason" placeholder="例如：采购到货" />
        </label>
        <Feedback state={inState} />
        <button className={`${buttonClass} mt-4 w-full`} disabled={inPending} type="submit">
          {inPending ? "正在入库…" : "确认入库"}
        </button>
      </form>

      <form action={outAction} className={cardClass}>
        <h2 className="text-sm font-medium text-slate-300">出库</h2>
        <p className="mt-1 text-xs text-slate-500">库存不够时会拦住，不会扣成负数。</p>
        <label className="mt-4 block">
          <span className={labelClass}>货物</span>
          <select className={inputClass} defaultValue="" name="itemId" required>
            <option disabled value="">
              请选择货物
            </option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.sku} · {i.name}（余 {i.quantity}
                {i.unit}）
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>数量</span>
          <input
            className={inputClass}
            inputMode="numeric"
            min={1}
            name="quantity"
            placeholder="例如：10"
            required
            type="number"
          />
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>关联订单（选填）</span>
          <select className={inputClass} defaultValue="" name="orderId">
            <option value="">不关联订单</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNo} · {o.customerName}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>备注（选填）</span>
          <input className={inputClass} name="reason" placeholder="例如：发往订单" />
        </label>
        <Feedback state={outState} />
        <button className={`${buttonClass} mt-4 w-full`} disabled={outPending} type="submit">
          {outPending ? "正在出库…" : "确认出库"}
        </button>
      </form>

      <form action={adjAction} className={cardClass}>
        <h2 className="text-sm font-medium text-slate-300">调整</h2>
        <p className="mt-1 text-xs text-slate-500">盘点时用：正数加、负数减，调整后不能为负。</p>
        <label className="mt-4 block">
          <span className={labelClass}>货物</span>
          <select className={inputClass} defaultValue="" name="itemId" required>
            <option disabled value="">
              请选择货物
            </option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.sku} · {i.name}（余 {i.quantity}
                {i.unit}）
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>变化量（可正可负）</span>
          <input className={inputClass} name="quantity" placeholder="例如：-3 或 5" required type="number" />
        </label>
        <label className="mt-3 block">
          <span className={labelClass}>备注（选填）</span>
          <input className={inputClass} name="reason" placeholder="例如：盘点差异" />
        </label>
        <Feedback state={adjState} />
        <button className={`${buttonClass} mt-4 w-full`} disabled={adjPending} type="submit">
          {adjPending ? "正在调整…" : "确认调整"}
        </button>
      </form>
    </div>
  );
}
