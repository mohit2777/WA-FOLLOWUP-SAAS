import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";

// Save workspace settings (WhatsApp, Retell, AI, Calendar configs)
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspaceId },
    include: {
      whatsappConfig: {
        select: {
          id: true,
          phoneNumberId: true,
          businessAccountId: true,
          isActive: true,
          // S6 FIX: Never expose accessToken, webhookSecret, verifyToken
        },
      },
      retellConfig: { select: { id: true, agentId: true, isActive: true, fromNumber: true } },
      aiConfig: { select: { id: true, provider: true, model: true } },
      calendarConfigs: { select: { id: true, provider: true, isActive: true } },
    },
  });

  return NextResponse.json(workspace);
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }
  if (!(["OWNER", "ADMIN"] as string[]).includes(membership.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const workspaceId = membership.workspaceId;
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
          webhookSecret: body.webhookSecret,
          isActive: body.isActive ?? true,
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: body.webhookSecret,
          isActive: body.isActive,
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
          isActive: body.isActive ?? true,
        },
        update: {
          apiKey: body.apiKey,
          agentId: body.agentId,
          isActive: body.isActive,
        },
      });
      break;

    case "ai":
      await prisma.aIConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: body.provider,
          apiKey: body.apiKey,
          model: body.model,
          systemPrompt: body.systemPrompt,
          qualificationCriteria: body.qualificationCriteria,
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

    case "workspace":
      await prisma.workspace.update({
        where: { id: workspaceId },
        data: { name: body.name },
      });
      break;

    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  // Audit log for settings update
  createAuditLog({
    workspaceId,
    userId: user.id!,
    action: "settings.update",
    resource: "settings",
    details: `Updated ${section} settings`,
  }).catch(() => {}); // fire and forget

  return NextResponse.json({ status: "updated" });
}
