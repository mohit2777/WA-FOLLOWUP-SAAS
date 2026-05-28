ALTER TABLE "BusinessAsset"
ADD COLUMN "lastUsedAt" TIMESTAMP(3);

CREATE INDEX "BusinessAsset_workspaceId_lastUsedAt_idx"
ON "BusinessAsset"("workspaceId", "lastUsedAt");

ALTER TABLE "KnowledgeDocument"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "lastSearchedAt" TIMESTAMP(3),
ADD COLUMN "lastMatchedAt" TIMESTAMP(3),
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "KnowledgeDocument_knowledgeBaseId_isActive_status_idx"
ON "KnowledgeDocument"("knowledgeBaseId", "isActive", "status");

CREATE INDEX "KnowledgeDocument_lastMatchedAt_idx"
ON "KnowledgeDocument"("lastMatchedAt");
