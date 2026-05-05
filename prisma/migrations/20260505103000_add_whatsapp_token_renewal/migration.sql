-- Add Meta/WhatsApp access-token renewal state and an audit trail.

ALTER TABLE "WhatsAppConfig"
  ADD COLUMN "accessTokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN "accessTokenLastCheckedAt" TIMESTAMP(3),
  ADD COLUMN "accessTokenLastRenewedAt" TIMESTAMP(3),
  ADD COLUMN "accessTokenRenewalStatus" TEXT,
  ADD COLUMN "accessTokenRenewalError" TEXT;

CREATE TABLE "WhatsAppTokenRenewalLog" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "whatsappConfigId" TEXT,
  "status" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "message" TEXT,
  "previousExpiresAt" TIMESTAMP(3),
  "nextExpiresAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WhatsAppTokenRenewalLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WhatsAppTokenRenewalLog_workspaceId_createdAt_idx"
  ON "WhatsAppTokenRenewalLog"("workspaceId", "createdAt");

CREATE INDEX "WhatsAppTokenRenewalLog_whatsappConfigId_createdAt_idx"
  ON "WhatsAppTokenRenewalLog"("whatsappConfigId", "createdAt");

ALTER TABLE "WhatsAppTokenRenewalLog"
  ADD CONSTRAINT "WhatsAppTokenRenewalLog_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WhatsAppTokenRenewalLog"
  ADD CONSTRAINT "WhatsAppTokenRenewalLog_whatsappConfigId_fkey"
  FOREIGN KEY ("whatsappConfigId") REFERENCES "WhatsAppConfig"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
