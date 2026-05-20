import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { authenticateWorkspaceApiKey, readBearerToken } from "@/lib/api-key-auth";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { assignConsultantToLead } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { evaluateAndApplyLeadRouting } from "@/lib/services/lead-routing";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;
  const searchParams = req.nextUrl.searchParams;
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim();
  const page = parseInt(searchParams.get("page") || "1");
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "20"), 1), 100);

  const where: any = { workspaceId };
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { whatsappName: { contains: search, mode: "insensitive" } },
      { whatsappPhone: { contains: search } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
    ];
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { conversations: true, bookings: true } },
        assignedConsultant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            title: true,
          },
        },
        conversations: {
          orderBy: { updatedAt: "desc" as const },
          take: 1,
          include: {
            messages: { orderBy: { createdAt: "desc" as const }, take: 1 },
            _count: { select: { messages: true } },
          },
        },
      },
    }),
    prisma.lead.count({ where }),
  ]);

  return NextResponse.json({
    leads,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function POST(req: NextRequest) {
  const access = await resolveLeadWriteAccess(req);
  if (!access) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const phone = normalizePhone(readString(body.whatsappPhone || body.phone));
  if (!phone) {
    return NextResponse.json(
      { error: "A WhatsApp phone number is required." },
      { status: 400 }
    );
  }

  const sendInitialWhatsApp = body.sendInitialWhatsApp !== false;
  const templateName = readString(body.templateName || body.initialTemplateName);
  const templateLanguage =
    readString(body.templateLanguage || body.initialTemplateLanguage) || "en";
  const templateComponents = Array.isArray(body.templateComponents)
    ? body.templateComponents
    : Array.isArray(body.initialTemplateComponents)
      ? body.initialTemplateComponents
      : undefined;
  const sendFollowUpWhatsApp = body.sendFollowUpWhatsApp !== false;
  const followUpTemplateName = readString(
    body.followUpTemplateName ||
      body.initialFollowUpTemplateName ||
      body.templateName ||
      body.initialTemplateName
  );
  const followUpTemplateLanguage =
    readString(body.followUpTemplateLanguage) || templateLanguage;
  const followUpTemplateComponents = Array.isArray(body.followUpTemplateComponents)
    ? body.followUpTemplateComponents
    : templateComponents;
  const followUpMessagePreview =
    readString(body.followUpMessagePreview) ||
    readString(body.messagePreview) ||
    null;

  if (sendInitialWhatsApp && !templateName) {
    return NextResponse.json(
      {
        error:
          "templateName is required for form-submission WhatsApp outreach. Form leads start outside the 24-hour window and must use an approved WhatsApp template.",
      },
      { status: 400 }
    );
  }

  const metadata = normalizeMetadata(body.metadata);
  const source = readString(body.source) || "FORM";
  const existingLead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId: access.workspaceId,
        whatsappPhone: phone,
      },
    },
    select: {
      id: true,
      metadata: true,
    },
  });
  const submittedAt = new Date().toISOString();
  const mergedMetadata = {
    ...normalizeMetadata(existingLead?.metadata),
    ...metadata,
    source,
    formSubmission: {
      ...normalizeMetadata(
        normalizeMetadata(existingLead?.metadata).formSubmission
      ),
      submittedAt,
      apiKeyId: access.apiKeyId || null,
    },
  };
  const updateData: Prisma.LeadUpdateInput = {
    metadata: mergedMetadata,
  };
  const maybeWhatsappName = readString(body.whatsappName);
  const maybeName = readString(body.name);
  const maybeEmail = readString(body.email);
  const maybeCompany = readString(body.company);
  if (maybeWhatsappName) updateData.whatsappName = maybeWhatsappName;
  if (maybeName) updateData.name = maybeName;
  if (maybeEmail) updateData.email = maybeEmail;
  if (maybeCompany) updateData.company = maybeCompany;
  if (body.tags !== undefined) updateData.tags = normalizeTags(body.tags);

  const lead = await prisma.lead.upsert({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId: access.workspaceId,
        whatsappPhone: phone,
      },
    },
    create: {
      workspaceId: access.workspaceId,
      whatsappPhone: phone,
      whatsappName: readString(body.whatsappName) || null,
      name: readString(body.name) || null,
      email: readString(body.email) || null,
      company: readString(body.company) || null,
      tags: normalizeTags(body.tags),
      metadata: mergedMetadata,
      status: "NEW",
    },
    update: updateData,
  });

  await recordLeadTimelineEvent({
    workspaceId: access.workspaceId,
    leadId: lead.id,
    type: "NOTE_ADDED",
    source: "FORM_SUBMISSION",
    summary: "Lead created or updated from a form submission.",
    details: {
      apiKeyId: access.apiKeyId || null,
      source,
    },
  });

  const assignedConsultantId = readString(body.assignedConsultantId);
  if (assignedConsultantId) {
    await assignConsultantToLead({
      workspaceId: access.workspaceId,
      leadId: lead.id,
      consultantId: assignedConsultantId,
      force: true,
      assignedByUserId: access.userId || null,
      reason: "form_submission",
    });
  }

  let initialWhatsApp: Record<string, unknown> | null = null;
  if (sendInitialWhatsApp) {
    try {
      initialWhatsApp = await sendInitialTemplate({
        workspaceId: access.workspaceId,
        leadId: lead.id,
        to: phone,
        templateName,
        templateLanguage,
        templateComponents,
        contentPreview:
          readString(body.messagePreview) ||
          `Initial WhatsApp template sent for form lead: ${templateName}`,
      });
    } catch (error) {
      await Promise.all([
        recordLeadTimelineEvent({
          workspaceId: access.workspaceId,
          leadId: lead.id,
          type: "NOTE_ADDED",
          source: "FORM_SUBMISSION",
          summary: "Initial WhatsApp template failed during form lead intake.",
          details: {
            templateName,
            error: error instanceof Error ? error.message : String(error),
          },
        }),
        touchLeadAutomationState({
          workspaceId: access.workspaceId,
          leadId: lead.id,
          status: "HANDOFF_REQUIRED",
          patch: {
            replyRequired: true,
            handoffReason: "DELIVERY_FAILURE",
            nextActionAt: null,
            lastAiDecision: {
              source: "FORM_SUBMISSION",
              action: "initial_whatsapp_template_failed",
              templateName,
            },
          },
        }),
      ]);

      return NextResponse.json(
        {
          lead,
          initialWhatsApp: {
            sent: false,
            templateName,
            error: error instanceof Error ? error.message : "Template send failed",
          },
          routing: { action: "blocked_initial_whatsapp_failed" },
        },
        { status: 502 }
      );
    }
  }

  const routing = await evaluateAndApplyLeadRouting({
    workspaceId: access.workspaceId,
    leadId: lead.id,
    trigger: "FORM_SUBMISSION",
    reason: "form_lead_created",
    assignedByUserId: access.userId || null,
    whatsAppFollowUp:
      sendFollowUpWhatsApp && followUpTemplateName
        ? {
            templateName: followUpTemplateName,
            templateLanguage: followUpTemplateLanguage,
            templateComponents: followUpTemplateComponents || null,
            content: followUpMessagePreview,
          }
        : undefined,
  });

  return NextResponse.json({
    lead,
    initialWhatsApp,
    routing,
  });
}

async function resolveLeadWriteAccess(req: NextRequest) {
  const token =
    readBearerToken(req.headers.get("authorization")) ||
    req.headers.get("x-api-key") ||
    "";

  if (token) {
    const apiAccess = await authenticateWorkspaceApiKey(token);
    if (apiAccess) {
      return {
        workspaceId: apiAccess.workspaceId,
        apiKeyId: apiAccess.apiKeyId,
        userId: null,
      };
    }
  }

  const user = await getCurrentUser();
  if (!user) return null;
  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return null;

  return {
    workspaceId: membership.workspaceId,
    apiKeyId: null,
    userId: user.id!,
  };
}

async function sendInitialTemplate(input: {
  workspaceId: string;
  leadId: string;
  to: string;
  templateName: string;
  templateLanguage: string;
  templateComponents?: unknown[];
  contentPreview: string;
}) {
  const config = await prisma.whatsAppConfig.findFirst({
    where: {
      workspaceId: input.workspaceId,
      isActive: true,
    },
  });

  if (!config) {
    throw new Error("Active WhatsApp configuration is required.");
  }

  const conversation =
    (await prisma.conversation.findFirst({
      where: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        channel: "WHATSAPP",
        isActive: true,
      },
      orderBy: { updatedAt: "desc" },
    })) ||
    (await prisma.conversation.create({
      data: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        channel: "WHATSAPP",
        isActive: true,
        isAiEnabled: true,
      },
    }));

  const client = createWhatsAppClient(config.accessToken, config.phoneNumberId);
  const externalMessageId = await client.sendTemplateMessage(
    input.to,
    input.templateName,
    input.templateLanguage,
    input.templateComponents
  );

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "ASSISTANT",
      content: input.contentPreview,
      whatsappMsgId: externalMessageId,
      metadata: {
        source: "FORM_SUBMISSION",
        sendMode: "FORM_SUBMISSION_TEMPLATE",
        templateName: input.templateName,
      },
    },
  });
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });

  await createOutboundMessageRecord({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: conversation.id,
    externalMessageId,
    templateName: input.templateName,
    sendMode: "FORM_SUBMISSION_TEMPLATE",
    status: "SENT",
    content: input.contentPreview,
    variableData: {
      templateLanguage: input.templateLanguage,
      templateComponents: input.templateComponents
        ? (input.templateComponents as Prisma.InputJsonArray)
        : null,
    } satisfies Prisma.InputJsonObject,
  });

  return {
    sent: true,
    externalMessageId,
    conversationId: conversation.id,
    templateName: input.templateName,
  };
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePhone(value: string) {
  return value.replace(/[^\d+]/g, "").replace(/^\+/, "");
}

function normalizeTags(value: unknown) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function normalizeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}
