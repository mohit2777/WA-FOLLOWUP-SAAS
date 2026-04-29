CREATE TYPE "BusinessAssetType" AS ENUM ('IMAGE');

CREATE TABLE "BusinessAsset" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "usageGuide" TEXT,
  "assetType" "BusinessAssetType" NOT NULL DEFAULT 'IMAGE',
  "fileUrl" TEXT NOT NULL,
  "fileName" TEXT,
  "fileSize" INTEGER,
  "mimeType" TEXT,
  "tags" TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "publicToken" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "BusinessAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessAsset_publicToken_key" ON "BusinessAsset"("publicToken");
CREATE INDEX "BusinessAsset_workspaceId_assetType_createdAt_idx" ON "BusinessAsset"("workspaceId", "assetType", "createdAt");
CREATE INDEX "BusinessAsset_workspaceId_isActive_createdAt_idx" ON "BusinessAsset"("workspaceId", "isActive", "createdAt");

ALTER TABLE "BusinessAsset"
ADD CONSTRAINT "BusinessAsset_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
