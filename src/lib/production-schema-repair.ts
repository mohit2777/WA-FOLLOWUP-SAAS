import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "productionSchemaRepair" });

let whatsappTokenRenewalSchemaPromise: Promise<void> | null = null;

async function addConstraintIfMissing(input: {
  tableName: string;
  constraintName: string;
  sql: string;
}) {
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = '${input.constraintName}'
      ) THEN
        ALTER TABLE "${input.tableName}"
          ADD CONSTRAINT "${input.constraintName}"
          ${input.sql};
      END IF;
    END $$;
  `);
}

async function repairWhatsAppTokenRenewalSchema() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "WhatsAppConfig"
      ADD COLUMN IF NOT EXISTS "provider" TEXT NOT NULL DEFAULT 'META',
      ADD COLUMN IF NOT EXISTS "ycloudApiKey" TEXT,
      ADD COLUMN IF NOT EXISTS "ycloudFromPhone" TEXT,
      ADD COLUMN IF NOT EXISTS "accessTokenExpiresAt" TIMESTAMP(3),
      ADD COLUMN IF NOT EXISTS "accessTokenLastCheckedAt" TIMESTAMP(3),
      ADD COLUMN IF NOT EXISTS "accessTokenLastRenewedAt" TIMESTAMP(3),
      ADD COLUMN IF NOT EXISTS "accessTokenRenewalStatus" TEXT,
      ADD COLUMN IF NOT EXISTS "accessTokenRenewalError" TEXT;
  `);

  await prisma.$executeRawUnsafe(`
    ALTER TABLE "WhatsAppConfig"
      ALTER COLUMN "phoneNumberId" DROP NOT NULL,
      ALTER COLUMN "businessAccountId" DROP NOT NULL,
      ALTER COLUMN "accessToken" DROP NOT NULL,
      ALTER COLUMN "verifyToken" DROP NOT NULL;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "WhatsAppTokenRenewalLog" (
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
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "WhatsAppTokenRenewalLog_workspaceId_createdAt_idx"
      ON "WhatsAppTokenRenewalLog"("workspaceId", "createdAt");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "WhatsAppTokenRenewalLog_whatsappConfigId_createdAt_idx"
      ON "WhatsAppTokenRenewalLog"("whatsappConfigId", "createdAt");
  `);

  await addConstraintIfMissing({
    tableName: "WhatsAppTokenRenewalLog",
    constraintName: "WhatsAppTokenRenewalLog_workspaceId_fkey",
    sql: `FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
  });

  await addConstraintIfMissing({
    tableName: "WhatsAppTokenRenewalLog",
    constraintName: "WhatsAppTokenRenewalLog_whatsappConfigId_fkey",
    sql: `FOREIGN KEY ("whatsappConfigId") REFERENCES "WhatsAppConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE`,
  });
}

export async function ensureWhatsAppTokenRenewalSchema() {
  if (!whatsappTokenRenewalSchemaPromise) {
    whatsappTokenRenewalSchemaPromise = repairWhatsAppTokenRenewalSchema().catch(
      (error) => {
        whatsappTokenRenewalSchemaPromise = null;
        logger.error("whatsappTokenRenewalSchema.repairFailed", error);
        throw error;
      }
    );
  }

  return whatsappTokenRenewalSchemaPromise;
}
