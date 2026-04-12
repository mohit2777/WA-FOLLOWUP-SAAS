import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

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
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: body.webhookSecret,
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
          apiKey: body.apiKey,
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
          apiKey: body.apiKey,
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

// GET /api/admin/customers/[id]/config — get full config (including secrets) for admin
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

  return NextResponse.json({
    whatsapp: workspace.whatsappConfig,
    retell: workspace.retellConfig,
    ai: workspace.aiConfig,
  });
}
