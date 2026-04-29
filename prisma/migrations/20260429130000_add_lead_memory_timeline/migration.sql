CREATE TYPE "LeadTimelineEventType" AS ENUM (
  'INBOUND_MESSAGE',
  'OUTBOUND_MESSAGE',
  'DELIVERY_STATUS_UPDATED',
  'LEAD_STATUS_UPDATED',
  'BOOKING_CREATED',
  'BOOKING_UPDATED',
  'CALL_INITIATED',
  'CALL_COMPLETED',
  'CALL_SUMMARIZED',
  'AUTOMATION_STATE_UPDATED',
  'HANDOFF_CHANGED',
  'NOTE_ADDED'
);

CREATE TABLE "LeadMemory" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "summary" TEXT,
  "latestUserIntent" TEXT,
  "relationshipStage" TEXT,
  "nextBestAction" TEXT,
  "lastInboundAt" TIMESTAMP(3),
  "lastOutboundAt" TIMESTAMP(3),
  "lastCallAt" TIMESTAMP(3),
  "lastInteractionAt" TIMESTAMP(3),
  "lastCallOutcome" TEXT,
  "lastChannel" TEXT,
  "extractedFacts" JSONB,
  "openQuestions" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LeadMemory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeadTimelineEvent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "type" "LeadTimelineEventType" NOT NULL,
  "source" TEXT,
  "summary" TEXT NOT NULL,
  "details" JSONB,
  "conversationId" TEXT,
  "messageId" TEXT,
  "outboundMessageId" TEXT,
  "callLogId" TEXT,
  "bookingId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LeadTimelineEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LeadMemory_leadId_key" ON "LeadMemory"("leadId");
CREATE INDEX "LeadMemory_workspaceId_updatedAt_idx" ON "LeadMemory"("workspaceId", "updatedAt");
CREATE INDEX "LeadMemory_workspaceId_lastInteractionAt_idx" ON "LeadMemory"("workspaceId", "lastInteractionAt");

CREATE INDEX "LeadTimelineEvent_workspaceId_leadId_occurredAt_idx" ON "LeadTimelineEvent"("workspaceId", "leadId", "occurredAt");
CREATE INDEX "LeadTimelineEvent_leadId_occurredAt_idx" ON "LeadTimelineEvent"("leadId", "occurredAt");
CREATE INDEX "LeadTimelineEvent_workspaceId_type_occurredAt_idx" ON "LeadTimelineEvent"("workspaceId", "type", "occurredAt");

ALTER TABLE "LeadMemory"
ADD CONSTRAINT "LeadMemory_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LeadMemory"
ADD CONSTRAINT "LeadMemory_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LeadTimelineEvent"
ADD CONSTRAINT "LeadTimelineEvent_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LeadTimelineEvent"
ADD CONSTRAINT "LeadTimelineEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
