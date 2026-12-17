// 坐标网格：不依赖外部地图瓦片，把有经纬度的订单起终点画成一个相对位置图。
// 做法：取所有点的经纬度范围，归一化到 0~100 的网格坐标，再画 SVG。
import { STATUS_LABEL, type OrderStatus } from "@/modules/orders/state-machine";

type CoordOrder = {
  id: string;
  orderNo: string;
  status: string;
  originLat: number | null;
  originLng: number | null;
  destLat: number | null;
  destLng: number | null;
};

type Point = { x: number; y: number; lat: number; lng: number };

// 把经纬度归一化到 SVG 的 [0,100] 范围；只有一个点/没有点范围时兜底
function normalize(
  orders: CoordOrder[],
): { map: (lat: number, lng: number) => Point | null } {
  const pts: { lat: number; lng: number }[] = [];
  for (const o of orders) {
    if (o.originLat != null && o.originLng != null) {
      pts.push({ lat: o.originLat, lng: o.originLng });
    }
    if (o.destLat != null && o.destLng != null) {
      pts.push({ lat: o.destLat, lng: o.destLng });
    }
  }
  if (pts.length === 0) return { map: () => null };

  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  // 留 10% 边距；范围为 0 时（只有一个点）给个兜底
  const latRange = maxLat - minLat || 0.01;
  const lngRange = maxLng - minLng || 0.01;

  return {
    map: (lat, lng) => ({
      x: 10 + ((lng - minLng) / lngRange) * 80,
      y: 90 - ((lat - minLat) / latRange) * 80,
      lat,
      lng,
    }),
  };
}

export function CoordGrid({ orders }: { orders: CoordOrder[] }) {
  const { map } = normalize(orders);
  const visible = orders.filter(
    (o) => o.originLat != null && o.originLng != null && o.destLat != null && o.destLng != null,
  );

  if (visible.length === 0) {
    return (
      <p className="mt-3 text-sm text-slate-500">
        还没有填了坐标的在途订单。新建订单时在「起点纬度/经度」和「终点纬度/经度」里填上，这里就会出现。
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/40">
      <svg className="h-[360px] w-full min-w-[520px]" role="img" viewBox="0 0 100 100">
        {/* 网格线 */}
        {[20, 40, 60, 80].map((g) => (
          <g key={g}>
            <line stroke="#1e293b" strokeWidth="0.3" x1={g} x2={g} y1="0" y2="100" />
            <line stroke="#1e293b" strokeWidth="0.3" x1="0" x2="100" y1={g} y2={g} />
          </g>
        ))}

        {visible.map((o) => {
          const a = map(o.originLat!, o.originLng!);
          const b = map(o.destLat!, o.destLng!);
          if (!a || !b) return null;
          const color = STATUS_LABEL[o.status as OrderStatus] ? "#38bdf8" : "#94a3b8";
          return (
            <g key={o.id}>
              <line stroke={color} strokeOpacity="0.6" strokeWidth="0.6" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {/* 起点：圆点 */}
              <circle cx={a.x} cy={a.y} fill={color} r="1.8" />
              {/* 终点：方块 */}
              <rect fill="#f8fafc" height="3.2" width="3.2" x={b.x - 1.6} y={b.y - 1.6} />
              <text fill="#94a3b8" fontSize="2.6" x={a.x + 2.4} y={a.y - 1.5}>
                {o.orderNo.slice(-4)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
