"use client";

import Link from "next/link";
import { useActionState } from "react";
import { assignOrderAction, type OrderActionState } from "@/modules/orders/actions";

type DriverOption = { id: string; name: string };
type VehicleOption = { id: string; plateNo: string; vehicleType: string | null };

// 派单表单：只有老板 / 调度能看到（页面层先判断，Action 和 Service 还会再拦）
// 选司机 + 车辆 → 提交给 assignOrderAction → 订单变成"已派单"
export function AssignForm({
  orderId,
  drivers,
  vehicles,
  currentDriverId,
  currentVehicleId,
  reassign,
}: {
  orderId: string;
  drivers: DriverOption[];
  vehicles: VehicleOption[];
  currentDriverId: string | null;
  currentVehicleId: string | null;
  reassign: boolean;
}) {
  const [state, formAction, pending] = useActionState<OrderActionState, FormData>(
    assignOrderAction,
    null,
  );

  const selectClass =
    "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-50";

  const missing = drivers.length === 0 || vehicles.length === 0;

  if (missing) {
    return (
      <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs leading-relaxed text-amber-200/80">
        还没法派单：
        {drivers.length === 0 && "还没有司机账号"}
        {drivers.length === 0 && vehicles.length === 0 && "、"}
        {vehicles.length === 0 && "车队里还没有在用的车辆"}。
        <Link className="ml-1 text-indigo-300 hover:text-indigo-200" href="/console/fleet">
          去「车队」添加 →
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-4 space-y-3 border-t border-slate-800 pt-4">
      <input name="orderId" type="hidden" value={orderId} />

      <p className="text-xs text-slate-400">
        {reassign ? "改派给其他司机 / 车辆（订单会保持「已派单」）" : "选一名司机和一辆车，把订单派出去"}
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-500">司机</span>
          <select
            className={selectClass}
            defaultValue={currentDriverId ?? ""}
            key={`driver-${currentDriverId ?? "none"}`}
            name="driverId"
          >
            <option disabled value="">
              请选择司机
            </option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-slate-500">车辆</span>
          <select
            className={selectClass}
            defaultValue={currentVehicleId ?? ""}
            key={`vehicle-${currentVehicleId ?? "none"}`}
            name="vehicleId"
          >
            <option disabled value="">
              请选择车辆
            </option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNo}
                {v.vehicleType ? `（${v.vehicleType}）` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {state?.error && (
        <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {state.error}
        </p>
      )}

      <button
        className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-white disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "正在派单…" : reassign ? "重新派单" : "确认派单"}
      </button>
    </form>
  );
}
