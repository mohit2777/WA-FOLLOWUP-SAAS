import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import { requireSuperAdminApiAccess } from "@/lib/permissions";

// POST /api/crm/sync — manually sync a specific lead to CRM
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;
  const body = await req.json();
  const { leadId } = body;

  if (!leadId) {
    return NextResponse.json({ error: "leadId is required" }, { status: 400 });
  }

  // Get CRM config
  const crmConfig = await prisma.crmConfig.findUnique({
    where: { workspaceId },
  });
  if (!crmConfig || !crmConfig.isActive) {
    return NextResponse.json({ error: "CRM not configured or inactive" }, { status: 400 });
  }

  // Get lead
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, workspaceId },
  });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  // Check if already synced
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
    // Update existing record
    action = "UPDATE_LEAD";
    result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
  } else {
    // Create new record
    action = "CREATE_LEAD";
    result = await client.createLead(leadData, fieldMapping || undefined);
  }

  // Log the sync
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
    return NextResponse.json({ error: result.error, synced: false }, { status: 502 });
  }

  return NextResponse.json({ synced: true, crmRecordId: result.crmRecordId, action });
}

// GET /api/crm/sync — get sync logs for the workspace
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const leadId = searchParams.get("leadId");
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);

  const where: any = { workspaceId: membership.workspaceId };
  if (leadId) where.leadId = leadId;

  const logs = await prisma.crmSyncLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      lead: { select: { id: true, name: true, whatsappName: true, whatsappPhone: true } },
    },
  });

  return NextResponse.json({ logs });
}
