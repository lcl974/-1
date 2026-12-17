// 订单优先级徽标：普通不显示徽标（省得列表太花），加急 / 特急显示。
import {
  PRIORITY_BADGE_CLASS,
  PRIORITY_LABEL,
  isOrderPriority,
} from "../priority";

export function PriorityBadge({ priority }: { priority: string }) {
  if (!isOrderPriority(priority) || priority === "normal") return null;
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] leading-none ${PRIORITY_BADGE_CLASS[priority]}`}
    >
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
