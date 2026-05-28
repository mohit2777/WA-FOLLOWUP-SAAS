ALTER TABLE "OutboundMessage" ADD COLUMN "dedupeKey" TEXT;

CREATE UNIQUE INDEX "OutboundMessage_dedupeKey_key" ON "OutboundMessage"("dedupeKey");
