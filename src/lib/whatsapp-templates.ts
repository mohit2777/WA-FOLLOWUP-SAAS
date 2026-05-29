/**
 * WhatsApp Message Template system — pre-built templates, Meta submission,
 * AI variable generation, and 24-hour window tracking.
 */

import { prisma } from "@/lib/db";
import {
  createWhatsAppClientFromConfig,
  normalizeWhatsAppProvider,
} from "@/lib/whatsapp";
import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import type { UnifiedContext } from "@/lib/ai/context";
import { formatContextForPrompt } from "@/lib/ai/context";
import { listMetaTemplates, type MetaTemplateSummary } from "@/lib/integration-metadata";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "whatsAppTemplates" });

const META_GRAPH_VERSION = "v21.0";

const SEED_TEMPLATE_LEARNING_MARKDOWN = `# WhatsApp Template Agent Learnings

## What Works

- Write a complete message that still makes sense after variables are filled.
- Use one clear purpose per template.
- Use stable semantic variables such as first_name, project_context, next_step, and appointment_context.
- Keep variables short and backed by clear examples.
- Prefer reusable follow-up language that can fit multiple leads.
- Keep the body warm, helpful, and specific without sounding like a blast.
- Use UTILITY only when the message is clearly transactional, requested, appointment-related, or informational.
- Use MARKETING for re-engagement, promotional nudges, shortlist suggestions, or sales follow-ups.

## What Fails

- Do not start or end the template body with a variable.
- Do not place variables next to each other.
- Do not make most of the message a variable.
- Do not use vague variables like message, content, body, or text.
- Do not include unverifiable guarantees, pressure tactics, fake scarcity, or guaranteed returns.
- Do not submit nearly identical templates with only tiny wording changes.
- Do not write a template that depends on private context the customer would not understand.
- Do not use markdown-heavy formatting or long multi-paragraph messages.
`;

export type TemplateVariableDefinition = {
  name: string;
  description: string;
  example: string;
};

export type AgentTemplateDraftInput = {
  workspaceId: string;
  name: string;
  displayName: string;
  category?: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  language?: string;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  variables: TemplateVariableDefinition[];
  rationale?: string | null;
  sourceTemplateId?: string | null;
  metadata?: Record<string, unknown>;
};

export type TemplateDraftValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  variableNames: string[];
};

// ─── PRE-BUILT TEMPLATES ──────────────────────────────────────

export interface PrebuiltTemplate {
  name: string;
  displayName: string;
  category: "MARKETING" | "UTILITY";
  bodyText: string;
  headerText?: string;
  footerText?: string;
  variables: Array<{
    name: string;
    description: string;
    example: string;
  }>;
}

export const PREBUILT_TEMPLATES: PrebuiltTemplate[] = [
  {
    name: "followup_general",
    displayName: "General Follow-Up",
    category: "MARKETING",
    bodyText:
      "Hi {{first_name}}, this is {{business_name}}. {{follow_up_message}} Would love to hear from you!",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "John" },
      { name: "business_name", description: "Your business name", example: "Acme Inc" },
      { name: "follow_up_message", description: "AI-generated personalized follow-up", example: "We discussed your interest in our premium plan last week." },
    ],
  },
  {
    name: "followup_after_call",
    displayName: "Follow-Up After Call",
    category: "UTILITY",
    bodyText:
      "Hi {{first_name}}, thanks for the call! {{call_summary}} Let me know if you have any questions — happy to help.",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "Sarah" },
      { name: "call_summary", description: "AI-generated summary of key points from the call", example: "We talked about your need for automated lead qualification and how our AI can save you 10 hours a week." },
    ],
  },
  {
    name: "followup_value_offer",
    displayName: "Value Proposition Nudge",
    category: "MARKETING",
    bodyText:
      "Hey {{first_name}}, {{personalized_value}}. Want to see how it works? I can set up a quick demo for you.",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "Mike" },
      { name: "personalized_value", description: "AI-generated value proposition specific to the lead's needs", example: "I noticed you mentioned struggling with response times — our AI handles lead replies in under 30 seconds" },
    ],
  },
  {
    name: "followup_gentle_reminder",
    displayName: "Gentle Reminder",
    category: "MARKETING",
    bodyText:
      "Hi {{first_name}}, just checking in. {{reminder_context}} No pressure at all — just wanted to make sure you have everything you need.",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "Emily" },
      { name: "reminder_context", description: "AI-generated contextual reminder", example: "Last time we spoke, you were interested in our growth plan but needed to check with your team." },
    ],
  },
  {
    name: "followup_booking_invite",
    displayName: "Book a Call Invite",
    category: "UTILITY",
    bodyText:
      "Hi {{first_name}}, {{booking_reason}} Would you be available for a quick 15-min call this week? I can work around your schedule.",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "Alex" },
      { name: "booking_reason", description: "AI-generated reason to book a call", example: "based on what you shared about your lead management challenges, I think a quick walkthrough would really help." },
    ],
  },
  {
    name: "followup_re_engagement",
    displayName: "Re-Engagement",
    category: "MARKETING",
    bodyText:
      "Hey {{first_name}}, it's been a while! {{re_engagement_hook}} Would love to reconnect if you're still interested.",
    variables: [
      { name: "first_name", description: "Lead's first name", example: "David" },
      { name: "re_engagement_hook", description: "AI-generated hook referencing past interaction", example: "We've added some new features since we last chatted, including automated follow-ups that our users love." },
    ],
  },
];

// ─── SEED PRE-BUILT TEMPLATES FOR A WORKSPACE ─────────────────

export async function seedPrebuiltTemplates(workspaceId: string) {
  const existing = await prisma.whatsAppTemplate.findMany({
    where: { workspaceId, isPrebuilt: true },
    select: { name: true },
  });
  const existingNames = new Set(existing.map((t) => t.name));

  const toCreate = PREBUILT_TEMPLATES.filter((t) => !existingNames.has(t.name));

  if (toCreate.length === 0) return [];

  const created = await Promise.all(
    toCreate.map((t) =>
      prisma.whatsAppTemplate.create({
        data: {
          workspaceId,
          name: t.name,
          displayName: t.displayName,
          category: t.category,
          bodyText: t.bodyText,
          headerText: t.headerText,
          footerText: t.footerText,
          variables: t.variables,
          isPrebuilt: true,
          status: "DRAFT", // Must be submitted to Meta for approval
        },
      })
    )
  );

  return created;
}

export async function syncMetaTemplatesForWorkspace(workspaceId: string) {
  const timer = logger.startTimer("syncMetaTemplatesForWorkspace", {
    workspaceId,
  });
  const config = await prisma.whatsAppConfig.findUnique({
    where: { workspaceId },
    select: {
      provider: true,
      accessToken: true,
      businessAccountId: true,
    },
  });

  if (
    !config ||
    normalizeWhatsAppProvider(config.provider) !== "META" ||
    !config.accessToken ||
    !config.businessAccountId
  ) {
    timer.success({ synced: false, reason: "whatsapp_not_configured" });
    return [];
  }

  const remoteTemplates = await listMetaTemplates({
    accessToken: config.accessToken,
    businessAccountId: config.businessAccountId,
  });

  const synced = await Promise.all(
    remoteTemplates
      .filter((template) => template.name && template.bodyText)
      .map((template) => upsertRemoteTemplate(workspaceId, template))
  );

  timer.success({
    synced: true,
    remoteCount: remoteTemplates.length,
    localCount: synced.length,
  });
  return synced;
}

async function upsertRemoteTemplate(
  workspaceId: string,
  template: MetaTemplateSummary
) {
  const bodyText = template.bodyText || "";
  const variables = template.variableTokens.map((token) => ({
    name: token,
    description: `Value for {{${token}}}`,
    example: exampleForVariable(token),
  }));

  return prisma.whatsAppTemplate.upsert({
    where: {
      workspaceId_name: {
        workspaceId,
        name: normalizeTemplateName(template.name),
      },
    },
    create: {
      workspaceId,
      name: normalizeTemplateName(template.name),
      displayName: humanizeTemplateName(template.name),
      category: normalizeTemplateCategory(template.category),
      language: template.language || "en",
      status: normalizeTemplateStatus(template.status),
      headerText: template.headerText || null,
      bodyText,
      footerText: template.footerText || null,
      variables,
      metaTemplateId: template.id,
      isPrebuilt: false,
      metadata: {
        importedFromMeta: true,
        syncedAt: new Date().toISOString(),
      },
    },
    update: {
      category: normalizeTemplateCategory(template.category),
      language: template.language || "en",
      status: normalizeTemplateStatus(template.status),
      headerText: template.headerText || null,
      bodyText,
      footerText: template.footerText || null,
      variables,
      metaTemplateId: template.id,
      rejectionReason:
        normalizeTemplateStatus(template.status) === "REJECTED"
          ? "Rejected in Meta. Sync details from the local template action for the exact reason."
          : undefined,
      lastSyncedAt: new Date(),
      metadata: {
        importedFromMeta: true,
        syncedAt: new Date().toISOString(),
      },
    },
  });
}

export function validateTemplateDraft(
  input: Pick<AgentTemplateDraftInput, "name" | "displayName" | "bodyText" | "variables" | "category" | "language">
): TemplateDraftValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const bodyText = normalizeWhitespace(input.bodyText);
  const variableNames = extractTemplateVariableNames(bodyText);

  if (!input.name || !/^[a-z0-9_]+$/.test(input.name)) {
    errors.push("Template name must use lowercase letters, numbers, and underscores only.");
  }

  if (!input.displayName?.trim()) {
    errors.push("Display name is required.");
  }

  if (!bodyText) {
    errors.push("Template body is required.");
  }

  if (bodyText.length > 1024) {
    warnings.push("Template body is longer than 1024 characters. Prefer a shorter WhatsApp template body.");
  }

  if (/^\s*\{\{[a-zA-Z0-9_]+\}\}/.test(bodyText)) {
    errors.push("Template body cannot start with a variable.");
  }

  if (/\{\{[a-zA-Z0-9_]+\}\}\s*$/.test(bodyText)) {
    errors.push("Template body cannot end with a variable.");
  }

  if (/\}\}\s*\{\{/.test(bodyText)) {
    errors.push("Variables cannot be adjacent to each other.");
  }

  if (variableNames.length > 4) {
    warnings.push("Use 1 to 3 variables when possible; too many variables can make templates vague.");
  }

  const variableSet = new Set(variableNames);
  const definitions = Array.isArray(input.variables) ? input.variables : [];
  for (const token of variableNames) {
    const definition = definitions.find((variable) => variable.name === token);
    if (!definition) {
      errors.push(`Missing variable definition for {{${token}}}.`);
      continue;
    }
    if (!definition.description?.trim()) {
      errors.push(`Variable {{${token}}} needs a description.`);
    }
    if (!definition.example?.trim()) {
      errors.push(`Variable {{${token}}} needs an example.`);
    }
    if (/^(message|content|body|text|copy)$/i.test(token)) {
      errors.push(`Variable {{${token}}} is too vague. Use a semantic name.`);
    }
  }

  for (const variable of definitions) {
    if (!/^[a-z][a-z0-9_]*$/.test(variable.name)) {
      errors.push(`Variable "${variable.name}" must use lowercase snake_case.`);
    }
    if (!variableSet.has(variable.name)) {
      warnings.push(`Variable "${variable.name}" is defined but not used in the body.`);
    }
  }

  if (input.category === "AUTHENTICATION") {
    errors.push("Follow-up templates must not use AUTHENTICATION category.");
  }

  if (input.language && !/^[a-z]{2}(?:_[A-Z]{2})?$/.test(input.language)) {
    warnings.push("Language should look like en, en_US, hi, or similar Meta language codes.");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    variableNames,
  };
}

export async function createAgentGeneratedTemplateDraft(
  input: AgentTemplateDraftInput
) {
  const validation = validateTemplateDraft(input);
  if (!validation.valid) {
    throw new Error(`Template draft failed validation: ${validation.errors.join(" ")}`);
  }

  const name = await getUniqueTemplateName(input.workspaceId, normalizeTemplateName(input.name));
  return prisma.whatsAppTemplate.create({
    data: {
      workspaceId: input.workspaceId,
      name,
      displayName: input.displayName.trim(),
      category: input.category || "MARKETING",
      language: input.language || "en",
      headerText: input.headerText?.trim() || null,
      bodyText: normalizeWhitespace(input.bodyText),
      footerText: input.footerText?.trim() || null,
      variables: input.variables,
      isPrebuilt: false,
      status: "DRAFT",
      generatedByAgent: true,
      agentRationale: input.rationale || null,
      sourceTemplateId: input.sourceTemplateId || null,
      metadata: {
        ...(input.metadata || {}),
        validationWarnings: validation.warnings,
        generatedAt: new Date().toISOString(),
      },
    },
  });
}

export async function recordTemplateLearning(input: {
  workspaceId: string;
  templateId?: string | null;
  source: "META_REJECTION" | "SUBMISSION_ERROR" | "APPROVAL_SUCCESS" | "AGENT_NOTE";
  title: string;
  lesson: string;
  correction?: string | null;
  rejectionReason?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const existing = input.rejectionReason
    ? await prisma.whatsAppTemplateLearning.findFirst({
        where: {
          workspaceId: input.workspaceId,
          templateId: input.templateId || null,
          source: input.source,
          rejectionReason: input.rejectionReason,
        },
      })
    : await prisma.whatsAppTemplateLearning.findFirst({
        where: {
          workspaceId: input.workspaceId,
          templateId: input.templateId || null,
          source: input.source,
          title: input.title,
        },
      });

  if (existing) {
    return existing;
  }

  return prisma.whatsAppTemplateLearning.create({
    data: {
      workspaceId: input.workspaceId,
      templateId: input.templateId || null,
      source: input.source,
      title: input.title,
      lesson: input.lesson,
      correction: input.correction || null,
      rejectionReason: input.rejectionReason || null,
      metadata: (input.metadata || undefined) as any,
    },
  });
}

export async function renderTemplateLearningMarkdown(workspaceId: string) {
  const learnings = await prisma.whatsAppTemplateLearning.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      template: {
        select: {
          name: true,
          status: true,
        },
      },
    },
  });

  if (learnings.length === 0) {
    return SEED_TEMPLATE_LEARNING_MARKDOWN;
  }

  const dynamicLines = learnings.flatMap((learning, index) => [
    `### ${index + 1}. ${learning.title}`,
    `- Source: ${learning.source}`,
    learning.template
      ? `- Template: ${learning.template.name} (${learning.template.status})`
      : "- Template: general workspace learning",
    learning.rejectionReason
      ? `- Meta reason: ${learning.rejectionReason}`
      : null,
    `- Lesson: ${learning.lesson}`,
    learning.correction ? `- Correction: ${learning.correction}` : null,
    "",
  ].filter((line): line is string => Boolean(line)));

  return `${SEED_TEMPLATE_LEARNING_MARKDOWN}\n\n## Runtime Learnings\n\n${dynamicLines.join("\n")}`;
}

async function getUniqueTemplateName(workspaceId: string, baseName: string) {
  let candidate = baseName || "followup_template";
  for (let suffix = 1; suffix <= 20; suffix += 1) {
    const existing = await prisma.whatsAppTemplate.findUnique({
      where: {
        workspaceId_name: {
          workspaceId,
          name: candidate,
        },
      },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
    candidate = `${baseName}_r${suffix + 1}`;
  }

  return `${baseName}_${Date.now()}`;
}

// ─── SUBMIT TEMPLATE TO META FOR APPROVAL ─────────────────────

export async function submitTemplateToMeta(templateId: string) {
  const template = await prisma.whatsAppTemplate.findUnique({
    where: { id: templateId },
    include: { workspace: { include: { whatsappConfig: true } } },
  });

  if (!template) throw new Error("Template not found");
  const waConfig = template.workspace.whatsappConfig;
  if (!waConfig) throw new Error("WhatsApp not configured");
  if (normalizeWhatsAppProvider(waConfig.provider) !== "META") {
    throw new Error("Template submission is only available for Meta WhatsApp configurations.");
  }
  if (!waConfig.accessToken || !waConfig.businessAccountId) {
    throw new Error("Meta access token and WABA ID are required before template submission.");
  }

  const variables = (template.variables || []) as Array<{
    name: string;
    description?: string;
    example: string;
  }>;
  const validation = validateTemplateDraft({
    name: template.name,
    displayName: template.displayName,
    bodyText: template.bodyText,
    variables: variables.map((variable) => ({
      name: variable.name,
      description: variable.description || `Value for {{${variable.name}}}`,
      example: variable.example,
    })),
    category: template.category as "MARKETING" | "UTILITY" | "AUTHENTICATION",
    language: template.language,
  });

  if (!validation.valid) {
    const message = `Template validation failed before Meta submission: ${validation.errors.join(" ")}`;
    await recordTemplateLearning({
      workspaceId: template.workspaceId,
      templateId: template.id,
      source: "SUBMISSION_ERROR",
      title: "Template validation blocked Meta submission",
      lesson: message,
      correction: "Fix the template body, variables, and examples before submitting.",
      metadata: { validationErrors: validation.errors, validationWarnings: validation.warnings },
    });
    throw new Error(message);
  }

  // Build Meta API components
  const bodyParams = variables.map((v) => ({
    param_name: v.name,
    example: v.example,
  }));

  const components: any[] = [];

  if (template.headerText) {
    components.push({ type: "HEADER", format: "TEXT", text: template.headerText });
  }

  components.push({
    type: "BODY",
    text: template.bodyText,
    ...(bodyParams.length > 0 && {
      example: { body_text_named_params: bodyParams },
    }),
  });

  if (template.footerText) {
    components.push({ type: "FOOTER", text: template.footerText });
  }

  // Submit to Meta Graph API
  const response = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${waConfig.businessAccountId}/message_templates`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${waConfig.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: template.name,
        category: template.category,
        language: template.language,
        parameter_format: "named",
        components,
      }),
    }
  );

  const result = await response.json();

  if (result.error) {
    const errorMessage = result.error.message || JSON.stringify(result.error);
    await prisma.whatsAppTemplate.update({
      where: { id: templateId },
      data: {
        status: "REJECTED",
        rejectionReason: errorMessage,
        approvalAttemptCount: { increment: 1 },
        lastSubmittedAt: new Date(),
        metadata: {
          lastSubmissionError: result.error,
          lastSubmissionFailedAt: new Date().toISOString(),
        },
      },
    });
    await recordTemplateLearning({
      workspaceId: template.workspaceId,
      templateId,
      source: "SUBMISSION_ERROR",
      title: "Meta template submission failed",
      lesson: errorMessage,
      correction:
        "Use the Meta error to revise category, body wording, variable examples, or credentials before trying again.",
      rejectionReason: errorMessage,
      metadata: { metaError: result.error },
    });
    return { success: false, error: errorMessage };
  }

  await prisma.whatsAppTemplate.update({
    where: { id: templateId },
    data: {
      status: "PENDING",
      metaTemplateId: result.id,
      rejectionReason: null,
      approvalAttemptCount: { increment: 1 },
      lastSubmittedAt: new Date(),
      metadata: {
        metaSubmissionResponse: result,
        lastSubmittedAt: new Date().toISOString(),
      },
    },
  });

  return { success: true, metaTemplateId: result.id };
}

// ─── CHECK TEMPLATE STATUS FROM META ──────────────────────────

export async function syncTemplateStatus(templateId: string) {
  const template = await prisma.whatsAppTemplate.findUnique({
    where: { id: templateId },
    include: { workspace: { include: { whatsappConfig: true } } },
  });

  if (!template?.metaTemplateId) return null;
  const waConfig = template.workspace.whatsappConfig;
  if (!waConfig) return null;
  if (normalizeWhatsAppProvider(waConfig.provider) !== "META") return null;
  if (!waConfig.accessToken) return null;

  const response = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${template.metaTemplateId}?fields=status,rejected_reason,quality_score`,
    {
      headers: { Authorization: `Bearer ${waConfig.accessToken}` },
    }
  );

  const result = await response.json();

  if (result.error) return null;

  const statusMap: Record<string, string> = {
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
    PENDING: "PENDING",
    PAUSED: "PAUSED",
    DISABLED: "DISABLED",
  };

  const newStatus = statusMap[result.status] || "PENDING";

  await prisma.whatsAppTemplate.update({
    where: { id: templateId },
    data: {
      status: newStatus as any,
      rejectionReason: result.rejected_reason || null,
      lastSyncedAt: new Date(),
      metadata: {
        lastStatusSync: result,
        lastSyncedAt: new Date().toISOString(),
      },
    },
  });

  if (newStatus === "REJECTED" && result.rejected_reason) {
    await recordTemplateLearning({
      workspaceId: template.workspaceId,
      templateId,
      source: "META_REJECTION",
      title: "Meta rejected a follow-up template",
      lesson: result.rejected_reason,
      correction:
        "Revise the template so the purpose is clearer, variables are specific, and the content follows WhatsApp template rules.",
      rejectionReason: result.rejected_reason,
      metadata: {
        qualityScore: result.quality_score || null,
        metaTemplateId: template.metaTemplateId,
      },
    });
  } else if (newStatus === "APPROVED") {
    await recordTemplateLearning({
      workspaceId: template.workspaceId,
      templateId,
      source: "APPROVAL_SUCCESS",
      title: "Meta approved a follow-up template",
      lesson: `Template "${template.name}" was approved and can be reused for similar follow-up intent.`,
      correction:
        "Prefer this approved structure when the lead context matches the same follow-up purpose.",
      metadata: {
        qualityScore: result.quality_score || null,
        metaTemplateId: template.metaTemplateId,
      },
    });
  }

  return {
    status: newStatus,
    rejectionReason: result.rejected_reason,
    qualityScore: result.quality_score,
  };
}

// ─── 24-HOUR WINDOW CHECK ─────────────────────────────────────

export async function isWithin24HourWindow(
  workspaceId: string,
  leadId: string
): Promise<boolean> {
  const lastUserMessage = await prisma.message.findFirst({
    where: {
      conversation: { workspaceId, leadId },
      role: "USER",
    },
    orderBy: { createdAt: "desc" },
  });

  if (!lastUserMessage) return false;

  const hoursSinceLastMessage =
    (Date.now() - lastUserMessage.createdAt.getTime()) / (1000 * 60 * 60);

  return hoursSinceLastMessage < 24;
}

// ─── AI VARIABLE GENERATION ───────────────────────────────────

const VARIABLE_GEN_PROMPT = `You are an expert at writing personalized WhatsApp message variables for follow-up templates.

Given a template body, the variable definitions, and the full context of a lead (chat history, call outcomes, knowledge base), generate the most natural and personalized values for each variable.

RULES:
- Keep variable values SHORT and conversational (WhatsApp style)
- Reference specific details from conversations/calls when relevant
- Never be pushy or salesy — sound human
- Match the tone to the relationship stage
- Do NOT include the variable name in the value

RESPOND WITH VALID JSON — an object where each key is the variable name and each value is the generated text:
{
  "variable_name": "generated value",
  ...
}`;

export async function generateTemplateVariables(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  template: {
    bodyText: string;
    variables: Array<{ name: string; description: string; example: string }>;
  },
  context: UnifiedContext,
  sequenceContext?: { step: number; totalSteps: number; daysSinceLastContact: number }
): Promise<Record<string, string>> {
  const variables = template.variables || [];
  if (variables.length === 0) return {};

  let userContent = `TEMPLATE BODY:\n${template.bodyText}\n\n`;
  userContent += `VARIABLES TO FILL:\n${variables
    .map((v) => `- {{${v.name}}}: ${v.description} (example: "${v.example}")`)
    .join("\n")}\n\n`;
  userContent += `LEAD CONTEXT:\n${formatContextForPrompt(context)}`;

  if (context.chatHistory.length > 0) {
    const recentHistory = context.chatHistory.slice(-15);
    userContent += `\n\nRECENT CONVERSATION:\n${recentHistory
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join("\n")}`;
  }

  if (sequenceContext) {
    userContent += `\n\nSEQUENCE POSITION: Step ${sequenceContext.step} of ${sequenceContext.totalSteps}. Days since last contact: ${sequenceContext.daysSinceLastContact}`;
  }

  const messages: ChatMessage[] = [
    { role: "system", content: VARIABLE_GEN_PROMPT },
    { role: "user", content: userContent },
  ];

  const response = await chatCompletion(provider, apiKey, model, messages, 0.7);

  try {
    let jsonStr = response.content;
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) jsonStr = jsonMatch[1];
    const generated = JSON.parse(jsonStr.trim()) as Record<string, string>;

    // Ensure all variables have values — fall back to example if missing
    const result: Record<string, string> = {};
    for (const v of variables) {
      result[v.name] = generated[v.name] || v.example;
    }
    return result;
  } catch {
    // Fallback: use example values
    const result: Record<string, string> = {};
    for (const v of variables) {
      result[v.name] = v.example;
    }
    return result;
  }
}

// ─── SEND TEMPLATE MESSAGE WITH AI VARIABLES ──────────────────

export async function sendTemplateMessage(params: {
  workspaceId: string;
  leadId: string;
  templateId: string;
  variableOverrides?: Record<string, string>;
}): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
  sentText?: string;
  provider?: string;
}> {
  const { workspaceId, leadId, templateId } = params;

  const [template, waConfig, lead] = await Promise.all([
    prisma.whatsAppTemplate.findFirst({ where: { id: templateId, workspaceId } }),
    prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findFirst({ where: { id: leadId, workspaceId } }),
  ]);

  if (!template) return { success: false, error: "Template not found" };
  if (!waConfig) return { success: false, error: "WhatsApp not configured" };
  if (!lead) return { success: false, error: "Lead not found" };

  const client = createWhatsAppClientFromConfig(waConfig);
  const within24h = await isWithin24HourWindow(workspaceId, leadId);

  // Determine variable values — use overrides or generate with AI
  let variableValues: Record<string, string>;
  if (params.variableOverrides && Object.keys(params.variableOverrides).length > 0) {
    variableValues = params.variableOverrides;
  } else {
    // AI will generate them in the pipeline — for direct sends, use examples
    const vars = (template.variables || []) as Array<{ name: string; example: string }>;
    variableValues = {};
    for (const v of vars) {
      variableValues[v.name] = v.example;
    }
  }

  // Always set first_name from lead data
  if ("first_name" in variableValues) {
    variableValues.first_name = lead.name || lead.whatsappName || "there";
  }

  if (within24h) {
    // WITHIN 24h: Send as free-text (cheaper, no template needed)
    let messageText = template.bodyText;
    for (const [key, val] of Object.entries(variableValues)) {
      messageText = messageText.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), val);
    }

    const msgId = await client.sendTextMessage(lead.whatsappPhone, messageText);
    return { success: true, messageId: msgId, sentText: messageText, provider: client.provider };
  } else {
    // OUTSIDE 24h: Must use approved template message
    if (template.status !== "APPROVED") {
      return {
        success: false,
        error: `Template "${template.displayName}" is not approved by Meta (status: ${template.status}). ${template.rejectionReason ? `Reason: ${template.rejectionReason}` : "Submit for approval first."}`,
      };
    }

    // Build Meta template components with variable values
    const vars = (template.variables || []) as Array<{ name: string }>;
    const bodyComponents = vars.map((v) => ({
      type: "text",
      parameter_name: v.name,
      text: variableValues[v.name] || "",
    }));

    const components = [
      {
        type: "body",
        parameters: bodyComponents,
      },
    ];

    const msgId = await client.sendTemplateMessage(
      lead.whatsappPhone,
      template.name,
      template.language,
      components
    );

    // Build the rendered text for saving to conversation
    let sentText = template.bodyText;
    for (const [key, val] of Object.entries(variableValues)) {
      sentText = sentText.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), val);
    }

    return { success: true, messageId: msgId, sentText, provider: client.provider };
  }
}

function normalizeTemplateName(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 128);
}

function humanizeTemplateName(value: string) {
  return normalizeTemplateName(value)
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ") || "WhatsApp Template";
}

function normalizeTemplateStatus(value: string | null | undefined) {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "DRAFT" ||
    normalized === "PENDING" ||
    normalized === "APPROVED" ||
    normalized === "REJECTED" ||
    normalized === "PAUSED" ||
    normalized === "DISABLED"
  ) {
    return normalized as any;
  }
  return "PENDING" as any;
}

function normalizeTemplateCategory(value: string | null | undefined) {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "MARKETING" ||
    normalized === "UTILITY" ||
    normalized === "AUTHENTICATION"
  ) {
    return normalized as any;
  }
  return "MARKETING" as any;
}

function normalizeWhitespace(value: string) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTemplateVariableNames(bodyText: string) {
  const names: string[] = [];
  const regex = /\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bodyText)) !== null) {
    if (!names.includes(match[1])) {
      names.push(match[1]);
    }
  }
  return names;
}

function exampleForVariable(name: string) {
  const normalized = name.toLowerCase();
  if (normalized.includes("first_name")) return "Mohit";
  if (normalized.includes("business")) return "ThinkBig Property Management";
  if (normalized.includes("project")) return "premium homes around Kokapet";
  if (normalized.includes("budget")) return "your 2 crore budget range";
  if (normalized.includes("next")) return "I can share two suitable options today.";
  if (normalized.includes("call")) return "our previous call about your requirements";
  if (normalized.includes("appointment")) return "your site-visit preference";
  return "a short, specific lead detail";
}
