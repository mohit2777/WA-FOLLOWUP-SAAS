CREATE INDEX IF NOT EXISTS "Lead_workspaceId_updatedAt_idx"
ON "Lead"("workspaceId", "updatedAt");

CREATE INDEX IF NOT EXISTS "Conversation_workspaceId_leadId_isActive_updatedAt_idx"
ON "Conversation"("workspaceId", "leadId", "isActive", "updatedAt");

CREATE INDEX IF NOT EXISTS "SequenceEnrollment_leadId_status_idx"
ON "SequenceEnrollment"("leadId", "status");

CREATE INDEX IF NOT EXISTS "SequenceEnrollment_status_startedAt_idx"
ON "SequenceEnrollment"("status", "startedAt");

CREATE INDEX IF NOT EXISTS "AutomationJob_status_leaseExpiresAt_idx"
ON "AutomationJob"("status", "leaseExpiresAt");

CREATE INDEX IF NOT EXISTS "ProviderEvent_workspaceId_receivedAt_idx"
ON "ProviderEvent"("workspaceId", "receivedAt");

CREATE INDEX IF NOT EXISTS "CallLog_leadId_status_createdAt_idx"
ON "CallLog"("leadId", "status", "createdAt");
