// 按距离 / 载重推荐司机（阶段 4 的"简单推荐"）：
// 不引入算法库，只用「订单起点坐标 ↔ 司机最近上报位置」的球面直线距离，
// 再叠加「载重够不够」「手上有几单在途」两个简单扣分项，给出一个排序和一句理由。
// 没有坐标的司机也保留在列表里，只是标「无位置」，排在后面。

export type DriverCandidate = {
  id: string;
  name: string;
  // 司机最近一次上报的位置（没有就是 null）
  lat: number | null;
  lng: number | null;
  // 当前位置上报时间（ISO 字符串，方便直接传给客户端组件）
  reportedAt: string | null;
  // 手上有几单还没送达（assigned / in_transit / loaded / arriving）
  activeOrders: number;
  // 司机当前挂的车辆载重（取最近一单的车；查不到就是 null）
  vehicleCapacityKg: number | null;
};

export type DriverRecommendation = {
  driverId: string;
  score: number;
  distanceKm: number | null;
  reasons: string[];
};

// 两点球面距离（Haversine），返回公里，保留 1 位小数
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
}

// 给某个订单的起点算一份司机推荐排序。
// order: 订单起点坐标 + 重量；drivers: 候选司机。
export function recommendDrivers(
  order: {
    originLat: number | null;
    originLng: number | null;
    cargoWeightKg: number | null;
  },
  drivers: DriverCandidate[],
): DriverRecommendation[] {
  const hasOrigin = order.originLat != null && order.originLng != null;

  const rows = drivers.map((d) => {
    const reasons: string[] = [];
    let score = 100;

    // 1) 距离：有起点坐标 + 司机有位置才算；每公里扣 1 分，最多扣 60
    let distance: number | null = null;
    if (hasOrigin && d.lat != null && d.lng != null) {
      distance = distanceKm(
        { lat: order.originLat!, lng: order.originLng! },
        { lat: d.lat, lng: d.lng },
      );
      score -= Math.min(60, distance);
      reasons.push(`距起点 ${distance} 公里`);
    } else if (hasOrigin && (d.lat == null || d.lng == null)) {
      score -= 15;
      reasons.push("还没有上报位置");
    }

    // 2) 载重：货物重量超过车辆载重 → 明显扣分；能装下 → 小加分
    if (order.cargoWeightKg != null && d.vehicleCapacityKg != null) {
      if (d.vehicleCapacityKg < order.cargoWeightKg) {
        score -= 40;
        reasons.push(`载重 ${d.vehicleCapacityKg}kg 不够（货 ${order.cargoWeightKg}kg）`);
      } else {
        score += 5;
        reasons.push(`载重 ${d.vehicleCapacityKg}kg 装得下`);
      }
    }

    // 3) 手上有几单：每单扣 10 分，减到 0 为止
    if (d.activeOrders > 0) {
      score -= Math.min(30, d.activeOrders * 10);
      reasons.push(`手上有 ${d.activeOrders} 单在途`);
    } else {
      reasons.push("当前空闲");
    }

    return {
      driverId: d.id,
      score: Math.max(0, Math.min(100, Math.round(score))),
      distanceKm: distance,
      reasons,
    };
  });

  // 分数从高到低；同分时距离近的在前，再按名字兜底
  return rows.sort((x, y) => {
    if (y.score !== x.score) return y.score - x.score;
    const dx = x.distanceKm ?? Infinity;
    const dy = y.distanceKm ?? Infinity;
    if (dx !== dy) return dx - dy;
    return x.driverId.localeCompare(y.driverId);
  });
}

// 两段坐标的直线距离（公里）；任一端没有坐标就返回 null。
// 建单时用来估计货物从起点到终点的距离，给「按距离」的计费规则用。
export function distanceBetweenCoords(
  a: { lat: number | null; lng: number | null },
  b: { lat: number | null; lng: number | null },
): number | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  return distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
}
