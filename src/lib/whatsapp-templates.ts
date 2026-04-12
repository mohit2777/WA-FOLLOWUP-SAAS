/**
 * WhatsApp Message Template system — pre-built templates, Meta submission,
 * AI variable generation, and 24-hour window tracking.
 */

import { prisma } from "@/lib/db";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import type { UnifiedContext } from "@/lib/ai/context";
import { formatContextForPrompt } from "@/lib/ai/context";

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

// ─── SUBMIT TEMPLATE TO META FOR APPROVAL ─────────────────────

export async function submitTemplateToMeta(templateId: string) {
  const template = await prisma.whatsAppTemplate.findUnique({
    where: { id: templateId },
    include: { workspace: { include: { whatsappConfig: true } } },
  });

  if (!template) throw new Error("Template not found");
  const waConfig = template.workspace.whatsappConfig;
  if (!waConfig) throw new Error("WhatsApp not configured");

  const variables = (template.variables || []) as Array<{
    name: string;
    example: string;
  }>;

  // Build Meta API components
  const bodyParams = variables.map((v, i) => ({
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
    `https://graph.facebook.com/v21.0/${waConfig.businessAccountId}/message_templates`,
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
    await prisma.whatsAppTemplate.update({
      where: { id: templateId },
      data: {
        status: "REJECTED",
        rejectionReason: result.error.message || JSON.stringify(result.error),
      },
    });
    return { success: false, error: result.error.message || "Submission failed" };
  }

  await prisma.whatsAppTemplate.update({
    where: { id: templateId },
    data: {
      status: "PENDING",
      metaTemplateId: result.id,
      rejectionReason: null,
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

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${template.metaTemplateId}?fields=status,rejected_reason,quality_score`,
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
    },
  });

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
}): Promise<{ success: boolean; messageId?: string; error?: string; sentText?: string }> {
  const { workspaceId, leadId, templateId } = params;

  const [template, waConfig, lead] = await Promise.all([
    prisma.whatsAppTemplate.findUnique({ where: { id: templateId } }),
    prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!template) return { success: false, error: "Template not found" };
  if (!waConfig) return { success: false, error: "WhatsApp not configured" };
  if (!lead) return { success: false, error: "Lead not found" };

  const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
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
    return { success: true, messageId: msgId, sentText: messageText };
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

    return { success: true, messageId: msgId, sentText };
  }
}
