// 订单优先级：对标 IDTMS 的「优先级 / 加急 / 特急」。
// 只影响显示颜色、排序和搜索筛选；不参与状态流转（状态规则仍只在 state-machine.ts）。
export const ORDER_PRIORITIES = ["normal", "urgent", "high"] as const;
export type OrderPriority = (typeof ORDER_PRIORITIES)[number];

export const PRIORITY_LABEL: Record<OrderPriority, string> = {
  normal: "普通",
  urgent: "加急",
  high: "特急",
};

// 数字越大越优先：列表排序时特急排前面
export const PRIORITY_WEIGHT: Record<OrderPriority, number> = {
  normal: 0,
  urgent: 1,
  high: 2,
};

export function isOrderPriority(value: unknown): value is OrderPriority {
  return typeof value === "string" && (ORDER_PRIORITIES as readonly string[]).includes(value);
}

// 优先级徽标的配色（页面直接用，不在页面里散落一堆 if）
export const PRIORITY_BADGE_CLASS: Record<OrderPriority, string> = {
  normal: "border-slate-700 bg-slate-800/60 text-slate-300",
  urgent: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  high: "border-red-500/40 bg-red-500/15 text-red-300",
};
