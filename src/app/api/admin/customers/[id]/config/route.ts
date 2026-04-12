import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

// Helper: returns true if a value is a masked/redacted secret (e.g. "****abcd")
function isMaskedSecret(value: string | null | undefined): boolean {
  if (!value) return false;
  return value.startsWith("****");
}

// Helper: for update objects, only include a secret field if it was actually changed
function secretUpdate(value: string | undefined): Record<string, string> | {} {
  if (value === undefined || isMaskedSecret(value)) return {};
  return {};
}

// PUT /api/admin/customers/[id]/config — save WhatsApp/Retell/AI config for a workspace
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspaceId = params.id;
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const body = await req.json();
  const { section } = body;

  switch (section) {
    case "whatsapp":
      await prisma.whatsAppConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: body.webhookSecret || null,
          isActive: body.isActive ?? true,
          displayPhoneNumber: body.displayPhoneNumber || null,
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          // Only update secrets if they are real values (not masked)
          ...(!isMaskedSecret(body.accessToken) && body.accessToken ? { accessToken: body.accessToken } : {}),
          ...(!isMaskedSecret(body.verifyToken) && body.verifyToken ? { verifyToken: body.verifyToken } : {}),
          ...(!isMaskedSecret(body.webhookSecret) ? { webhookSecret: body.webhookSecret } : {}),
          isActive: body.isActive,
          displayPhoneNumber: body.displayPhoneNumber,
        },
      });
      break;

    case "retell":
      await prisma.retellConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          apiKey: body.apiKey,
          agentId: body.agentId,
          fromNumber: body.fromNumber || null,
          isActive: body.isActive ?? true,
        },
        update: {
          ...(!isMaskedSecret(body.apiKey) && body.apiKey ? { apiKey: body.apiKey } : {}),
          agentId: body.agentId,
          fromNumber: body.fromNumber,
          isActive: body.isActive,
        },
      });
      break;

    case "ai":
      await prisma.aIConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: body.provider || "openai",
          apiKey: body.apiKey,
          model: body.model || "gpt-4o-mini",
          systemPrompt: body.systemPrompt || null,
          qualificationCriteria: body.qualificationCriteria || null,
        },
        update: {
          provider: body.provider,
          ...(!isMaskedSecret(body.apiKey) && body.apiKey ? { apiKey: body.apiKey } : {}),
          model: body.model,
          systemPrompt: body.systemPrompt,
          qualificationCriteria: body.qualificationCriteria,
        },
      });
      break;

    case "subscription":
      await prisma.subscription.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          plan: body.plan || "TRIAL",
          status: body.status || "ACTIVE",
          stripeCustomerId: body.stripeCustomerId || `admin_${workspaceId}`,
        },
        update: {
          plan: body.plan,
          status: body.status,
        },
      });
      break;

    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  return NextResponse.json({ status: "updated", section });
}

// GET /api/admin/customers/[id]/config — get config for admin (secrets redacted)
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
    include: {
      whatsappConfig: true,
      retellConfig: true,
      aiConfig: { select: { id: true, provider: true, apiKey: true, model: true, systemPrompt: true, qualificationCriteria: true } },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Redact secrets — show only last 4 chars
  function mask(value: string | null | undefined): string | null {
    if (!value) return null;
    if (value.length <= 4) return "****";
    return "****" + value.slice(-4);
  }

  const whatsapp = workspace.whatsappConfig
    ? {
        id: workspace.whatsappConfig.id,
        phoneNumberId: workspace.whatsappConfig.phoneNumberId,
        businessAccountId: workspace.whatsappConfig.businessAccountId,
        displayPhoneNumber: workspace.whatsappConfig.displayPhoneNumber,
        accessToken: mask(workspace.whatsappConfig.accessToken),
        verifyToken: mask(workspace.whatsappConfig.verifyToken),
        webhookSecret: mask(workspace.whatsappConfig.webhookSecret),
        isActive: workspace.whatsappConfig.isActive,
      }
    : null;

  const retell = workspace.retellConfig
    ? {
        id: workspace.retellConfig.id,
        agentId: workspace.retellConfig.agentId,
        fromNumber: workspace.retellConfig.fromNumber,
        apiKey: mask(workspace.retellConfig.apiKey),
        isActive: workspace.retellConfig.isActive,
      }
    : null;

  const ai = workspace.aiConfig
    ? {
        id: workspace.aiConfig.id,
        provider: workspace.aiConfig.provider,
        model: workspace.aiConfig.model,
        apiKey: mask(workspace.aiConfig.apiKey),
        systemPrompt: workspace.aiConfig.systemPrompt,
        qualificationCriteria: workspace.aiConfig.qualificationCriteria,
      }
    : null;

  return NextResponse.json({ whatsapp, retell, ai });
}
