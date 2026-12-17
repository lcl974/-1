import { isOrderStatus, STATUS_LABEL } from "../state-machine";

// 状态小标签：不同状态不同颜色，一眼分得清
const STYLE: Record<string, string> = {
  created: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  assigned: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  in_transit: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  loaded: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  arriving: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  delivered: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  cancelled: "border-slate-600 bg-slate-800/60 text-slate-400",
};

export function StatusBadge({ status }: { status: string }) {
  const label = isOrderStatus(status) ? STATUS_LABEL[status] : status;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs ${
        STYLE[status] ?? "border-slate-700 text-slate-400"
      }`}
    >
      {label}
    </span>
  );
}
