import type { LeadStatus, Prisma } from "@prisma/client";

import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { getOrCreateActiveConversation } from "@/lib/conversations";
import { assignConsultantToLead } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { mergeRealEstateProfile } from "@/lib/real-estate/profile";
import { createWhatsAppClientFromConfig } from "@/lib/whatsapp";
import { evaluateAndApplyLeadRouting } from "@/lib/services/lead-routing";

const LEAD_STATUSES = new Set<LeadStatus>([
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "BOOKED",
  "CONVERTED",
  "LOST",
]);

export type LeadIntakeAccess = {
  workspaceId: string;
  apiKeyId?: string | null;
  userId?: string | null;
};

export type LeadIntakeInput = LeadIntakeAccess & {
  phone: unknown;
  whatsappName?: unknown;
  name?: unknown;
  email?: unknown;
  company?: unknown;
  tags?: unknown;
  score?: unknown;
  status?: unknown;
  metadata?: unknown;
  realEstateProfile?: unknown;
  source?: unknown;
  assignedConsultantId?: unknown;
  sendInitialWhatsApp?: boolean;
  templateName?: unknown;
  templateLanguage?: unknown;
  templateComponents?: unknown;
  messagePreview?: unknown;
  sendFollowUpWhatsApp?: boolean;
  followUpTemplateName?: unknown;
  followUpTemplateLanguage?: unknown;
  followUpTemplateComponents?: unknown;
  followUpMessagePreview?: unknown;
  runRouting?: boolean;
  routingReason?: string;
  timelineSource?: string;
};

export type LeadIntakeResult = {
  lead: Awaited<ReturnType<typeof prisma.lead.upsert>>;
  created: boolean;
  initialWhatsApp: Record<string, unknown> | null;
  routing: Record<string, unknown>;
};

export async function ingestWorkspaceLead(
  input: LeadIntakeInput
): Promise<LeadIntakeResult> {
  const phone = normalizeLeadPhone(input.phone);
  if (!phone) {
    throw new LeadIntakeValidationError(
      "A valid WhatsApp phone number with country code is required."
    );
  }

  const source = readString(input.source) || "MANUAL_IMPORT";
  const existingLead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId: input.workspaceId,
        whatsappPhone: phone,
      },
    },
    select: { id: true, metadata: true },
  });

  const submittedAt = new Date().toISOString();
  const mergedMetadata = buildLeadIntakeMetadata({
    existingMetadata: existingLead?.metadata,
    inputMetadata: input.metadata,
    realEstateProfile: input.realEstateProfile,
    source,
    submittedAt,
    apiKeyId: input.apiKeyId || null,
  });

  const updateData: Prisma.LeadUpdateInput = {
    metadata: mergedMetadata as Prisma.InputJsonObject,
  };
  const createData: Prisma.LeadCreateInput = {
    workspace: { connect: { id: input.workspaceId } },
    whatsappPhone: phone,
    whatsappName: readString(input.whatsappName) || null,
    name: readString(input.name) || null,
    email: readString(input.email) || null,
    company: readString(input.company) || null,
    tags: normalizeTags(input.tags),
    metadata: mergedMetadata as Prisma.InputJsonObject,
    status: normalizeLeadStatus(input.status) || "NEW",
  };
  const maybeWhatsappName = readString(input.whatsappName);
  const maybeName = readString(input.name);
  const maybeEmail = readString(input.email);
  const maybeCompany = readString(input.company);
  const maybeStatus = normalizeLeadStatus(input.status);
  const maybeScore = normalizeLeadScore(input.score);

  if (maybeWhatsappName) updateData.whatsappName = maybeWhatsappName;
  if (maybeName) updateData.name = maybeName;
  if (maybeEmail) updateData.email = maybeEmail;
  if (maybeCompany) updateData.company = maybeCompany;
  if (input.tags !== undefined) updateData.tags = normalizeTags(input.tags);
  if (maybeStatus) updateData.status = maybeStatus;
  if (maybeScore !== null) {
    updateData.score = maybeScore;
    createData.score = maybeScore;
  }

  const lead = await prisma.lead.upsert({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId: input.workspaceId,
        whatsappPhone: phone,
      },
    },
    create: createData,
    update: updateData,
  });

  await Promise.all([
    recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: lead.id,
      type: "NOTE_ADDED",
      source: input.timelineSource || source,
      summary: existingLead
        ? "Lead updated through the production intake pipeline."
        : "Lead created through the production intake pipeline.",
      details: {
        apiKeyId: input.apiKeyId || null,
        source,
        created: !existingLead,
      },
    }),
    touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: lead.id,
      status: "ACTIVE",
      patch: {
        replyRequired: false,
        lastAiDecision: {
          source,
          action: existingLead ? "lead_updated" : "lead_created",
        },
      },
    }),
  ]);

  const assignedConsultantId = readString(input.assignedConsultantId);
  if (assignedConsultantId) {
    await assignConsultantToLead({
      workspaceId: input.workspaceId,
      leadId: lead.id,
      consultantId: assignedConsultantId,
      force: true,
      assignedByUserId: input.userId || null,
      reason: "lead_intake",
    });
  }

  const sendInitialWhatsApp = input.sendInitialWhatsApp === true;
  const templateName = readString(input.templateName);
  const templateLanguage = readString(input.templateLanguage) || "en";
  const templateComponents = Array.isArray(input.templateComponents)
    ? input.templateComponents
    : undefined;
  let initialWhatsApp: Record<string, unknown> | null = null;

  if (sendInitialWhatsApp) {
    if (!templateName) {
      throw new LeadIntakeValidationError(
        "templateName is required before sending initial WhatsApp outreach."
      );
    }

    try {
      initialWhatsApp = await sendInitialTemplate({
        workspaceId: input.workspaceId,
        leadId: lead.id,
        to: phone,
        templateName,
        templateLanguage,
        templateComponents,
        contentPreview:
          readString(input.messagePreview) ||
          `Initial WhatsApp template sent for form lead: ${templateName}`,
      });
    } catch (error) {
      await Promise.all([
        recordLeadTimelineEvent({
          workspaceId: input.workspaceId,
          leadId: lead.id,
          type: "NOTE_ADDED",
          source: input.timelineSource || source,
          summary: "Initial WhatsApp template failed during lead intake.",
          details: {
            templateName,
            error: error instanceof Error ? error.message : String(error),
          },
        }),
        touchLeadAutomationState({
          workspaceId: input.workspaceId,
          leadId: lead.id,
          status: "HANDOFF_REQUIRED",
          patch: {
            replyRequired: true,
            handoffReason: "DELIVERY_FAILURE",
            nextActionAt: null,
            lastAiDecision: {
              source,
              action: "initial_whatsapp_template_failed",
              templateName,
            },
          },
        }),
      ]);

      throw new LeadInitialWhatsAppError({
        message:
          error instanceof Error ? error.message : "Template send failed",
        lead,
        templateName,
      });
    }
  }

  if (input.runRouting === false) {
    return {
      lead,
      created: !existingLead,
      initialWhatsApp,
      routing: { action: "not_run", reason: "routing_disabled_for_intake" },
    };
  }

  const followUpTemplateName = readString(input.followUpTemplateName);
  const routing = await evaluateAndApplyLeadRouting({
    workspaceId: input.workspaceId,
    leadId: lead.id,
    trigger: "FORM_SUBMISSION",
    reason: input.routingReason || "lead_intake",
    assignedByUserId: input.userId || null,
    whatsAppFollowUp:
      input.sendFollowUpWhatsApp !== false && followUpTemplateName
        ? {
            templateName: followUpTemplateName,
            templateLanguage:
              readString(input.followUpTemplateLanguage) || templateLanguage,
            templateComponents: Array.isArray(input.followUpTemplateComponents)
              ? input.followUpTemplateComponents
              : templateComponents || null,
            content: readString(input.followUpMessagePreview) || null,
          }
        : undefined,
  });

  return {
    lead,
    created: !existingLead,
    initialWhatsApp,
    routing,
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

  const conversation = await getOrCreateActiveConversation({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    channel: "WHATSAPP",
    isAiEnabled: true,
  });

  const client = createWhatsAppClientFromConfig(config);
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
    provider: client.provider,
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

function buildLeadIntakeMetadata(input: {
  existingMetadata: unknown;
  inputMetadata: unknown;
  realEstateProfile: unknown;
  source: string;
  submittedAt: string;
  apiKeyId: string | null;
}) {
  const existing = normalizeMetadata(input.existingMetadata);
  const incoming = normalizeMetadata(input.inputMetadata);
  const existingFormSubmission = normalizeMetadata(existing.formSubmission);
  let metadata: Record<string, unknown> = {
    ...existing,
    ...incoming,
    source: input.source,
    formSubmission: {
      ...existingFormSubmission,
      submittedAt: input.submittedAt,
      apiKeyId: input.apiKeyId,
    },
  };

  const incomingProfile = normalizeMetadata(
    incoming.realEstateProfile || input.realEstateProfile
  );
  if (Object.keys(incomingProfile).length > 0) {
    metadata = mergeRealEstateProfile(metadata, incomingProfile);
  }

  return metadata;
}

export function normalizeLeadPhone(value: unknown) {
  const digits = readString(value).replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return "";
  }
  return digits;
}

export function normalizeTags(value: unknown) {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map((item) => String(item).trim()).filter(Boolean)));
  }
  if (typeof value === "string" && value.trim()) {
    return Array.from(
      new Set(value.split(/[;,]/).map((item) => item.trim()).filter(Boolean))
    );
  }
  return [];
}

export function normalizeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

export function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeLeadStatus(value: unknown): LeadStatus | null {
  const normalized = readString(value).toUpperCase().replace(/\s+/g, "_");
  return LEAD_STATUSES.has(normalized as LeadStatus)
    ? (normalized as LeadStatus)
    : null;
}

function normalizeLeadScore(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsed =
    typeof value === "number" ? value : Number(readString(value));
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return Math.max(0, Math.min(100, Math.round(parsed)));
}

export class LeadIntakeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeadIntakeValidationError";
  }
}

export class LeadInitialWhatsAppError extends Error {
  lead: LeadIntakeResult["lead"];
  templateName: string;

  constructor(input: {
    message: string;
    lead: LeadIntakeResult["lead"];
    templateName: string;
  }) {
    super(input.message);
    this.name = "LeadInitialWhatsAppError";
    this.lead = input.lead;
    this.templateName = input.templateName;
  }
}
