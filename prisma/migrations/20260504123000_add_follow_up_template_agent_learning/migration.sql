ALTER TABLE "WhatsAppTemplate"
ADD COLUMN "generatedByAgent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "agentRationale" TEXT,
ADD COLUMN "approvalAttemptCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastSubmittedAt" TIMESTAMP(3),
ADD COLUMN "lastSyncedAt" TIMESTAMP(3),
ADD COLUMN "sourceTemplateId" TEXT,
ADD COLUMN "metadata" JSONB;

CREATE TABLE "WhatsAppTemplateLearning" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "templateId" TEXT,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "lesson" TEXT NOT NULL,
    "correction" TEXT,
    "rejectionReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppTemplateLearning_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WhatsAppTemplate_workspaceId_generatedByAgent_idx" ON "WhatsAppTemplate"("workspaceId", "generatedByAgent");
CREATE INDEX "WhatsAppTemplateLearning_workspaceId_createdAt_idx" ON "WhatsAppTemplateLearning"("workspaceId", "createdAt");
CREATE INDEX "WhatsAppTemplateLearning_workspaceId_source_idx" ON "WhatsAppTemplateLearning"("workspaceId", "source");
CREATE INDEX "WhatsAppTemplateLearning_templateId_idx" ON "WhatsAppTemplateLearning"("templateId");

ALTER TABLE "WhatsAppTemplateLearning"
ADD CONSTRAINT "WhatsAppTemplateLearning_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WhatsAppTemplateLearning"
ADD CONSTRAINT "WhatsAppTemplateLearning_templateId_fkey"
FOREIGN KEY ("templateId") REFERENCES "WhatsAppTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
