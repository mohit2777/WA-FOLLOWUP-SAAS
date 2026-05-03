CREATE TYPE "AgentTurnTraceStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

CREATE TABLE "AgentTurnTrace" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT,
    "conversationId" TEXT,
    "agentId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "triggerSource" TEXT NOT NULL,
    "status" "AgentTurnTraceStatus" NOT NULL DEFAULT 'QUEUED',
    "dedupeKey" TEXT,
    "automationJobId" TEXT,
    "providerEventId" TEXT,
    "inboundExternalMessageId" TEXT,
    "messageContent" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "systemPrompt" TEXT,
    "promptLayers" JSONB,
    "conversationHistory" JSONB,
    "runtimeContext" JSONB,
    "knowledgeMatches" JSONB,
    "availableTools" JSONB,
    "executedTools" JSONB,
    "finalPayload" JSONB,
    "finalReplyText" TEXT,
    "diagnostics" JSONB,
    "errorStage" TEXT,
    "errorMessage" TEXT,
    "usedDirectAiFallback" BOOLEAN NOT NULL DEFAULT false,
    "usedTechnicalFallback" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentTurnTrace_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgentTurnTrace_dedupeKey_key" ON "AgentTurnTrace"("dedupeKey");
CREATE INDEX "AgentTurnTrace_workspaceId_createdAt_idx" ON "AgentTurnTrace"("workspaceId", "createdAt");
CREATE INDEX "AgentTurnTrace_workspaceId_status_createdAt_idx" ON "AgentTurnTrace"("workspaceId", "status", "createdAt");
CREATE INDEX "AgentTurnTrace_leadId_createdAt_idx" ON "AgentTurnTrace"("leadId", "createdAt");
CREATE INDEX "AgentTurnTrace_conversationId_createdAt_idx" ON "AgentTurnTrace"("conversationId", "createdAt");
CREATE INDEX "AgentTurnTrace_automationJobId_idx" ON "AgentTurnTrace"("automationJobId");
CREATE INDEX "AgentTurnTrace_providerEventId_idx" ON "AgentTurnTrace"("providerEventId");

ALTER TABLE "AgentTurnTrace"
ADD CONSTRAINT "AgentTurnTrace_workspaceId_fkey"
FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AgentTurnTrace"
ADD CONSTRAINT "AgentTurnTrace_leadId_fkey"
FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AgentTurnTrace"
ADD CONSTRAINT "AgentTurnTrace_conversationId_fkey"
FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
