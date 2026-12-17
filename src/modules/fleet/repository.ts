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

// 司机 = 本公司 role 为 driver 的用户
export async function listDrivers(orgId: string) {
  return db.user.findMany({
    where: { organizationId: orgId, role: "driver" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}

export async function findDriverById(params: { orgId: string; id: string }) {
  return db.user.findFirst({
    where: { id: params.id, organizationId: params.orgId, role: "driver" },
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
    },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}
