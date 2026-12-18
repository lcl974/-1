import { db } from "@/lib/db";

// Repository：车队相关的数据库读写，全部带 organizationId

export async function listVehicles(orgId: string) {
  return db.vehicle.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "asc" },
  });
}

export async function findVehicleById(params: { orgId: string; id: string }) {
  return db.vehicle.findFirst({
    where: { id: params.id, organizationId: params.orgId },
  });
}

export async function findVehicleByPlate(params: { orgId: string; plateNo: string }) {
  return db.vehicle.findFirst({
    where: { organizationId: params.orgId, plateNo: params.plateNo },
  });
}

export async function insertVehicle(data: {
  orgId: string;
  plateNo: string;
  vehicleType?: string;
  capacityKg?: number;
}) {
  return db.vehicle.create({
    data: {
      organizationId: data.orgId,
      plateNo: data.plateNo,
      vehicleType: data.vehicleType,
      capacityKg: data.capacityKg,
    },
  });
}

// 司机 = 在当前机构里角色为 driver 的成员（一个人可以在别的机构是调度 / 老板）
export async function listDrivers(orgId: string) {
  return db.user.findMany({
    where: { memberships: { some: { organizationId: orgId, role: "driver" } } },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}

export async function findDriverById(params: { orgId: string; id: string }) {
  return db.user.findFirst({
    where: {
      id: params.id,
      memberships: { some: { organizationId: params.orgId, role: "driver" } },
    },
    select: { id: true, name: true },
  });
}

export async function findUserByEmail(email: string) {
  return db.user.findUnique({ where: { email }, select: { id: true } });
}

export async function insertDriver(data: {
  orgId: string;
  name: string;
  email: string;
  passwordHash: string;
}) {
  return db.user.create({
    data: {
      organizationId: data.orgId,
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      // 角色写死成 driver：用户填的字段里没有 role，传不进来
      role: "driver",
      // 权限来源是 Membership：在这个机构里是司机
      memberships: { create: { organizationId: data.orgId, role: "driver" } },
    },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}

// ===== 位置上报 =====
export async function insertPosition(data: {
  orgId: string;
  driverId: string;
  orderId?: string | null;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
}) {
  return db.vehiclePosition.create({
    data: {
      organizationId: data.orgId,
      driverId: data.driverId,
      orderId: data.orderId ?? null,
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy ?? null,
    },
  });
}

// 每个司机最近一条位置（调度看板 / 推荐司机用）
// 先按时间倒序取最近 200 条，再在内存里按司机去重（同一司机可能连报好几次）
export async function latestPositions(orgId: string) {
  const rows = await db.vehiclePosition.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { driver: { select: { name: true } } },
  });
  const seen = new Set<string>();
  return rows.filter((r) => {
    if (seen.has(r.driverId)) return false;
    seen.add(r.driverId);
    return true;
  });
}
