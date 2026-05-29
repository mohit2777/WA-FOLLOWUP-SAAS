import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { createCrmClient } from "@/lib/crm";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";

// GET /api/crm — get CRM config for current workspace
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const config = await prisma.crmConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
    select: {
      id: true,
      provider: true,
      apiKey: true,
      instanceUrl: true,
      accessToken: true,
      isActive: true,
      syncOnQualify: true,
      syncOnBooked: true,
      fieldMapping: true,
      minScoreToSync: true,
      createdAt: true,
      updatedAt: true,
      // Never expose raw keys
    },
  });

  return NextResponse.json({
    config: config
      ? {
          ...config,
          apiKey: undefined,
          accessToken: undefined,
          hasApiKey: Boolean(config.apiKey),
          hasAccessToken: Boolean(config.accessToken),
        }
      : null,
  });
}

// PUT /api/crm — create or update CRM config
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const workspaceId = membership.workspaceId;
  const body = await req.json();

  const { provider, apiKey, instanceUrl, accessToken, isActive, syncOnQualify, syncOnBooked, fieldMapping, minScoreToSync } = body;

  if (!provider) {
    return NextResponse.json({ error: "Provider is required" }, { status: 400 });
  }

  const config = await prisma.crmConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider,
      apiKey: apiKey || "",
      instanceUrl,
      accessToken,
      isActive: isActive ?? false,
      syncOnQualify: syncOnQualify ?? true,
      syncOnBooked: syncOnBooked ?? true,
      fieldMapping: fieldMapping || undefined,
      minScoreToSync: minScoreToSync ?? 70,
    },
    update: {
      provider,
      ...(apiKey !== undefined && { apiKey }),
      ...(instanceUrl !== undefined && { instanceUrl }),
      ...(accessToken !== undefined && { accessToken }),
      ...(isActive !== undefined && { isActive }),
      ...(syncOnQualify !== undefined && { syncOnQualify }),
      ...(syncOnBooked !== undefined && { syncOnBooked }),
      ...(fieldMapping !== undefined && { fieldMapping }),
      ...(minScoreToSync !== undefined && { minScoreToSync }),
    },
  });

  return NextResponse.json({ id: config.id, provider: config.provider, isActive: config.isActive });
}

// POST /api/crm — test CRM connection
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) return superAdminResponse;

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const body = await req.json();
  const existing = await prisma.crmConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
    select: {
      provider: true,
      apiKey: true,
      instanceUrl: true,
      accessToken: true,
    },
  });

  const provider = body.provider || existing?.provider;
  const apiKey = body.apiKey || existing?.apiKey;
  const instanceUrl = body.instanceUrl || existing?.instanceUrl;
  const accessToken = body.accessToken || existing?.accessToken;

  if (!provider || !apiKey) {
    return NextResponse.json({ error: "Provider and API key are required" }, { status: 400 });
  }

  try {
    const client = createCrmClient({ provider, apiKey, instanceUrl, accessToken });
    const result = await client.testConnection();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ connected: false, error: String(err) });
  }
}
