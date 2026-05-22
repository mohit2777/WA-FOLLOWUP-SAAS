-- Harden manually ingested workspace data so runtime records cannot silently
-- drift across tenants or create nondeterministic active conversations.

-- Remove or repair orphaned records before adding foreign keys.
DELETE FROM "OutboundMessage" om
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = om."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = om."leadId");

UPDATE "OutboundMessage" om
SET "conversationId" = NULL
WHERE om."conversationId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Conversation" c WHERE c.id = om."conversationId");

DELETE FROM "LeadAutomationState" las
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = las."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = las."leadId");

DELETE FROM "AutomationJob" aj
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = aj."workspaceId");

UPDATE "AutomationJob" aj
SET "leadId" = NULL
WHERE aj."leadId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = aj."leadId");

UPDATE "ProviderEvent" pe
SET "workspaceId" = NULL
WHERE pe."workspaceId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = pe."workspaceId");

DELETE FROM "UsageRecord" ur
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = ur."workspaceId");

DELETE FROM "AuditLog" al
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = al."workspaceId");

UPDATE "AuditLog" al
SET "userId" = NULL
WHERE al."userId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = al."userId");

DELETE FROM "ApiKey" ak
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = ak."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = ak."createdBy");

DELETE FROM "NotificationPreference" np
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = np."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = np."userId");

-- Deactivate older duplicate active conversations before enforcing one active
-- conversation per workspace, lead, and channel.
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY "workspaceId", "leadId", channel
      ORDER BY "updatedAt" DESC, "createdAt" DESC, id DESC
    ) AS rn
  FROM "Conversation"
  WHERE "isActive" = true
)
UPDATE "Conversation" c
SET "isActive" = false
FROM ranked r
WHERE c.id = r.id
  AND r.rn > 1;

-- Add foreign keys Prisma now models explicitly. These DO blocks keep the
-- migration idempotent for repaired production databases.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_workspaceId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_leadId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_conversationId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_conversationId_fkey"
      FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadAutomationState_workspaceId_fkey') THEN
    ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadAutomationState_leadId_fkey') THEN
    ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AutomationJob_workspaceId_fkey') THEN
    ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AutomationJob_leadId_fkey') THEN
    ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProviderEvent_workspaceId_fkey') THEN
    ALTER TABLE "ProviderEvent" ADD CONSTRAINT "ProviderEvent_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UsageRecord_workspaceId_fkey') THEN
    ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_workspaceId_fkey') THEN
    ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_userId_fkey') THEN
    ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ApiKey_workspaceId_fkey') THEN
    ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ApiKey_createdBy_fkey') THEN
    ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NotificationPreference_workspaceId_fkey') THEN
    ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NotificationPreference_userId_fkey') THEN
    ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Conversation_active_workspace_lead_channel_key"
ON "Conversation"("workspaceId", "leadId", "channel")
WHERE "isActive" = true;

CREATE INDEX IF NOT EXISTS "DocumentChunk_embedding_hnsw_idx"
ON "DocumentChunk" USING hnsw ("embedding" vector_cosine_ops)
WHERE "embedding" IS NOT NULL;

CREATE OR REPLACE FUNCTION enforce_same_workspace_reference()
RETURNS trigger AS $$
DECLARE
  source_workspace text;
  related_id text;
  related_workspace text;
BEGIN
  source_workspace := to_jsonb(NEW)->>'workspaceId';
  related_id := to_jsonb(NEW)->>TG_ARGV[0];

  IF related_id IS NULL OR related_id = '' THEN
    RETURN NEW;
  END IF;

  EXECUTE format('SELECT "workspaceId" FROM %I WHERE id = $1', TG_ARGV[1])
    INTO related_workspace
    USING related_id;

  IF related_workspace IS NULL THEN
    RAISE EXCEPTION '% references missing %.id %', TG_TABLE_NAME, TG_ARGV[1], related_id;
  END IF;

  IF related_workspace <> source_workspace THEN
    RAISE EXCEPTION '% workspaceId % does not match %.workspaceId % for % %',
      TG_TABLE_NAME,
      source_workspace,
      TG_ARGV[1],
      related_workspace,
      TG_ARGV[0],
      related_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "Conversation_lead_same_workspace" ON "Conversation";
CREATE TRIGGER "Conversation_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "Conversation"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "Lead_assigned_consultant_same_workspace" ON "Lead";
CREATE TRIGGER "Lead_assigned_consultant_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "assignedConsultantId" ON "Lead"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('assignedConsultantId', 'Consultant');

DROP TRIGGER IF EXISTS "Booking_lead_same_workspace" ON "Booking";
CREATE TRIGGER "Booking_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "Booking"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "Booking_consultant_same_workspace" ON "Booking";
CREATE TRIGGER "Booking_consultant_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "consultantId" ON "Booking"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('consultantId', 'Consultant');

DROP TRIGGER IF EXISTS "LeadMemory_lead_same_workspace" ON "LeadMemory";
CREATE TRIGGER "LeadMemory_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadMemory"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "LeadTimelineEvent_lead_same_workspace" ON "LeadTimelineEvent";
CREATE TRIGGER "LeadTimelineEvent_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadTimelineEvent"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "OutboundMessage_lead_same_workspace" ON "OutboundMessage";
CREATE TRIGGER "OutboundMessage_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "OutboundMessage"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "OutboundMessage_conversation_same_workspace" ON "OutboundMessage";
CREATE TRIGGER "OutboundMessage_conversation_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "conversationId" ON "OutboundMessage"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('conversationId', 'Conversation');

DROP TRIGGER IF EXISTS "LeadAutomationState_lead_same_workspace" ON "LeadAutomationState";
CREATE TRIGGER "LeadAutomationState_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadAutomationState"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AutomationJob_lead_same_workspace" ON "AutomationJob";
CREATE TRIGGER "AutomationJob_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "AutomationJob"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AgentTurnTrace_lead_same_workspace" ON "AgentTurnTrace";
CREATE TRIGGER "AgentTurnTrace_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "AgentTurnTrace"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AgentTurnTrace_conversation_same_workspace" ON "AgentTurnTrace";
CREATE TRIGGER "AgentTurnTrace_conversation_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "conversationId" ON "AgentTurnTrace"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('conversationId', 'Conversation');

DROP TRIGGER IF EXISTS "CrmSyncLog_lead_same_workspace" ON "CrmSyncLog";
CREATE TRIGGER "CrmSyncLog_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "CrmSyncLog"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');
