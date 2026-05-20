-- Add workspace consultants and first-class lead/booking assignment.

CREATE TABLE "Consultant" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "title" TEXT,
    "bio" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Consultant_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Lead"
    ADD COLUMN "assignedConsultantId" TEXT,
    ADD COLUMN "assignedConsultantAt" TIMESTAMP(3);

ALTER TABLE "Booking"
    ADD COLUMN "consultantId" TEXT;

CREATE UNIQUE INDEX "Consultant_workspaceId_userId_key" ON "Consultant"("workspaceId", "userId");
CREATE INDEX "Consultant_workspaceId_isActive_sortOrder_idx" ON "Consultant"("workspaceId", "isActive", "sortOrder");
CREATE INDEX "Consultant_workspaceId_email_idx" ON "Consultant"("workspaceId", "email");
CREATE INDEX "Lead_workspaceId_assignedConsultantId_idx" ON "Lead"("workspaceId", "assignedConsultantId");
CREATE INDEX "Booking_workspaceId_consultantId_idx" ON "Booking"("workspaceId", "consultantId");

ALTER TABLE "Consultant"
    ADD CONSTRAINT "Consultant_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Consultant"
    ADD CONSTRAINT "Consultant_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Lead"
    ADD CONSTRAINT "Lead_assignedConsultantId_fkey"
    FOREIGN KEY ("assignedConsultantId") REFERENCES "Consultant"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Booking"
    ADD CONSTRAINT "Booking_consultantId_fkey"
    FOREIGN KEY ("consultantId") REFERENCES "Consultant"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
