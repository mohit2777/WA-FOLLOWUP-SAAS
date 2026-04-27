import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { provisionWorkspaceVapiAssistant } from "@/lib/vapi";

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

// Save workspace settings (WhatsApp, Vapi, AI, Calendar configs)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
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
          embeddedSignupCompleted: true,
          displayPhoneNumber: true,
          metaAppId: true,
        },
      },
      vapiConfig: {
        select: {
          id: true,
          publicKey: true,
          phoneNumberId: true,
          assistantName: true,
          assistantId: true,
          modelProvider: true,
          modelName: true,
          voiceProvider: true,
          voiceId: true,
          transcriberProvider: true,
          transcriberModel: true,
          language: true,
          firstMessage: true,
          voicemailMessage: true,
          endCallMessage: true,
          systemPrompt: true,
          customKeywords: true,
          customKeyterms: true,
          assistantLastSyncedAt: true,
          assistantSyncError: true,
          isActive: true,
        },
      },
      aiConfig: {
        select: {
          id: true,
          provider: true,
          model: true,
          chatSystemPrompt: true,
          followUpPrompt: true,
          qualificationCriteria: true,
        },
      },
      calendarConfigs: {
        select: { id: true, provider: true, isActive: true },
      },
    },
  });

  return NextResponse.json({
    ...workspace,
    whatsapp: workspace?.whatsappConfig || null,
    vapi: workspace?.vapiConfig
      ? {
          ...workspace.vapiConfig,
          hasApiKey: true,
        }
      : null,
    ai: workspace?.aiConfig
      ? {
          ...workspace.aiConfig,
          hasApiKey: true,
        }
      : null,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const workspaceId = membership.workspaceId;
  const body = await req.json();
  const { section } = body;
  let responsePayload: Record<string, unknown> = { status: "updated" };

  switch (section) {
    case "whatsapp": {
      const existing = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });

      await prisma.whatsAppConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: body.accessToken,
          verifyToken: body.verifyToken,
          webhookSecret: trimOrNull(body.webhookSecret) || process.env.META_APP_SECRET || null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          isActive: body.isActive ?? true,
        },
        update: {
          phoneNumberId: body.phoneNumberId,
          businessAccountId: body.businessAccountId,
          accessToken: trimOrNull(body.accessToken) || existing?.accessToken || "",
          verifyToken: trimOrNull(body.verifyToken) || existing?.verifyToken || "",
          webhookSecret:
            trimOrNull(body.webhookSecret) ??
            existing?.webhookSecret ??
            process.env.META_APP_SECRET ??
            null,
          displayPhoneNumber: trimOrNull(body.displayPhoneNumber),
          isActive: body.isActive,
        },
      });
      break;
    }

    case "vapi": {
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, name: true },
      });
      if (!workspace) {
        return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
      }

      const existing = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });

      const apiKey =
        trimOrNull(body.apiKey) ||
        existing?.apiKey ||
        null;

      if (!apiKey) {
        return NextResponse.json(
          { error: "Vapi API key is required for the initial save." },
          { status: 400 }
        );
      }

      const vapiData = {
        apiKey,
        publicKey: trimOrNull(body.publicKey),
        phoneNumberId: trimOrNull(body.phoneNumberId),
        assistantName: trimOrNull(body.assistantName),
        assistantId: trimOrNull(body.assistantId) || existing?.assistantId || null,
        modelProvider: trimOrNull(body.modelProvider) || "openai",
        modelName: trimOrNull(body.modelName) || "gpt-4o",
        voiceProvider: trimOrNull(body.voiceProvider) || "vapi",
        voiceId: trimOrNull(body.voiceId) || "Elliot",
        transcriberProvider: trimOrNull(body.transcriberProvider) || "deepgram",
        transcriberModel: trimOrNull(body.transcriberModel) || "nova-3",
        language: trimOrNull(body.language) || "en",
        firstMessage: trimOrNull(body.firstMessage),
        voicemailMessage: trimOrNull(body.voicemailMessage),
        endCallMessage: trimOrNull(body.endCallMessage),
        systemPrompt: trimOrNull(body.systemPrompt),
        customKeywords: Array.isArray(body.customKeywords) ? body.customKeywords : [],
        customKeyterms: Array.isArray(body.customKeyterms) ? body.customKeyterms : [],
        isActive: body.isActive ?? true,
      };

      const savedConfig = await prisma.vapiConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          ...vapiData,
        },
        update: vapiData,
      });

      try {
        const provisioned = await provisionWorkspaceVapiAssistant({
          workspaceId,
          workspaceName: workspace.name,
          config: savedConfig,
          appBaseUrl: getAppBaseUrl(),
          serverSecret: process.env.VAPI_SERVER_SECRET,
        });

        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantId: provisioned.assistantId,
            assistantLastSyncedAt: new Date(),
            assistantSyncError: null,
          },
        });

        responsePayload = {
          ...responsePayload,
          synced: true,
          assistantId: provisioned.assistantId,
        };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Vapi assistant provisioning failed";

        await prisma.vapiConfig.update({
          where: { workspaceId },
          data: {
            assistantSyncError: message,
          },
        });

        responsePayload = {
          ...responsePayload,
          synced: false,
          warning: message,
        };
      }
      break;
    }

    case "ai": {
      const existing = await prisma.aIConfig.findUnique({
        where: { workspaceId },
      });

      const apiKey =
        trimOrNull(body.apiKey) ||
        existing?.apiKey ||
        null;

      if (!apiKey) {
        return NextResponse.json(
          { error: "LLM API key is required for the initial save." },
          { status: 400 }
        );
      }

      await prisma.aIConfig.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          provider: body.provider,
          apiKey,
          model: trimOrNull(body.model) || "gpt-4o",
          chatSystemPrompt: trimOrNull(body.chatSystemPrompt),
          followUpPrompt: trimOrNull(body.followUpPrompt),
          qualificationCriteria: body.qualificationCriteria || null,
        },
        update: {
          provider: body.provider,
          apiKey,
          model: trimOrNull(body.model) || "gpt-4o",
          chatSystemPrompt: trimOrNull(body.chatSystemPrompt),
          followUpPrompt: trimOrNull(body.followUpPrompt),
          qualificationCriteria: body.qualificationCriteria || null,
        },
      });
      break;
    }

    case "workspace": {
      const workspace = await prisma.workspace.update({
        where: { id: workspaceId },
        data: { name: body.name },
      });

      const vapiConfig = await prisma.vapiConfig.findUnique({
        where: { workspaceId },
      });

      if (vapiConfig?.isActive) {
        try {
          const provisioned = await provisionWorkspaceVapiAssistant({
            workspaceId,
            workspaceName: workspace.name,
            config: vapiConfig,
            appBaseUrl: getAppBaseUrl(),
            serverSecret: process.env.VAPI_SERVER_SECRET,
          });

          await prisma.vapiConfig.update({
            where: { workspaceId },
            data: {
              assistantId: provisioned.assistantId,
              assistantLastSyncedAt: new Date(),
              assistantSyncError: null,
            },
          });
        } catch (error) {
          await prisma.vapiConfig.update({
            where: { workspaceId },
            data: {
              assistantSyncError:
                error instanceof Error ? error.message : "Assistant sync failed",
            },
          });
        }
      }
      break;
    }

    default:
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  createAuditLog({
    workspaceId,
    userId: user.id!,
    action: "settings.update",
    resource: "settings",
    details: `Updated ${section} settings`,
  }).catch(() => {});

  return NextResponse.json(responsePayload);
}
