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

// 派单表单的下拉选项（只有本公司的、还在用的车）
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
