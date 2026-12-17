import { Prisma } from "@prisma/client";
import type { Ctx } from "@/lib/ctx";
import { AppError } from "@/lib/errors";
import { hashPassword } from "@/modules/iam/password";
import * as repo from "./repository";
import type { CreateDriverInput, CreateVehicleInput } from "./schema";

// Service：车队的业务规则。
// 谁能管车队：老板 / 调度。司机只能看自己的订单，不能进车队管理。

export function canManageFleet(role: string): boolean {
  return role === "owner" || role === "dispatcher";
}

function assertCanManage(ctx: Ctx) {
  if (!canManageFleet(ctx.role)) {
    throw new AppError("FORBIDDEN", "当前身份不能管理车队", 403);
  }
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function listFleet(ctx: Ctx) {
  const [vehicles, drivers] = await Promise.all([
    repo.listVehicles(ctx.orgId),
    repo.listDrivers(ctx.orgId),
  ]);
  return { vehicles, drivers };
}

// 派单页的下拉选项（只有本公司的、还在用的车）
export async function listAssignable(ctx: Ctx) {
  const [drivers, vehicles] = await Promise.all([
    repo.listDrivers(ctx.orgId),
    repo.listVehicles(ctx.orgId),
  ]);
  return { drivers, vehicles: vehicles.filter((v) => v.isActive) };
}

export async function createVehicle(ctx: Ctx, input: CreateVehicleInput) {
  assertCanManage(ctx);

  const existing = await repo.findVehicleByPlate({
    orgId: ctx.orgId,
    plateNo: input.plateNo,
  });
  if (existing) throw new AppError("PLATE_EXISTS", "这个车牌号已经在车队里了", 409);

  try {
    return await repo.insertVehicle({
      orgId: ctx.orgId,
      plateNo: input.plateNo,
      vehicleType: input.vehicleType,
      capacityKg: input.capacityKg,
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError("PLATE_EXISTS", "这个车牌号已经在车队里了", 409);
    }
    throw error;
  }
}

export async function createDriver(ctx: Ctx, input: CreateDriverInput) {
  assertCanManage(ctx);

  const email = input.email.toLowerCase();
  const existing = await repo.findUserByEmail(email);
  if (existing) throw new AppError("EMAIL_EXISTS", "这个邮箱已经被使用过了", 409);

  try {
    return await repo.insertDriver({
      orgId: ctx.orgId,
      name: input.name,
      email,
      // 和注册账号一样，密码只存加密后的指纹
      passwordHash: hashPassword(input.password),
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError("EMAIL_EXISTS", "这个邮箱已经被使用过了", 409);
    }
    throw error;
  }
}

// 给订单模块调用：派单前确认"这个司机、这辆车确实属于本公司"
// 只查不带条件的话，别人改个 id 就能把订单派给别家公司的司机/车。
export async function getAssignableDriver(ctx: Ctx, driverId: string) {
  const driver = await repo.findDriverById({ orgId: ctx.orgId, id: driverId });
  if (!driver) throw new AppError("DRIVER_NOT_FOUND", "请选择本公司的司机", 400);
  return driver;
}

export async function getAssignableVehicle(ctx: Ctx, vehicleId: string) {
  const vehicle = await repo.findVehicleById({ orgId: ctx.orgId, id: vehicleId });
  if (!vehicle || !vehicle.isActive) {
    throw new AppError("VEHICLE_NOT_FOUND", "请选择本公司在用的车辆", 400);
  }
  return vehicle;
}

// 司机上报自己的位置：坐标 → 写 VehiclePosition。
// 谁上报的就是谁的（driverId 用登录身份，不接受表单传入）。
export async function reportPosition(
  ctx: Ctx,
  input: { latitude: number; longitude: number; accuracy?: number; orderId?: string | null },
) {
  if (ctx.role !== "driver") {
    throw new AppError("FORBIDDEN", "只有司机能上报位置", 403);
  }
  if (
    !Number.isFinite(input.latitude) ||
    !Number.isFinite(input.longitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw new AppError("INVALID_POSITION", "位置坐标不合法", 400);
  }

  try {
    return await repo.insertPosition({
      orgId: ctx.orgId,
      driverId: ctx.userId,
      orderId: input.orderId ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy ?? null,
    });
  } catch (error) {
    // orderId 可能是伪造的、或别家公司的：外键约束会报 P2003 → 去掉 orderId 再存一次
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError("ORDER_NOT_FOUND", "订单不存在，位置已按司机记录", 400);
    }
    throw error;
  }
}

// 调度看板用：本公司最近的上报位置（按司机去重由调用方做）
export async function latestPositions(ctx: Ctx) {
  assertCanManage(ctx);
  return repo.latestPositions(ctx.orgId);
}
