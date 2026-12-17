-- CreateTable
CREATE TABLE "PricingRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'weight',
    "baseFeeCents" INTEGER NOT NULL DEFAULT 0,
    "unitRateCents" INTEGER NOT NULL DEFAULT 0,
    "freeKg" INTEGER,
    "note" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PricingRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PricingRule_organizationId_isActive_idx" ON "PricingRule"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PricingRule_organizationId_name_key" ON "PricingRule"("organizationId", "name");
