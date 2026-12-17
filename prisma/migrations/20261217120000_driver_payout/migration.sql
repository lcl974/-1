-- CreateTable
CREATE TABLE "DriverPayout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "freightCents" INTEGER NOT NULL,
    "platformFeeCents" INTEGER NOT NULL,
    "driverCents" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DriverPayout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DriverPayout_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DriverPayout_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DriverPayout_organizationId_driverId_createdAt_idx" ON "DriverPayout"("organizationId", "driverId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DriverPayout_organizationId_orderId_key" ON "DriverPayout"("organizationId", "orderId");
