-- 集团 + 多机构 + 成员关系 + 会话当前机构
-- 1) 集团表
CREATE TABLE "Group" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Group_slug_key" ON "Group"("slug");

PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

-- 2) Organization 加 groupId（重建表以保留外键）
CREATE TABLE "new_Organization" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "groupId" TEXT,
    CONSTRAINT "Organization_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Organization" ("id", "name", "slug", "createdAt") SELECT "id", "name", "slug", "createdAt" FROM "Organization";
DROP TABLE "Organization";
ALTER TABLE "new_Organization" RENAME TO "Organization";
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");
CREATE INDEX "Organization_groupId_idx" ON "Organization"("groupId");

-- 3) 每个老机构补一个只有它自己的集团（新注册的机构由代码创建）
INSERT INTO "Group" ("id", "name", "slug", "createdAt")
SELECT 'grp_' || "id", "name" || '集团', 'group-' || "slug", "createdAt" FROM "Organization";
UPDATE "Organization" SET "groupId" = 'grp_' || "id";

-- 4) 成员关系表 + 把现有用户按当前机构 / 角色补成成员
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'dispatcher',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Membership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Membership_userId_organizationId_key" ON "Membership"("userId", "organizationId");
CREATE INDEX "Membership_organizationId_role_idx" ON "Membership"("organizationId", "role");
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

INSERT INTO "Membership" ("id", "userId", "organizationId", "role", "createdAt", "updatedAt")
SELECT 'mem_' || u."id" || '_' || u."organizationId", u."id", u."organizationId", u."role", u."createdAt", u."createdAt"
FROM "User" u;

-- 5) Session 加 activeOrganizationId（重建表以保留外键）；老会话默认指向用户主机构
CREATE TABLE "new_Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activeOrganizationId" TEXT,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Session_activeOrganizationId_fkey" FOREIGN KEY ("activeOrganizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Session" ("id", "tokenHash", "userId", "expiresAt", "createdAt", "activeOrganizationId")
SELECT s."id", s."tokenHash", s."userId", s."expiresAt", s."createdAt",
       (SELECT u."organizationId" FROM "User" u WHERE u."id" = s."userId")
FROM "Session" s;
DROP TABLE "Session";
ALTER TABLE "new_Session" RENAME TO "Session";
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_activeOrganizationId_idx" ON "Session"("activeOrganizationId");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
