import { prisma } from "@/lib/db";
import { shouldUseMockService } from "@/lib/mock-mode";
import { composeChannelSystemPrompt } from "@/lib/ai/prompting";
import crypto from "crypto";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import { VAPI_OUTBOUND_VARIABLE_KEYS } from "@/lib/vapi-placeholders";
import { normalizeVapiCustomerNumber } from "@/lib/vapi-phone";

const VAPI_API_BASE = "https://api.vapi.ai";
const VAPI_TOOL_TIMEOUT_SECONDS = 12;
const VAPI_MEMORY_TOOL_TIMEOUT_SECONDS = 8;
const VAPI_TOOL_MAX_TOKENS = 650;

export type LeadContext = {
  id: string;
  name?: string | null;
  whatsappName?: string | null;
  company?: string | null;
  whatsappPhone: string;
  score: number;
  tags: string[];
  status: string;
  email?: string | null;
};

export type VapiConfigShape = {
  apiKey?: string | null;
  publicKey?: string | null;
  phoneNumberId?: string | null;
  assistantName?: string | null;
  assistantId?: string | null;
  modelProvider: string;
  modelName: string;
  voiceProvider: string;
  voiceId: string;
  transcriberProvider: string;
  transcriberModel: string;
  language: string;
  firstMessage?: string | null;
  voicemailMessage?: string | null;
  endCallMessage?: string | null;
  systemPrompt?: string | null;
  customKeywords: string[];
  customKeyterms: string[];
};

export type UnifiedContextShape = {
  chatHistory: Array<{ role: string; content: string }>;
  callContext: string;
  leadMemory: {
    summary: string;
    latestUserIntent?: string;
    relationshipStage?: string;
    nextBestAction?: string;
    openQuestions: string[];
    lastInboundAt?: string;
    lastOutboundAt?: string;
    lastCallAt?: string;
    lastCallOutcome?: string;
  } | null;
  temporalContext: {
    currentDateTime: string;
    currentDate: string;
    timezone: string;
    lastInboundAt?: string;
    lastOutboundAt?: string;
    lastCallAt?: string;
    lastCallOutcome?: string;
    daysSinceLastInbound?: number;
    daysSinceLastOutbound?: number;
    daysSinceLastCall?: number;
  };
  knowledgeContext: string;
  interactionMemoryContext?: string;
  leadProfile: {
    name: string;
    company: string;
    phone: string;
    score: number;
    status: string;
    tags: string[];
    email?: string;
    assignedConsultant?: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      title: string | null;
    } | null;
  };
};

type VapiOutboundVariableKey = (typeof VAPI_OUTBOUND_VARIABLE_KEYS)[number];
type VapiOutboundVariableValues = Record<VapiOutboundVariableKey, string>;

type ProvisionAssistantInput = {
  workspaceId: string;
  workspaceName: string;
  config: VapiConfigShape;
  appBaseUrl: string;
  serverSecret?: string;
};

type CreateCallInput = {
  apiKey: string;
  phoneNumberId: string;
  customerNumber: string;
  customerName?: string;
  assistantId?: string;
  assistant?: Record<string, unknown>;
  assistantOverrides?: Record<string, unknown>;
  scheduleAt?: string;
  metadata?: Record<string, unknown>;
  name?: string;
};

export async function createVapiCall(input: CreateCallInput) {
  if (!input.assistantId && !input.assistant) {
    throw new Error("A saved assistantId or transient assistant is required.");
  }

  const customerNumber = normalizeVapiCustomerNumber(input.customerNumber);
  if (!customerNumber) {
    throw new Error(
      "Vapi customer phone number must include a country code in E.164 format."
    );
  }

  const body: Record<string, unknown> = {
    name: input.name,
    phoneNumberId: input.phoneNumberId,
    customer: {
      number: customerNumber,
      name: input.customerName,
    },
    metadata: input.metadata || {},
  };

  if (input.assistantId) {
    body.assistantId = input.assistantId;
  } else {
    body.assistant = input.assistant;
  }

  if (input.assistantOverrides) {
    body.assistantOverrides = input.assistantOverrides;
  }

  if (input.scheduleAt) {
    body.schedulePlan = {
      earliestAt: input.scheduleAt,
    };
  }

  if (shouldUseMockService(input.apiKey)) {
    return {
      id: `mock_vapi_call_${Date.now()}`,
      status: "queued",
      ...body,
    };
  }

  return vapiRequest(input.apiKey, "/call", {
    method: "POST",
    body,
  });
}

export async function getVapiCall(apiKey: string, callId: string) {
  if (shouldUseMockService(apiKey)) {
    return {
      id: callId,
      analysis: {
        summary:
          "Mock Vapi analysis: the caller asked about policies, agreed the service fits, and moved forward with booking.",
        structuredData: {
          outcome: "BOOKED",
          booked: true,
          followUpNeeded: false,
          bookingScheduled: true,
          nextStep: "Attend the scheduled appointment",
          labelUsed: "Policies",
        },
        successEvaluation: "pass",
      },
      artifact: {
        transcript:
          "Assistant: I can help with that. Customer: Great, let's book it. Assistant: Done.",
      },
    };
  }

  return vapiRequest(apiKey, `/call/${callId}`, {
    method: "GET",
  });
}

export async function provisionWorkspaceVapiAssistant(
  input: ProvisionAssistantInput
) {
  const apiKey = input.config.apiKey?.trim();
  if (!apiKey) {
    throw new Error("Vapi API key is required to provision the assistant.");
  }

  const assistant = await buildSavedAssistant(input);
  const existingAssistantId = input.config.assistantId?.trim();

  if (shouldUseMockService(apiKey)) {
    return {
      assistantId:
        existingAssistantId || `mock_vapi_assistant_${input.workspaceId}`,
      assistant,
    };
  }

  const savedAssistant = existingAssistantId
    ? await updateVapiAssistant(apiKey, existingAssistantId, assistant)
    : await createVapiAssistant(apiKey, assistant);

  if (input.config.phoneNumberId) {
    await updateVapiPhoneNumber(apiKey, input.config.phoneNumberId, {
      assistantId: savedAssistant.id,
    });
  }

  return {
    assistantId: savedAssistant.id as string,
    assistant,
  };
}

export async function listWorkspaceKnowledgeCatalog(workspaceId: string) {
  const docs = await prisma.knowledgeDocument.findMany({
    where: {
      knowledgeBase: {
        workspaceId,
      },
      status: "READY",
    },
    select: {
      title: true,
      label: true,
      guide: true,
      sourceType: true,
    },
    orderBy: [{ label: "asc" }, { title: "asc" }],
  });

  return docs;
}

export async function buildOutboundAssistantOverrides(input: {
  workspaceId: string;
  workspaceName: string;
  lead: LeadContext;
  unifiedContext: UnifiedContextShape;
}) {
  const knowledgeCatalog = await listWorkspaceKnowledgeCatalog(input.workspaceId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
    select: { metadata: true },
  });
  const businessProfile = getWorkspaceBusinessProfile(workspace?.metadata);
  const conversationSummary = truncateText(
    buildConversationExcerpt(input.unifiedContext),
    3200
  );
  const assignedConsultant = input.unifiedContext.leadProfile.assignedConsultant;

  return {
    variableValues: buildCompleteOutboundVariableValues({
      workspaceId: input.workspaceId,
      leadId: input.lead.id,
      workspaceName: input.workspaceName,
      leadName:
        input.lead.name ||
        input.lead.whatsappName ||
        input.unifiedContext.leadProfile.name ||
        "there",
      leadCompany:
        input.lead.company ||
        input.unifiedContext.leadProfile.company ||
        "",
      leadPhone:
        normalizeVapiCustomerNumber(input.lead.whatsappPhone) ||
        input.lead.whatsappPhone,
      leadEmail: input.lead.email || input.unifiedContext.leadProfile.email || "",
      leadStatus: input.lead.status,
      leadScore: String(input.lead.score ?? input.unifiedContext.leadProfile.score ?? 0),
      leadTags:
        input.lead.tags.length > 0 ? input.lead.tags.join(", ") : "",
      assignedConsultantName: assignedConsultant?.name || "",
      assignedConsultantTitle: assignedConsultant?.title || "",
      assignedConsultantPhone: assignedConsultant?.phone || "",
      assignedConsultantEmail: assignedConsultant?.email || "",
      businessDescription: businessProfile.description || "",
      businessType: businessProfile.businessType || "",
      targetAudience: businessProfile.targetAudience || "",
      offerSummary: businessProfile.offerSummary || "",
      valueProposition: businessProfile.valueProposition || "",
      toneGuidelines: businessProfile.toneGuidelines || "",
      bookingInstructions: businessProfile.bookingInstructions || "",
      escalationInstructions: businessProfile.escalationInstructions || "",
      prohibitedClaims:
        businessProfile.prohibitedClaims.length > 0
          ? businessProfile.prohibitedClaims.join(" | ")
          : "",
      supportedLanguages:
        businessProfile.supportedLanguages.length > 0
          ? businessProfile.supportedLanguages.join(", ")
          : "",
      workspaceTimezone: businessProfile.timezone || "UTC",
      currentDate: input.unifiedContext.temporalContext.currentDate || "",
      currentDateTime: input.unifiedContext.temporalContext.currentDateTime || "",
      lastInboundAt: input.unifiedContext.temporalContext.lastInboundAt || "",
      lastOutboundAt:
        input.unifiedContext.temporalContext.lastOutboundAt || "",
      lastCallAt: input.unifiedContext.temporalContext.lastCallAt || "",
      lastCallOutcome:
        input.unifiedContext.temporalContext.lastCallOutcome || "",
      daysSinceLastInbound:
        input.unifiedContext.temporalContext.daysSinceLastInbound != null
          ? String(input.unifiedContext.temporalContext.daysSinceLastInbound)
          : "",
      daysSinceLastOutbound:
        input.unifiedContext.temporalContext.daysSinceLastOutbound != null
          ? String(input.unifiedContext.temporalContext.daysSinceLastOutbound)
          : "",
      daysSinceLastCall:
        input.unifiedContext.temporalContext.daysSinceLastCall != null
          ? String(input.unifiedContext.temporalContext.daysSinceLastCall)
          : "",
      nextBestAction:
        input.unifiedContext.leadMemory?.nextBestAction ||
        "",
      knowledgeCatalog: buildKnowledgeCatalogText(knowledgeCatalog),
      conversationSummary,
    }),
  };
}

export function buildBrowserAssistant(
  config: VapiConfigShape,
  workspaceName: string
) {
  return {
    name: `${workspaceName} Browser Test`,
    firstMessage: config.firstMessage || "Hi, how can I help today?",
    voicemailMessage: config.voicemailMessage || "Please call back when you're free.",
    endCallMessage: config.endCallMessage || "Goodbye.",
    voice: {
      provider: config.voiceProvider,
      voiceId: config.voiceId,
    },
    transcriber: buildTranscriberConfig(config),
    model: {
      provider: config.modelProvider,
      model: config.modelName,
      messages: [
        {
          role: "system",
          content:
            "You are a browser-based test assistant. If the user asks you to reflect a state change in the UI, use the updatePlaygroundStatus tool.",
        },
      ],
      tools: [
        {
          type: "function",
          async: true,
          function: {
            name: "updatePlaygroundStatus",
            description:
              "Update the browser playground status message when the user asks for a UI-side change.",
            parameters: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  description: "Short status text to display in the playground.",
                },
              },
              required: ["message"],
            },
          },
          messages: [
            {
              type: "request-start",
              content: "Updating the browser playground.",
              blocking: false,
            },
          ],
        },
      ],
    },
    clientMessages: ["tool-calls"],
  };
}

export function verifyVapiRequest(
  authHeader: string | null,
  expectedSecret?: string
) {
  const expected = expectedSecret?.trim();
  if (!expected) {
    return (
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_UNSIGNED_VAPI_WEBHOOKS === "true"
    );
  }

  if (!authHeader) {
    return false;
  }

  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : authHeader;

  const providedBuffer = Buffer.from(bearer.trim());
  const expectedBuffer = Buffer.from(expected);

  return (
    providedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

async function buildSavedAssistant(input: ProvisionAssistantInput) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
    select: { metadata: true },
  });
  const businessProfile = getWorkspaceBusinessProfile(workspace?.metadata);
  const agentArchitecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  const promptTemplate = buildVoicePromptTemplate(
    input.config,
    input.workspaceName,
    businessProfile,
    agentArchitecture
  );
  const textTemplates = buildVoiceMessageTemplates(input.config, input.workspaceName);
  const tools: Array<Record<string, unknown>> = [];

  if (agentArchitecture.vapiVoice.allowKnowledgeBaseTool) {
    tools.push(buildInteractionMemoryTool(input.appBaseUrl, input.serverSecret));
    tools.push(buildKnowledgeLookupTool(input.appBaseUrl, input.serverSecret));
  } else {
    tools.push(buildInteractionMemoryTool(input.appBaseUrl, input.serverSecret));
  }
  if (agentArchitecture.vapiVoice.allowBookingTool) {
    tools.push(buildBookingTool(input.appBaseUrl, input.serverSecret));
  }
  if (agentArchitecture.vapiVoice.allowHumanHandoffTool) {
    tools.push(buildHumanHandoffTool(input.appBaseUrl, input.serverSecret));
  }
  if (agentArchitecture.vapiVoice.allowLeadStatusTool) {
    tools.push(buildLeadStatusTool(input.appBaseUrl, input.serverSecret));
  }
  tools.push(buildFinalizeCallTool(input.appBaseUrl, input.serverSecret));
  if (agentArchitecture.vapiVoice.allowEndCallTool) {
    tools.push({
      type: "endCall",
    });
  }

  return {
    name: input.config.assistantName || `${input.workspaceName} Voice Agent`,
    firstMessage: textTemplates.firstMessage,
    voicemailMessage: textTemplates.voicemailMessage,
    endCallMessage: textTemplates.endCallMessage,
    server: {
      url: `${input.appBaseUrl}/api/webhooks/vapi`,
      ...(input.serverSecret ? { secret: input.serverSecret } : {}),
    },
    serverMessages: [
      "status-update",
      "tool-calls",
      "transcript",
      "end-of-call-report",
    ],
    artifactPlan: {
      recordingEnabled: true,
      loggingEnabled: true,
      fullMessageHistoryEnabled: true,
      transcriptPlan: {
        enabled: true,
        assistantName: input.workspaceName,
        userName: "Customer",
      },
    },
    analysisPlan: {
      summaryPrompt:
        "Summarize the call in 2-4 sentences, focusing on customer intent, objections, any booking outcome, and the next step.",
      structuredDataPrompt:
        "Extract the final lead outcome, whether a booking was completed, whether follow-up is needed, the next step, and the most relevant knowledge label used in the call.",
      structuredDataSchema: {
        type: "object",
        properties: {
          outcome: {
            type: "string",
            enum: [
              "BOOKED",
              "INTERESTED",
              "NOT_INTERESTED",
              "CALLBACK_REQUESTED",
              "VOICEMAIL",
              "NO_ANSWER",
              "UNRESOLVED",
            ],
          },
          confidence: { type: "number" },
          booked: { type: "boolean" },
          followUpNeeded: { type: "boolean" },
          bookingScheduled: { type: "boolean" },
          bookingStart: { type: "string" },
          bookingLink: { type: "string" },
          nextStep: { type: "string" },
          labelUsed: { type: "string" },
          notes: { type: "string" },
        },
        required: ["outcome", "booked", "followUpNeeded"],
      },
      successEvaluationPrompt:
        "Mark the call as successful if the customer booked, requested a callback, requested more information, or confirmed a meaningful next step.",
      successEvaluationRubric: "PassFail",
    },
    voice: {
      provider: input.config.voiceProvider,
      voiceId: input.config.voiceId,
    },
    transcriber: buildTranscriberConfig(input.config),
    model: {
      provider: input.config.modelProvider,
      model: input.config.modelName,
      messages: [
        {
          role: "system",
          content: promptTemplate,
        },
      ],
      tools,
    },
  };
}

export function buildVoiceMessageTemplates(
  config: VapiConfigShape,
  workspaceName: string
) {
  return {
    firstMessage:
      config.firstMessage ||
      "Hi {{leadName}}, this is {{workspaceName}}. I'm following up on your recent inquiry.",
    voicemailMessage:
      config.voicemailMessage ||
      "Hi, this is {{workspaceName}}. I'm following up on your recent inquiry. Please call or message us back when you have a moment.",
    endCallMessage:
      config.endCallMessage || "Thanks for your time. Goodbye.",
    assistantName:
      config.assistantName || `${workspaceName} Voice Agent`,
  };
}

export function buildVoicePromptTemplate(
  config: VapiConfigShape,
  workspaceName: string,
  businessProfile: ReturnType<typeof getWorkspaceBusinessProfile>,
  agentArchitecture?: ReturnType<typeof getWorkspaceAgentArchitecture>
) {
  return composeChannelSystemPrompt({
    channel: "VAPI_VOICE",
    basePrompt: buildVoiceBasePromptTemplate(config, agentArchitecture),
    workspaceName,
    businessProfile,
    agentArchitecture,
  });
}

export function buildVoiceBasePromptTemplate(
  config: VapiConfigShape,
  agentArchitecture?: ReturnType<typeof getWorkspaceAgentArchitecture>
) {
  const basePrompt =
    config.systemPrompt?.trim() ||
    "You are Priya, the voice lead-conversion advisor for {{workspaceName}}. Your job is to answer accurately, qualify intent, and help the caller move to the next useful step in a natural human tone.";
  const toolRules = buildVoiceToolRules(agentArchitecture);

  return [
    basePrompt,
    "",
    "MANDATORY FIRST ACTION:",
    "- Before your first spoken sentence, call lookupInteractionMemory to load the lead's conversation history, prior call outcomes, and saved preferences.",
    "- Use the returned memory to personalize your greeting and avoid repeating questions the lead has already answered.",
    "- If the tool call fails or returns empty, proceed using the pre-loaded lead context below.",
    "",
    "Voice channel rules:",
    "- Speak naturally, clearly, and briefly.",
    "- Never invent pricing, policy, procedure, service, or booking details.",
    "- CRITICAL: This is a FOLLOW-UP call. The lead has likely already been in contact via WhatsApp. Do NOT introduce yourself as if meeting for the first time if conversation history exists. Reference what you know about them.",
    ...toolRules,
    "- If the caller is uninterested, wrap up politely.",
    "- Confirm the next step before ending the call.",
    "- If the lead qualifies or asks who will call them, mention the assigned consultant when one is present. Do not invent consultant details.",
    "- If the caller says they already spoke with the assigned consultant or that the consultant is already handling them, acknowledge it, stop qualification, call updateLeadStatus with QUALIFIED as an observation, call finalizeAiCallOutcome with alreadySpokeWithConsultant=true and followUpNeeded=false, then end politely.",
    "- Before ending the call, call finalizeAiCallOutcome once with the final outcome, summary, next step, and whether follow-up is needed. A booked outcome is final only when the app has a confirmed booking record.",
    "",
    "Available knowledge labels:",
    "{{knowledgeCatalog}}",
    "",
    "Lead context:",
    "- Name: {{leadName}}",
    "- Company: {{leadCompany}}",
    "- Phone: {{leadPhone}}",
    "- Email: {{leadEmail}}",
    "- Status: {{leadStatus}}",
    "- Score: {{leadScore}}/100",
    "- Tags: {{leadTags}}",
    "- Suggested next step: {{nextBestAction}}",
    "",
    "Assigned consultant:",
    "- Name: {{assignedConsultantName}}",
    "- Role: {{assignedConsultantTitle}}",
    "- Phone: {{assignedConsultantPhone}}",
    "- Email: {{assignedConsultantEmail}}",
    "",
    "Temporal context:",
    "- Current datetime: {{currentDateTime}}",
    "- Last inbound at: {{lastInboundAt}}",
    "- Last outbound at: {{lastOutboundAt}}",
    "- Last call at: {{lastCallAt}}",
    "- Last call outcome: {{lastCallOutcome}}",
    "",
    "Recent WhatsApp and prior voice context:",
    "{{conversationSummary}}",
  ].join("\n");
}

async function createVapiAssistant(
  apiKey: string,
  assistant: Record<string, unknown>
) {
  return vapiRequest(apiKey, "/assistant", {
    method: "POST",
    body: assistant,
  });
}

async function updateVapiAssistant(
  apiKey: string,
  assistantId: string,
  assistant: Record<string, unknown>
) {
  return vapiRequest(apiKey, `/assistant/${assistantId}`, {
    method: "PATCH",
    body: assistant,
  });
}

async function updateVapiPhoneNumber(
  apiKey: string,
  phoneNumberId: string,
  data: Record<string, unknown>
) {
  return vapiRequest(apiKey, `/phone-number/${phoneNumberId}`, {
    method: "PATCH",
    body: data,
  });
}

async function vapiRequest(
  apiKey: string,
  path: string,
  options: {
    method: "GET" | "POST" | "PATCH";
    body?: Record<string, unknown>;
  }
) {
  const response = await fetch(`${VAPI_API_BASE}${path}`, {
    method: options.method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Vapi request failed (${response.status}): ${text}`);
  }

  return response.json();
}

function buildKnowledgeLookupTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "lookupKnowledgeBase",
      description:
        "Use this to fetch accurate business facts, pricing, policy, procedure, or FAQ information from the labeled knowledge base before answering.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The exact customer question or a focused retrieval query.",
          },
          labelHints: {
            type: "array",
            description:
              "Optional document labels to narrow the search, such as Policies, Pricing, Admissions, or Procedures.",
            items: {
              type: "string",
            },
          },
          maxResults: {
            type: "number",
            description: "Optional number of chunks to return. Use a small number.",
          },
        },
        required: ["query"],
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/rag`,
      timeoutSeconds: VAPI_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildInteractionMemoryTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "lookupInteractionMemory",
      description:
        "Use this read-only tool to retrieve the lead's saved interaction memory: WhatsApp messages, media/images sent, outbound follow-ups, previous Vapi call summaries/transcripts, bookings, and durable lead summary.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "The caller's memory or continuity question, such as what happened before, what was sent, or previous call context.",
          },
        },
        required: ["query"],
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/interaction-memory`,
      timeoutSeconds: VAPI_MEMORY_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildBookingTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "bookCustomerAppointment",
      description:
        "Use this only when the caller explicitly agrees to book and gives a concrete preferred date. It creates a calendar booking, updates the lead, and syncs CRM if configured.",
      parameters: {
        type: "object",
        properties: {
          preferredDate: {
            type: "string",
            description:
              "Required preferred date in YYYY-MM-DD format. Do not call this tool if the caller has not given a date.",
          },
          preferredTimeWindow: {
            type: "string",
            enum: ["morning", "afternoon", "evening", "anytime"],
            description:
              "Optional time preference. Use anytime if the caller has no preference.",
          },
          preferredTime: {
            type: "string",
            description:
              "Optional preferred time in HH:mm format when the caller gives one.",
          },
          attendeeName: {
            type: "string",
            description: "Name to use for the booking if the caller provides it.",
          },
          attendeeEmail: {
            type: "string",
            description: "Email address to attach to the booking if collected.",
          },
          notes: {
            type: "string",
            description: "Any short notes or context that should be stored with the booking.",
          },
        },
        required: ["preferredDate"],
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/book`,
      timeoutSeconds: VAPI_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildHumanHandoffTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "requestHumanHandoff",
      description:
        "Use this when the caller explicitly asks for a human, the situation is high-risk, or you are not confident autonomous handling should continue.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            enum: [
              "customer_requested_human",
              "low_confidence",
              "compliance_risk",
              "high_value_lead",
              "other",
            ],
            description: "Why the call should be handed to a human.",
          },
          note: {
            type: "string",
            description:
              "Optional short note explaining what the human should know next.",
          },
        },
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/handoff`,
      timeoutSeconds: VAPI_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildLeadStatusTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "updateLeadStatus",
      description:
        "Use this when the caller clearly communicates a non-booking lead-state observation during the call, such as interested, qualified, not interested, or lost. The app finalizer decides durable status.",
      parameters: {
        type: "object",
        properties: {
          status: {
            type: "string",
            enum: [
              "NEW",
              "QUALIFYING",
              "QUALIFIED",
              "INTERESTED",
              "NOT_INTERESTED",
              "CONVERTED",
              "LOST",
            ],
            description: "The lead-status observation to record.",
          },
          note: {
            type: "string",
            description:
              "Optional short explanation for why the status changed.",
          },
          confidence: {
            type: "number",
            description:
              "Optional confidence score between 0 and 1 for the status change.",
          },
        },
        required: ["status"],
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/lead-status`,
      timeoutSeconds: VAPI_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildFinalizeCallTool(appBaseUrl: string, serverSecret?: string) {
  return {
    type: "function",
    async: false,
    strict: true,
    maxTokens: VAPI_TOOL_MAX_TOKENS,
    function: {
      name: "finalizeAiCallOutcome",
      description:
        "Use this once before ending the call to persist the final outcome, summary, next step, and follow-up need in the app.",
      parameters: {
        type: "object",
        properties: {
          outcome: {
            type: "string",
            enum: [
              "BOOKED",
              "INTERESTED",
              "NOT_INTERESTED",
              "CALLBACK_REQUESTED",
              "VOICEMAIL",
              "NO_ANSWER",
              "UNRESOLVED",
            ],
            description: "The final call disposition.",
          },
          summary: {
            type: "string",
            description: "Short factual call summary.",
          },
          nextStep: {
            type: "string",
            description: "The next action the app or human should take.",
          },
          followUpNeeded: {
            type: "boolean",
            description: "Whether the lead needs a follow-up after the call.",
          },
          bookingScheduled: {
            type: "boolean",
            description: "Whether a booking was scheduled during the call.",
          },
          alreadySpokeWithConsultant: {
            type: "boolean",
            description:
              "True when the caller says they already spoke with the assigned consultant or the consultant is already handling them.",
          },
          notes: {
            type: "string",
            description: "Optional operational notes for the workspace team.",
          },
        },
        required: ["outcome", "summary"],
      },
    },
    server: {
      url: `${appBaseUrl}/api/vapi/tools/finalize-call`,
      timeoutSeconds: VAPI_TOOL_TIMEOUT_SECONDS,
      ...(serverSecret ? { secret: serverSecret } : {}),
    },
    messages: [],
  };
}

function buildTranscriberConfig(config: VapiConfigShape) {
  const transcriber: Record<string, unknown> = {
    provider: config.transcriberProvider,
    model: config.transcriberModel,
    language: config.language || "en",
    smartFormat: true,
  };

  const keywordList = normalizeKeywords(config.customKeywords);
  const keytermList = normalizeKeyterms(config.customKeyterms);

  if (config.transcriberProvider === "deepgram") {
    if (config.transcriberModel.toLowerCase().includes("nova-3")) {
      if (keytermList.length > 0) {
        transcriber.keyterm = keytermList;
      }
    } else {
      if (keywordList.length > 0) {
        transcriber.keywords = keywordList;
      }
      if (keytermList.length > 0) {
        transcriber.keyterm = keytermList;
      }
    }
  } else {
    if (keywordList.length > 0) {
      transcriber.wordBoost = keywordList;
    }
    if (keytermList.length > 0) {
      transcriber.keytermsPrompt = keytermList;
    }
  }

  return transcriber;
}

export function buildVoiceToolRules(
  architecture?: ReturnType<typeof getWorkspaceAgentArchitecture>
) {
  const rules: string[] = [];

  if (architecture?.vapiVoice.allowKnowledgeBaseTool !== false) {
    rules.push(
      "- Use the lookupInteractionMemory tool early when the caller asks about prior WhatsApp messages, follow-ups, previous calls, bookings, or what was sent before. It is read-only and gives structured interaction history."
    );
    rules.push(
      "- Use the lookupKnowledgeBase tool whenever the caller asks about business facts, pricing, policies, procedures, offers, FAQs, or any factual detail."
    );
  } else {
    rules.push(
      "- The knowledge lookup tool is disabled, so if a factual business answer is missing, say you will have a teammate follow up instead of guessing."
    );
  }

  if (architecture?.vapiVoice.allowBookingTool !== false) {
    rules.push(
      "- Use the bookCustomerAppointment tool only when the caller clearly agrees to book and gives a concrete preferred date."
    );
    rules.push(
      "- If the caller wants a booking but no date is clear, do not call the booking tool; record the intent in finalization and explain that the team will follow up on WhatsApp or with a human."
    );
  } else {
    rules.push(
      "- Direct booking is disabled, so collect the booking intent and offer a human or WhatsApp follow-up instead."
    );
  }

  if (architecture?.vapiVoice.allowHumanHandoffTool) {
    rules.push(
      "- Use the requestHumanHandoff tool when the caller explicitly asks for a human, when compliance risk appears, or when confidence drops too low."
    );
  }

  if (architecture?.vapiVoice.allowLeadStatusTool) {
    rules.push(
      "- Use the updateLeadStatus tool when the caller clearly moves into a new non-booking observed state such as interested, qualified, not interested, or lost. The app finalizer decides durable lead status."
    );
  }

  if (architecture?.vapiVoice.allowEndCallTool === false) {
    rules.push(
      "- The explicit endCall tool is disabled, so wrap up naturally and let the platform end the call."
    );
  }

  return rules;
}

function buildConversationExcerpt(context: UnifiedContextShape) {
  const recentMessages = context.chatHistory.slice(-6);
  const messageLines = recentMessages.map(
    (message) => `${message.role.toUpperCase()}: ${message.content}`
  );

  const blocks = [
    context.leadMemory?.summary
      ? `Lead memory:\n${context.leadMemory.summary}`
      : "",
    context.interactionMemoryContext
      ? `Structured interaction memory:\n${truncateText(
          context.interactionMemoryContext,
          1800
        )}`
      : "",
    context.callContext ? `Previous call outcomes:\n${context.callContext}` : "",
    messageLines.length > 0 ? `Recent conversation:\n${messageLines.join("\n")}` : "",
    context.knowledgeContext ? `Most recent RAG context:\n${context.knowledgeContext}` : "",
  ].filter(Boolean);

  return blocks.join("\n\n");
}

function buildCompleteOutboundVariableValues(
  values: Partial<Record<VapiOutboundVariableKey, unknown>>
): VapiOutboundVariableValues {
  return VAPI_OUTBOUND_VARIABLE_KEYS.reduce((acc, key) => {
    const value = values[key];
    acc[key] = value == null ? "" : String(value);
    return acc;
  }, {} as VapiOutboundVariableValues);
}

function buildKnowledgeCatalogText(
  knowledgeCatalog: Array<{
    title: string;
    label: string | null;
    guide: string | null;
  }>
) {
  if (knowledgeCatalog.length === 0) {
    return "";
  }

  return knowledgeCatalog
    .map((doc) => {
      const parts = [doc.label || doc.title];
      if (doc.guide) {
        parts.push(doc.guide);
      }
      return `- ${parts.join(": ")}`;
    })
    .join("\n");
}

function normalizeKeywords(keywords: string[]) {
  return keywords
    .map((keyword) => keyword.trim())
    .filter(Boolean)
    .filter((keyword) => !keyword.includes(" "));
}

function normalizeKeyterms(keyterms: string[]) {
  return keyterms.map((term) => term.trim()).filter(Boolean);
}

function truncateText(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(0, maxLength - 3))}...`;
}
