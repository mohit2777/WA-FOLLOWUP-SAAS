import { NextRequest, NextResponse } from "next/server";

import { authenticateWorkspaceApiKey, readBearerToken } from "@/lib/api-key-auth";
import { prisma } from "@/lib/db";
import {
  ingestWorkspaceLead,
  LeadInitialWhatsAppError,
  LeadIntakeValidationError,
  readString,
} from "@/lib/leads/intake";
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

  try {
    const result = await ingestWorkspaceLead({
      ...access,
      phone: body.whatsappPhone || body.phone,
      whatsappName: body.whatsappName,
      name: body.name,
      email: body.email,
      company: body.company,
      tags: body.tags,
      score: body.score,
      status: body.status,
      metadata: body.metadata,
      realEstateProfile: body.realEstateProfile,
      source: readString(body.source) || "FORM",
      assignedConsultantId: body.assignedConsultantId,
      sendInitialWhatsApp,
      templateName,
      templateLanguage,
      templateComponents,
      messagePreview: body.messagePreview,
      sendFollowUpWhatsApp,
      followUpTemplateName,
      followUpTemplateLanguage,
      followUpTemplateComponents,
      followUpMessagePreview,
      runRouting: true,
      routingReason: "form_lead_created",
      timelineSource: "FORM_SUBMISSION",
    });

    return NextResponse.json({
      lead: result.lead,
      initialWhatsApp: result.initialWhatsApp,
      routing: result.routing,
    });
  } catch (error) {
    if (error instanceof LeadIntakeValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (error instanceof LeadInitialWhatsAppError) {
      return NextResponse.json(
        {
          lead: error.lead,
          initialWhatsApp: {
            sent: false,
            templateName: error.templateName,
            error: error.message,
          },
          routing: { action: "blocked_initial_whatsapp_failed" },
        },
        { status: 502 }
      );
    }

    throw error;
  }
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
