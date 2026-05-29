import { prisma } from "@/lib/db";
import { hasSupabaseStorageConfig } from "@/lib/knowledge-storage";
import { isMissingColumnError } from "@/lib/prisma-errors";
import { isStrictProductionStorageMode } from "@/lib/storage-safety";
import { getAutomationWorkerRuntimeStatus } from "@/lib/automation/runtime-status";
import { getWorkspaceAgentArchitecture, getWorkspaceBusinessProfile } from "@/lib/workspace-profile";
import {
  hasUsableWhatsAppSendConfig,
  normalizeWhatsAppProvider,
} from "@/lib/whatsapp";

export type ReadinessStatus = "ready" | "needs_action" | "disabled" | "info";

export type WorkspaceReadinessCheck = {
  key: string;
  label: string;
  status: ReadinessStatus;
  message: string;
  details?: Record<string, unknown>;
};

export type WorkspaceReadinessReport = {
  generatedAt: string;
  productionTrafficAllowed: boolean;
  summary: {
    ready: number;
    needsAction: number;
    disabled: number;
    info: number;
  };
  checks: WorkspaceReadinessCheck[];
};

export async function getWorkspaceReadinessReport(
  workspaceId: string
): Promise<WorkspaceReadinessReport> {
  const [
    workspace,
    whatsapp,
    aiConfig,
    vapiConfig,
    crmConfig,
    calendarCount,
    activeConsultantCount,
    knowledgeStats,
    activeAssetCount,
    worker,
  ] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, metadata: true },
    }),
    prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
    prisma.aIConfig.findUnique({ where: { workspaceId } }),
    prisma.vapiConfig.findUnique({ where: { workspaceId } }),
    prisma.crmConfig.findUnique({ where: { workspaceId } }),
    prisma.calendarConfig.count({ where: { workspaceId, isActive: true } }),
    prisma.consultant.count({ where: { workspaceId, isActive: true } }),
    getKnowledgeReadinessStats(workspaceId),
    prisma.businessAsset.count({
      where: { workspaceId, isActive: true, assetType: "IMAGE" },
    }),
    getAutomationWorkerRuntimeStatus(workspaceId),
  ]);

  if (!workspace) {
    return {
      generatedAt: new Date().toISOString(),
      productionTrafficAllowed: false,
      summary: { ready: 0, needsAction: 1, disabled: 0, info: 0 },
      checks: [
        {
          key: "workspace",
          label: "Workspace",
          status: "needs_action",
          message: "Workspace could not be loaded.",
        },
      ],
    };
  }

  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  const profile = getWorkspaceBusinessProfile(workspace.metadata);
  const whatsappProvider = normalizeWhatsAppProvider(whatsapp?.provider);
  const whatsappReady = Boolean(
    whatsapp?.isActive &&
      (whatsappProvider === "YCLOUD"
        ? hasUsableWhatsAppSendConfig(whatsapp)
        : whatsapp.phoneNumberId &&
          whatsapp.businessAccountId &&
          whatsapp.accessToken &&
          whatsapp.verifyToken &&
          whatsapp.webhookSecret)
  );
  const checks: WorkspaceReadinessCheck[] = [];

  pushCheck(checks, {
    key: "workspace_profile",
    label: "Workspace profile",
    status:
      workspace.name && profile.businessType && profile.timezone
        ? "ready"
        : "needs_action",
    message:
      workspace.name && profile.businessType && profile.timezone
        ? "Workspace identity, business type, and timezone are configured."
        : "Set workspace name, business type, and timezone before production traffic.",
  });

  pushCheck(checks, {
    key: "whatsapp_core",
    label: "WhatsApp channel",
    status: whatsapp?.isActive ? (whatsappReady ? "ready" : "needs_action") : "needs_action",
    message: whatsapp?.isActive
      ? whatsappReady
        ? whatsappProvider === "YCLOUD"
          ? "YCloud direct outbound send is configured."
          : "Inbound mapping, outbound token, verify token, and webhook secret are configured."
        : whatsappProvider === "YCLOUD"
          ? "Complete YCloud API key and sender phone number."
          : "Complete phone number ID, WABA ID, access token, verify token, and webhook secret."
      : "WhatsApp is inactive. Production traffic is blocked until it is enabled.",
    details: {
      provider: whatsappProvider,
    },
  });

  const aiHasCredential = Boolean(
    aiConfig?.apiKey ||
      aiConfig?.githubModelsAccessToken ||
      aiConfig?.githubModelsRefreshTokenCiphertext
  );
  pushCheck(checks, {
    key: "ai_provider",
    label: "Priya LLM",
    status: aiConfig?.provider && aiConfig.model && aiHasCredential ? "ready" : "needs_action",
    message:
      aiConfig?.provider && aiConfig.model && aiHasCredential
        ? "Provider, model, and credential are stored."
        : "Save a provider, model, and credential, then run the Priya dry run.",
  });

  pushCheck(checks, {
    key: "worker_runtime",
    label: "Worker runtime",
    status: worker.status === "ready" ? "ready" : "needs_action",
    message:
      worker.status === "ready"
        ? `Automation worker is ready in ${worker.mode} mode.`
        : "Automation worker is not ready. Configure AUTOMATION_WORKER_SECRET or CRON_SECRET.",
    details: {
      mode: worker.mode,
      status: worker.status,
      lastDispatch: worker.lastDispatch,
      lastWorkerRun: worker.lastWorkerRun,
    },
  });

  pushCheck(checks, {
    key: "durable_storage",
    label: "Durable storage",
    status:
      hasSupabaseStorageConfig() || !isStrictProductionStorageMode()
        ? "ready"
        : "needs_action",
    message: hasSupabaseStorageConfig()
      ? "Supabase Storage is configured for knowledge and image assets."
      : isStrictProductionStorageMode()
        ? "Hosted production requires Supabase Storage before uploads are reliable."
        : "Local storage fallback is allowed in this environment.",
  });

  pushCheck(checks, {
    key: "knowledge_base",
    label: "Knowledge base",
    status: architecture.orchestration.useKnowledgeBase
      ? knowledgeStats.readyActiveDocuments > 0
        ? "ready"
        : "needs_action"
      : "disabled",
    message: architecture.orchestration.useKnowledgeBase
      ? knowledgeStats.readyActiveDocuments > 0
        ? `${knowledgeStats.readyActiveDocuments} active ready document(s) are searchable.`
        : "Knowledge lookup is enabled, but no active ready documents are searchable."
      : "Knowledge lookup is disabled by architecture settings.",
    details: knowledgeStats,
  });

  pushCheck(checks, {
    key: "business_assets",
    label: "Business image assets",
    status: architecture.orchestration.useBusinessAssets
      ? activeAssetCount > 0
        ? "ready"
        : "needs_action"
      : "disabled",
    message: architecture.orchestration.useBusinessAssets
      ? activeAssetCount > 0
        ? `${activeAssetCount} active image asset(s) can be selected by Priya.`
        : "Business asset tool is enabled, but no active image assets exist."
      : "Business asset selection is disabled by architecture settings.",
  });

  pushCheck(checks, {
    key: "consultant_routing",
    label: "Consultant routing",
    status: activeConsultantCount > 0 ? "ready" : "needs_action",
    message:
      activeConsultantCount > 0
        ? `${activeConsultantCount} active consultant(s) are available for routing.`
        : "Add at least one active consultant before relying on handoff/routing.",
  });

  pushCheck(checks, {
    key: "calendar",
    label: "Calendar",
    status: calendarCount > 0 ? "ready" : "info",
    message:
      calendarCount > 0
        ? "At least one active calendar integration exists."
        : "No active calendar integration. Bookings can still be local-only.",
  });

  const callingEnabled = Boolean(vapiConfig?.isActive);
  const callingReady =
    !callingEnabled ||
    (vapiConfig?.callingProvider === "BOLNA"
      ? Boolean(
          vapiConfig.bolnaApiKey &&
            vapiConfig.bolnaAgentId &&
            vapiConfig.bolnaFromPhoneNumber
        )
      : Boolean(vapiConfig?.apiKey && vapiConfig.phoneNumberId && vapiConfig.assistantId));
  pushCheck(checks, {
    key: "ai_calling",
    label: "AI calling",
    status: callingEnabled ? (callingReady ? "ready" : "needs_action") : "disabled",
    message: callingEnabled
      ? callingReady
        ? "AI calling provider credentials and route identifiers are configured."
        : "AI calling is active but missing required provider credentials or route identifiers."
      : "AI calling is disabled.",
  });

  pushCheck(checks, {
    key: "crm",
    label: "CRM",
    status: crmConfig?.isActive
      ? crmConfig.apiKey || crmConfig.accessToken
        ? "ready"
        : "needs_action"
      : "disabled",
    message: crmConfig?.isActive
      ? crmConfig.apiKey || crmConfig.accessToken
        ? "CRM sync is active and has credentials."
        : "CRM sync is active but missing credentials."
      : "CRM sync is disabled.",
  });

  const summary = summarize(checks);
  const productionTrafficAllowed = checks
    .filter((check) => isBlockingCheck(check.key))
    .every((check) => check.status === "ready" || check.status === "disabled");

  return {
    generatedAt: new Date().toISOString(),
    productionTrafficAllowed,
    summary,
    checks,
  };
}

function pushCheck(
  checks: WorkspaceReadinessCheck[],
  check: WorkspaceReadinessCheck
) {
  checks.push(check);
}

function summarize(checks: WorkspaceReadinessCheck[]) {
  return {
    ready: checks.filter((check) => check.status === "ready").length,
    needsAction: checks.filter((check) => check.status === "needs_action").length,
    disabled: checks.filter((check) => check.status === "disabled").length,
    info: checks.filter((check) => check.status === "info").length,
  };
}

function isBlockingCheck(key: string) {
  return [
    "workspace_profile",
    "whatsapp_core",
    "ai_provider",
    "worker_runtime",
    "durable_storage",
    "knowledge_base",
    "business_assets",
    "consultant_routing",
    "ai_calling",
    "crm",
  ].includes(key);
}

async function getKnowledgeReadinessStats(workspaceId: string) {
  try {
    const rows = await prisma.$queryRaw<
      Array<{
        readyActiveDocuments: bigint;
        failedActiveDocuments: bigint;
        processingActiveDocuments: bigint;
      }>
    >`
      SELECT
        COUNT(*) FILTER (WHERE d.status = 'READY' AND d."isActive" = true) AS "readyActiveDocuments",
        COUNT(*) FILTER (WHERE d.status = 'FAILED' AND d."isActive" = true) AS "failedActiveDocuments",
        COUNT(*) FILTER (WHERE d.status = 'PROCESSING' AND d."isActive" = true) AS "processingActiveDocuments"
      FROM "KnowledgeDocument" d
      INNER JOIN "KnowledgeBase" b ON b.id = d."knowledgeBaseId"
      WHERE b."workspaceId" = ${workspaceId}
    `;
    const row = rows[0];
    return {
      readyActiveDocuments: Number(row?.readyActiveDocuments || 0),
      failedActiveDocuments: Number(row?.failedActiveDocuments || 0),
      processingActiveDocuments: Number(row?.processingActiveDocuments || 0),
    };
  } catch (error) {
    if (!isMissingColumnError(error, "isActive")) {
      throw error;
    }

    const readyActiveDocuments = await prisma.knowledgeDocument.count({
      where: {
        knowledgeBase: { workspaceId },
        status: "READY",
      },
    });
    return {
      readyActiveDocuments,
      failedActiveDocuments: 0,
      processingActiveDocuments: 0,
    };
  }
}
