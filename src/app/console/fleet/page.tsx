import { redirect } from "next/navigation";
import { ctxFromUser } from "@/lib/ctx";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/modules/iam/current-user";
import { canManageFleet, listFleet } from "@/modules/fleet/service";
import { DriverForm } from "./driver-form";
import { VehicleForm } from "./vehicle-form";

export const dynamic = "force-dynamic";

export default async function FleetPage() {
  const user = await requireUser();

  // 司机不能进车队管理：直接送回控制台概览
  if (!canManageFleet(user.role)) redirect("/console");

  const { vehicles, drivers } = await listFleet(ctxFromUser(user));

  return (
    <div className="mx-auto max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold">车队</h1>
        <p className="mt-1 text-sm text-slate-400">
          {vehicles.length} 辆车 · {drivers.length} 名司机 · 只显示 {user.organization.name}{" "}
          自己的车队
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <VehicleForm />
        <DriverForm />
      </div>

      <section className="mt-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">车辆</h2>
          <LinkToFleetHint />
        </div>
        {vehicles.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">还没有车辆，先在上面添加一辆。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] table-fixed text-left text-sm">
              <thead className="bg-slate-900/60 text-xs text-slate-400">
                <tr>
                  <th className="w-[130px] px-4 py-3 font-normal">车牌号</th>
                  <th className="w-[110px] px-4 py-3 font-normal">车型</th>
                  <th className="w-[110px] px-4 py-3 font-normal">载重</th>
                  <th className="px-4 py-3 font-normal">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-900/40">
                    <td className="truncate px-4 py-3 font-mono text-xs text-slate-100">
                      {v.plateNo}
                    </td>
                    <td className="truncate px-4 py-3 text-slate-300">
                      {v.vehicleType ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                      {v.capacityKg != null ? `${v.capacityKg} 公斤` : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={
                          v.isActive
                            ? "rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300"
                            : "rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-500"
                        }
                      >
                        {v.isActive ? "在用" : "停用"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="text-sm font-medium text-slate-300">司机</h2>
          <span className="text-xs text-slate-500">登录后只看得到派给自己的订单</span>
        </div>
        {drivers.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">还没有司机账号，先在上面创建一个。</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {drivers.map((d) => (
              <li className="flex items-center justify-between gap-3 px-5 py-3 text-sm" key={d.id}>
                <div className="min-w-0">
                  <p className="truncate text-slate-100">{d.name}</p>
                  <p className="truncate text-xs text-slate-500">{d.email}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-500">
                  加入于 {formatDateTime(d.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function LinkToFleetHint() {
  return <span className="text-xs text-slate-500">派单时只能选「在用」的车辆</span>;
}
