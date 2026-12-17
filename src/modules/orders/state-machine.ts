// 订单状态机：全项目只有这一处定义"哪个状态能去哪"。
// - 页面只调用 nextStatuses() 决定显示哪几个按钮
// - Service 用 canTransition() 做最终校验（按钮能伪造，校验不能省）
//
// V3（司机端）：新增「已装车」「到达卸货点」两个节点
// 待处理 → 已派单 → 运输中 → 已装车 → 到达卸货点 → 已送达
// 待处理 / 已派单 / 运输中 / 已装车 / 到达卸货点 都可以取消
// 以后再加新节点，只改这个文件。

export const ORDER_STATUSES = [
  "created",
  "assigned",
  "in_transit",
  "loaded",
  "arriving",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  created: "待处理",
  assigned: "已派单",
  in_transit: "运输中",
  loaded: "已装车",
  arriving: "到达卸货点",
  delivered: "已送达",
  cancelled: "已取消",
};

// "从哪个状态 → 到哪个状态" 时，页面按钮上写什么字
const TRANSITION_LABEL: Record<string, string> = {
  "created->assigned": "派单",
  "created->cancelled": "取消订单",
  "assigned->in_transit": "开始运输",
  "assigned->cancelled": "取消订单",
  "in_transit->loaded": "已装车",
  "in_transit->cancelled": "取消订单",
  "loaded->arriving": "到达卸货点",
  "loaded->cancelled": "取消订单",
  "arriving->delivered": "确认送达",
  "arriving->cancelled": "取消订单",
};

// 每一种状态允许去哪。空数组 = 结束了，不能再动。
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  created: ["assigned", "cancelled"],
  assigned: ["in_transit", "cancelled"],
  in_transit: ["loaded", "cancelled"],
  loaded: ["arriving", "cancelled"],
  arriving: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function nextStatuses(from: string): OrderStatus[] {
  return isOrderStatus(from) ? TRANSITIONS[from] : [];
}

// 哪些状态可以取消：从这个表里"能走到 cancelled"的那些。
// 批量取消用它来判断"勾选里的单有没有不能取消的"——规则仍只在这里。
export const CANCELLABLE_STATUSES: OrderStatus[] = ORDER_STATUSES.filter(
  (s) => canTransition(s, "cancelled"),
);

export function canTransition(from: string, to: string): boolean {
  return isOrderStatus(from) && isOrderStatus(to) && TRANSITIONS[from].includes(to);
}

export function transitionLabel(from: string, to: string): string {
  return TRANSITION_LABEL[`${from}->${to}`] ?? (isOrderStatus(to) ? STATUS_LABEL[to] : to);
}

// 订单动态时间线里「做了什么」的标题：统一由状态机构造，页面不再自己拼文案
export function activityTitle(activity: {
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
}): string {
  if (activity.type === "created") return "创建了订单";
  if (activity.type === "assigned") {
    return `${activity.fromStatus === "assigned" ? "重新派单" : "派单"}：${activity.note ?? ""}`;
  }
  if (activity.fromStatus && activity.toStatus) {
    return `${transitionLabel(activity.fromStatus, activity.toStatus)}「${STATUS_LABEL[activity.toStatus as OrderStatus]}」`;
  }
  if (activity.toStatus) return `更新为「${activity.toStatus}」`;
  return "更新了订单";
}
