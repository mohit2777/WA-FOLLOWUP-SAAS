import { prisma } from "@/lib/db";
import { headers } from "next/headers";

export type AuditAction =
  | "user.login"
  | "user.register"
  | "user.password_reset"
  | "user.delete_account"
  | "workspace.create"
  | "workspace.update"
  | "workspace.delete"
  | "lead.create"
  | "lead.update"
  | "lead.delete"
  | "lead.export"
  | "lead.import"
  | "lead.memory_rebuild"
  | "knowledge_base.create"
  | "knowledge_document.create"
  | "knowledge_document.update"
  | "knowledge_document.reprocess"
  | "knowledge_document.delete"
  | "knowledge.search_test"
  | "business_asset.create"
  | "business_asset.update"
  | "business_asset.disable"
  | "business_asset.delete"
  | "business_asset.search_test"
  | "booking.create"
  | "booking.status_update"
  | "booking.reschedule"
  | "automation.job_retry"
  | "automation.job_cancel"
  | "provider_event.replay"
  | "consultant.assign"
  | "consultant.unassign"
  | "consultant.update"
  | "consultant.handoff_claim"
  | "consultant.handoff_resolve"
  | "sequence.create"
  | "sequence.update"
  | "sequence.delete"
  | "settings.update"
  | "team.invite"
  | "team.create_account"
  | "team.remove"
  | "team.role_change"
  | "team.password_reset"
  | "crm.configure"
  | "crm.sync"
  | "billing.subscribe"
  | "billing.cancel"
  | "billing.upgrade"
  | "api_key.create"
  | "api_key.revoke"
  | "admin.impersonate"
  | "conversation.handoff"
  | "conversation.manual_message";

interface AuditLogParams {
  workspaceId: string;
  userId: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  details?: string;
}

export async function createAuditLog(params: AuditLogParams): Promise<void> {
  try {
    const headersList = await headers();
    const ipAddress =
      headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headersList.get("x-real-ip") ||
      "unknown";
    const userAgent = headersList.get("user-agent") || "unknown";

    await prisma.auditLog.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId,
        details: params.details,
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    // Audit logging should never break the main flow
    console.error("Audit log error:", error);
  }
}
