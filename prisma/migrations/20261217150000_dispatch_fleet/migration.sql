-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "plateNo" TEXT NOT NULL,
    "vehicleType" TEXT,
    "capacityKg" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Vehicle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "orderNo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'created',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "cargoName" TEXT NOT NULL,
    "cargoWeightKg" INTEGER,
    "originAddress" TEXT NOT NULL,
    "destAddress" TEXT NOT NULL,
    "amountCents" INTEGER,
    "remark" TEXT,
    "driverId" TEXT,
    "vehicleId" TEXT,
    "assignedAt" DATETIME,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("amountCents", "cargoName", "cargoWeightKg", "createdAt", "createdById", "customerName", "customerPhone", "destAddress", "id", "orderNo", "organizationId", "originAddress", "remark", "status", "updatedAt") SELECT "amountCents", "cargoName", "cargoWeightKg", "createdAt", "createdById", "customerName", "customerPhone", "destAddress", "id", "orderNo", "organizationId", "originAddress", "remark", "status", "updatedAt" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE INDEX "Order_organizationId_status_idx" ON "Order"("organizationId", "status");
CREATE INDEX "Order_organizationId_createdAt_idx" ON "Order"("organizationId", "createdAt");
CREATE INDEX "Order_organizationId_driverId_status_idx" ON "Order"("organizationId", "driverId", "status");
CREATE UNIQUE INDEX "Order_organizationId_orderNo_key" ON "Order"("organizationId", "orderNo");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Vehicle_organizationId_isActive_idx" ON "Vehicle"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_organizationId_plateNo_key" ON "Vehicle"("organizationId", "plateNo");
