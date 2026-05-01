import { NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { hasSupabaseStorageConfig } from "@/lib/knowledge-storage";
import { isStrictProductionStorageMode } from "@/lib/storage-safety";
import {
  getSupabaseServiceClient,
  inspectManagedStorageBucket,
} from "@/lib/supabase-storage";

type HealthStatus = "pass" | "warn" | "fail" | "info";

type HealthCheck = {
  key: string;
  status: HealthStatus;
  message: string;
  details?: Record<string, unknown>;
};

function pushCheck(
  checks: HealthCheck[],
  key: string,
  status: HealthStatus,
  message: string,
  details?: Record<string, unknown>
) {
  checks.push({ key, status, message, ...(details ? { details } : {}) });
}

function hasValue(value: string | undefined | null) {
  return Boolean(value && value.trim());
}

function normalizeOrigin(value: string | undefined | null) {
  if (!hasValue(value || "")) {
    return null;
  }

  try {
    return new URL(String(value)).origin;
  } catch {
    return null;
  }
}

export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const [
    totalWorkspaces,
    activeWhatsAppCount,
    activeWhatsAppMissingWebhookSecret,
    activeVapiCount,
    localKnowledgeDocumentCount,
    localBusinessAssetCount,
  ] = await Promise.all([
    prisma.workspace.count(),
    prisma.whatsAppConfig.count({ where: { isActive: true } }),
    prisma.whatsAppConfig.count({
      where: { isActive: true, webhookSecret: null },
    }),
    prisma.vapiConfig.count({ where: { isActive: true } }),
    prisma.knowledgeDocument.count({
      where: { fileUrl: { startsWith: "local://" } },
    }),
    prisma.businessAsset.count({
      where: { fileUrl: { startsWith: "asset://" } },
    }),
  ]);

  const checks: HealthCheck[] = [];
  const strictStorageMode = isStrictProductionStorageMode();
  const appUrl = normalizeOrigin(process.env.APP_URL);
  const nextAuthUrl = normalizeOrigin(process.env.NEXTAUTH_URL);

  pushCheck(
    checks,
    "database_url",
    hasValue(process.env.DATABASE_URL) ? "pass" : "fail",
    hasValue(process.env.DATABASE_URL)
      ? "DATABASE_URL is configured."
      : "DATABASE_URL is missing."
  );
  pushCheck(
    checks,
    "direct_url",
    hasValue(process.env.DIRECT_URL) ? "pass" : "fail",
    hasValue(process.env.DIRECT_URL)
      ? "DIRECT_URL is configured."
      : "DIRECT_URL is missing."
  );
  pushCheck(
    checks,
    "nextauth_secret",
    hasValue(process.env.NEXTAUTH_SECRET) ? "pass" : "fail",
    hasValue(process.env.NEXTAUTH_SECRET)
      ? "NEXTAUTH_SECRET is configured."
      : "NEXTAUTH_SECRET is missing."
  );
  pushCheck(
    checks,
    "canonical_origin",
    appUrl && nextAuthUrl && appUrl !== nextAuthUrl
      ? "fail"
      : appUrl || nextAuthUrl
        ? "pass"
        : "fail",
    appUrl && nextAuthUrl && appUrl !== nextAuthUrl
      ? "APP_URL and NEXTAUTH_URL point to different origins."
      : appUrl || nextAuthUrl
        ? "App origin is configured."
        : "APP_URL or NEXTAUTH_URL must be configured.",
    {
      appUrl: process.env.APP_URL || null,
      nextAuthUrl: process.env.NEXTAUTH_URL || null,
    }
  );
  pushCheck(
    checks,
    "cron_secret",
    hasValue(process.env.CRON_SECRET) ? "pass" : "fail",
    hasValue(process.env.CRON_SECRET)
      ? "CRON_SECRET is configured."
      : "CRON_SECRET is missing, so scheduled processing cannot be secured."
  );

  if (strictStorageMode) {
    pushCheck(
      checks,
      "durable_storage_config",
      hasSupabaseStorageConfig() ? "pass" : "fail",
      hasSupabaseStorageConfig()
        ? "Durable Supabase Storage is configured for hosted production."
        : "Hosted production requires Supabase Storage; local disk fallback is not reliable here."
    );
  } else {
    pushCheck(
      checks,
      "durable_storage_mode",
      hasSupabaseStorageConfig() ? "pass" : "warn",
      hasSupabaseStorageConfig()
        ? "Supabase Storage is configured."
        : "Supabase Storage is not configured. Local storage fallback is only safe for local or controlled environments."
    );
  }

  if (hasSupabaseStorageConfig()) {
    try {
      const storageClient = getSupabaseServiceClient();
      const [knowledgeBucket, assetBucket] = await Promise.all([
        inspectManagedStorageBucket("knowledge-base", storageClient),
        inspectManagedStorageBucket("business-assets", storageClient),
      ]);

      pushCheck(
        checks,
        "storage_bucket_knowledge_base",
        knowledgeBucket.exists
          ? knowledgeBucket.public
            ? "pass"
            : "fail"
          : strictStorageMode
            ? "fail"
            : "warn",
        !knowledgeBucket.exists
          ? 'Supabase Storage bucket "knowledge-base" is missing.'
          : knowledgeBucket.public
            ? 'Supabase Storage bucket "knowledge-base" exists and is public.'
            : 'Supabase Storage bucket "knowledge-base" exists but is not public.',
        {
          exists: knowledgeBucket.exists,
          public: knowledgeBucket.public,
          fileSizeLimit: knowledgeBucket.fileSizeLimit,
          allowedMimeTypes: knowledgeBucket.allowedMimeTypes,
        }
      );

      pushCheck(
        checks,
        "storage_bucket_business_assets",
        assetBucket.exists
          ? assetBucket.public
            ? "pass"
            : "fail"
          : strictStorageMode
            ? "fail"
            : "warn",
        !assetBucket.exists
          ? 'Supabase Storage bucket "business-assets" is missing.'
          : assetBucket.public
            ? 'Supabase Storage bucket "business-assets" exists and is public.'
            : 'Supabase Storage bucket "business-assets" exists but is not public.',
        {
          exists: assetBucket.exists,
          public: assetBucket.public,
          fileSizeLimit: assetBucket.fileSizeLimit,
          allowedMimeTypes: assetBucket.allowedMimeTypes,
        }
      );
    } catch (error) {
      pushCheck(
        checks,
        "storage_bucket_inspection",
        strictStorageMode ? "fail" : "warn",
        error instanceof Error
          ? error.message
          : "Could not inspect Supabase Storage buckets."
      );
    }
  }

  if (localKnowledgeDocumentCount > 0 || localBusinessAssetCount > 0) {
    pushCheck(
      checks,
      "local_file_records",
      strictStorageMode ? "fail" : "warn",
      strictStorageMode
        ? "Some knowledge-base or asset records still point to local file URLs, which are unsafe in hosted production."
        : "Some knowledge-base or asset records point to local file URLs.",
      {
        localKnowledgeDocumentCount,
        localBusinessAssetCount,
      }
    );
  } else {
    pushCheck(
      checks,
      "local_file_records",
      "pass",
      "No local file URL records were found for knowledge-base documents or business assets."
    );
  }

  if (activeWhatsAppCount > 0) {
    pushCheck(
      checks,
      "whatsapp_verify_token",
      hasValue(process.env.WHATSAPP_VERIFY_TOKEN) ? "pass" : "fail",
      hasValue(process.env.WHATSAPP_VERIFY_TOKEN)
        ? "WHATSAPP_VERIFY_TOKEN is configured."
        : "WHATSAPP_VERIFY_TOKEN is missing while WhatsApp is active."
    );
    pushCheck(
      checks,
      "whatsapp_webhook_secret",
      activeWhatsAppMissingWebhookSecret === 0 ? "pass" : "fail",
      activeWhatsAppMissingWebhookSecret === 0
        ? "All active WhatsApp workspaces have webhook secrets."
        : "One or more active WhatsApp workspaces are missing webhook secrets.",
      { activeWhatsAppCount, activeWhatsAppMissingWebhookSecret }
    );
  } else {
    pushCheck(
      checks,
      "whatsapp_active",
      "info",
      "No active WhatsApp workspaces were found."
    );
  }

  if (activeVapiCount > 0) {
    pushCheck(
      checks,
      "vapi_server_secret",
      hasValue(process.env.VAPI_SERVER_SECRET) ? "pass" : "fail",
      hasValue(process.env.VAPI_SERVER_SECRET)
        ? "VAPI_SERVER_SECRET is configured."
        : "VAPI_SERVER_SECRET is missing while Vapi is active."
    );
  } else {
    pushCheck(
      checks,
      "vapi_active",
      "info",
      "No active Vapi workspaces were found."
    );
  }

  pushCheck(
    checks,
    "email_sender",
    hasValue(process.env.RESEND_API_KEY) && hasValue(process.env.RESEND_FROM_EMAIL)
      ? "pass"
      : "warn",
    hasValue(process.env.RESEND_API_KEY) && hasValue(process.env.RESEND_FROM_EMAIL)
      ? "Resend email delivery is configured."
      : "Resend email delivery is not fully configured."
  );

  pushCheck(
    checks,
    "billing_mode",
    "info",
    "Billing is intentionally disabled in this admin-managed deployment."
  );

  const hasFail = checks.some((check) => check.status === "fail");
  const hasWarn = checks.some((check) => check.status === "warn");

  return NextResponse.json({
    overallStatus: hasFail ? "fail" : hasWarn ? "warn" : "pass",
    summary: {
      totalWorkspaces,
      activeWhatsAppCount,
      activeVapiCount,
      localKnowledgeDocumentCount,
      localBusinessAssetCount,
      strictStorageMode,
    },
    checks,
  });
}
