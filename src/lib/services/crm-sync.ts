/**
 * CRM Sync Service — handles syncing lead data to external CRM providers.
 * Extracted from pipeline.ts for module separation.
 */

import { prisma } from "@/lib/db";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "crmSync" });

export async function syncLeadToCrm(data: {
  workspaceId: string;
  leadId: string;
  trigger: string;
}) {
  const { workspaceId, leadId, trigger } = data;
  const timer = logger.startTimer("syncLeadToCrm", {
    workspaceId,
    leadId,
    trigger,
  });

  const [crmConfig, lead] = await Promise.all([
    prisma.crmConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findFirst({ where: { id: leadId, workspaceId } }),
  ]);

  if (!crmConfig?.isActive) {
    timer.success({ skipped: true, reason: "crm_inactive" });
    return;
  }
  if (!lead) {
    const error = new Error("Lead not found");
    timer.fail(error);
    throw error;
  }

  if (trigger === "qualified" && !crmConfig.syncOnQualify) {
    timer.success({ skipped: true, reason: "sync_on_qualify_disabled" });
    return;
  }
  if (trigger === "booked" && !crmConfig.syncOnBooked) {
    timer.success({ skipped: true, reason: "sync_on_booked_disabled" });
    return;
  }
  if (trigger === "qualified" && lead.score < crmConfig.minScoreToSync) {
    timer.success({
      skipped: true,
      reason: "score_below_threshold",
      score: lead.score,
      minScoreToSync: crmConfig.minScoreToSync,
    });
    return;
  }

  // Check existing sync
  const existingSync = await prisma.crmSyncLog.findFirst({
    where: { leadId, workspaceId, status: "SUCCESS", action: "CREATE_LEAD" },
    orderBy: { createdAt: "desc" },
  });

  const client = createCrmClient({
    provider: crmConfig.provider as CrmProvider,
    apiKey: crmConfig.apiKey,
    instanceUrl: crmConfig.instanceUrl || undefined,
    accessToken: crmConfig.accessToken || undefined,
  });

  const leadData: CrmLeadData = {
    name: lead.name || lead.whatsappName || undefined,
    email: lead.email || undefined,
    phone: lead.whatsappPhone,
    company: lead.company || undefined,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    metadata: (lead.metadata || {}) as Record<string, unknown>,
    source: "LeadFlow AI",
  };

  const fieldMapping = crmConfig.fieldMapping as Record<string, string> | null;
  let result;
  let action: "CREATE_LEAD" | "UPDATE_LEAD";

  if (existingSync?.crmRecordId) {
    action = "UPDATE_LEAD";
    result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
  } else {
    action = "CREATE_LEAD";
    result = await client.createLead(leadData, fieldMapping || undefined);
  }

  await prisma.crmSyncLog.create({
    data: {
      workspaceId,
      leadId,
      provider: crmConfig.provider,
      crmRecordId: result.crmRecordId,
      action,
      status: result.success ? "SUCCESS" : "FAILED",
      payload: leadData as any,
      response: result.rawResponse as any,
      errorMessage: result.error,
    },
  });

  if (!result.success) {
    const error = new Error(`CRM sync failed: ${result.error}`);
    timer.fail(error, {
      action,
      provider: crmConfig.provider,
    });
    throw error;
  }

  timer.success({
    action,
    provider: crmConfig.provider,
    crmRecordId: result.crmRecordId,
  });
  return { action, crmRecordId: result.crmRecordId };
}
