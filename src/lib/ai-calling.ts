import crypto from "crypto";

const BOLNA_API_BASE = "https://api.bolna.ai";

export type AICallingProvider = "VAPI" | "BOLNA";

type CreateBolnaCallInput = {
  apiKey: string;
  agentId: string;
  recipientPhoneNumber: string;
  fromPhoneNumber: string;
  scheduledAt?: string;
  userData?: Record<string, unknown>;
  agentData?: Record<string, unknown>;
};

export type AICallingToolRoute = {
  name: string;
  url: string;
  description: string;
};

type ToolNameFormat = "camel" | "snake";

const AI_CALLING_TOOL_NAMES = {
  lookupInteractionMemory: "lookup_interaction_memory",
  lookupKnowledgeBase: "lookup_knowledge_base",
  bookCustomerAppointment: "book_customer_appointment",
  requestHumanHandoff: "request_human_handoff",
  updateLeadStatus: "update_lead_status",
  finalizeAiCallOutcome: "finalize_ai_call_outcome",
} as const;

export function normalizeAICallingProvider(value: unknown): AICallingProvider {
  return String(value || "").toUpperCase() === "BOLNA" ? "BOLNA" : "VAPI";
}

export function getAICallingProviderLabel(provider: AICallingProvider) {
  return provider === "BOLNA" ? "Bolna.ai" : "Vapi";
}

export function getAppBaseUrlFromEnv() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export async function createBolnaCall(input: CreateBolnaCallInput) {
  const body: Record<string, unknown> = {
    agent_id: input.agentId,
    recipient_phone_number: input.recipientPhoneNumber,
    from_phone_number: input.fromPhoneNumber,
    user_data: input.userData || {},
  };

  if (input.scheduledAt) {
    body.scheduled_at = input.scheduledAt;
  }

  if (input.agentData && Object.keys(input.agentData).length > 0) {
    body.agent_data = input.agentData;
  }

  if (isMockBolnaKey(input.apiKey)) {
    return {
      id: `mock_bolna_call_${Date.now()}`,
      execution_id: `mock_bolna_call_${Date.now()}`,
      status: "queued",
      ...body,
    };
  }

  const response = await fetch(`${BOLNA_API_BASE}/call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  const result = parseJsonObject(text);

  if (!response.ok) {
    throw new Error(
      `Bolna request failed (${response.status}): ${
        result?.message || result?.error || text
      }`
    );
  }

  return result || {};
}

export function getAICallingToolRoutes(appBaseUrl: string): AICallingToolRoute[] {
  const base = appBaseUrl.replace(/\/$/, "");
  return [
    {
      name: "lookupInteractionMemory",
      url: `${base}/api/ai-calling/tools/interaction-memory`,
      description: "Read prior WhatsApp messages, calls, bookings, and durable lead memory.",
    },
    {
      name: "lookupKnowledgeBase",
      url: `${base}/api/ai-calling/tools/rag`,
      description: "Retrieve exact workspace knowledge-base facts before answering factual questions.",
    },
    {
      name: "bookCustomerAppointment",
      url: `${base}/api/ai-calling/tools/book`,
      description:
        "Create a booking when the caller explicitly agrees to a meeting and gives a preferred date.",
    },
    {
      name: "requestHumanHandoff",
      url: `${base}/api/ai-calling/tools/handoff`,
      description: "Escalate the lead to a human and pause autonomous handling.",
    },
    {
      name: "updateLeadStatus",
      url: `${base}/api/ai-calling/tools/lead-status`,
      description:
        "Record a non-booking lead-status observation from the call. The app finalizer decides durable lead status.",
    },
    {
      name: "finalizeAiCallOutcome",
      url: `${base}/api/ai-calling/tools/finalize-call`,
      description: "Persist the final call outcome, summary, and next step before the call ends.",
    },
  ];
}

export function getAICallingWebhookUrls(appBaseUrl: string) {
  const base = appBaseUrl.replace(/\/$/, "");
  return {
    vapi: `${base}/api/webhooks/vapi`,
    bolna: `${base}/api/webhooks/bolna`,
  };
}

export function buildAICallingPromptToolContract(
  appBaseUrl: string,
  options: { toolNameFormat?: ToolNameFormat } = {}
) {
  const routes = getAICallingToolRoutes(appBaseUrl);
  const names = getAICallingToolNames(options.toolNameFormat || "camel");

  return [
    "AI CALLING TOOL CONTRACT",
    "",
    "Call context variables supplied by this app:",
    "- workspaceId: the workspace/client ID.",
    "- leadId: the lead ID.",
    "- providerCallId: the provider execution/call ID when available.",
    "- callProvider: VAPI or BOLNA.",
    "",
    "Required tool behavior:",
    `1. Before the first substantive answer, call ${names.lookupInteractionMemory} with workspaceId and leadId.`,
    `2. Before answering factual business, pricing, policy, project, inventory, or availability questions, call ${names.lookupKnowledgeBase}.`,
    `3. Only call ${names.bookCustomerAppointment} after the caller clearly agrees to book or schedule and you have a concrete preferredDate. If no date is clear, finalize with bookingScheduled=false and ask the team to follow up.`,
    `4. Call ${names.requestHumanHandoff} when the caller asks for a person, compliance risk appears, or confidence is low.`,
    `5. Call ${names.updateLeadStatus} to record an observation when the caller clearly becomes interested, qualified, not interested, converted, or lost. Do not use it to mark booked.`,
    `6. If the caller says they already spoke with the assigned consultant, greet them, stop qualification, call ${names.updateLeadStatus} with QUALIFIED as an observation, then ${names.finalizeAiCallOutcome} with alreadySpokeWithConsultant=true and followUpNeeded=false.`,
    `7. Before ending the call, always call ${names.finalizeAiCallOutcome} exactly once with outcome, summary, nextStep, followUpNeeded, bookingScheduled, and alreadySpokeWithConsultant. A booked outcome is final only when the app has a confirmed booking record.`,
    "8. If a tool fails, do not invent the result. Explain that the team will follow up and continue safely.",
    "",
    "Tool URLs:",
    ...routes.map((route) => `- ${formatToolName(route.name, names)}: ${route.url}`),
  ].join("\n");
}

export function buildBolnaCustomFunctionTemplates(input: {
  appBaseUrl: string;
  tokenPlaceholder?: string;
}) {
  const tokenPlaceholder =
    input.tokenPlaceholder || "Bearer <AI_CALLING_TOOL_SECRET>";
  const routes = Object.fromEntries(
    getAICallingToolRoutes(input.appBaseUrl).map((route) => [route.name, route.url])
  );

  return [
    {
      name: AI_CALLING_TOOL_NAMES.lookupInteractionMemory,
      description: "Retrieve the lead's previous WhatsApp, voice, booking, and saved memory context.",
      pre_call_message: "Let me quickly check the lead history.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
          query: { type: "string" },
        },
        required: ["workspaceId", "leadId"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(
        routes.lookupInteractionMemory,
        tokenPlaceholder,
        {
          workspaceId: "%(workspaceId)s",
          leadId: "%(leadId)s",
          providerCallId: "%(providerCallId)s",
          provider: "BOLNA",
          query: "%(query)s",
        }
      ),
    },
    {
      name: AI_CALLING_TOOL_NAMES.lookupKnowledgeBase,
      description: "Fetch exact business facts from the workspace knowledge base before answering factual questions.",
      pre_call_message: "Let me verify that from our project information.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
          query: { type: "string" },
          labelHints: {
            type: "string",
            description: "Optional comma-separated knowledge labels to prefer.",
          },
          maxResults: { type: "integer" },
        },
        required: ["workspaceId", "leadId", "query"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(routes.lookupKnowledgeBase, tokenPlaceholder, {
        workspaceId: "%(workspaceId)s",
        leadId: "%(leadId)s",
        providerCallId: "%(providerCallId)s",
        provider: "BOLNA",
        query: "%(query)s",
        labelHints: "%(labelHints)s",
        maxResults: "%(maxResults)i",
      }),
    },
    {
      name: AI_CALLING_TOOL_NAMES.bookCustomerAppointment,
      description:
        "Create a booking after explicit caller agreement and a concrete preferred date.",
      pre_call_message: "I am saving the appointment details.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
          preferredDate: { type: "string" },
          preferredTimeWindow: {
            type: "string",
            enum: ["morning", "afternoon", "evening", "anytime"],
          },
          preferredTime: { type: "string" },
          attendeeName: { type: "string" },
          attendeeEmail: { type: "string" },
          notes: { type: "string" },
        },
        required: ["workspaceId", "leadId", "preferredDate"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(routes.bookCustomerAppointment, tokenPlaceholder, {
        workspaceId: "%(workspaceId)s",
        leadId: "%(leadId)s",
        providerCallId: "%(providerCallId)s",
        provider: "BOLNA",
        preferredDate: "%(preferredDate)s",
        preferredTimeWindow: "%(preferredTimeWindow)s",
        preferredTime: "%(preferredTime)s",
        attendeeName: "%(attendeeName)s",
        attendeeEmail: "%(attendeeEmail)s",
        notes: "%(notes)s",
      }),
    },
    {
      name: AI_CALLING_TOOL_NAMES.requestHumanHandoff,
      description: "Escalate to a human and pause autonomous handling.",
      pre_call_message: "I am asking a consultant to follow up.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
          reason: {
            type: "string",
            enum: [
              "customer_requested_human",
              "low_confidence",
              "compliance_risk",
              "high_value_lead",
              "other",
            ],
          },
          note: { type: "string" },
        },
        required: ["workspaceId", "leadId", "reason"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(routes.requestHumanHandoff, tokenPlaceholder, {
        workspaceId: "%(workspaceId)s",
        leadId: "%(leadId)s",
        providerCallId: "%(providerCallId)s",
        provider: "BOLNA",
        reason: "%(reason)s",
        note: "%(note)s",
      }),
    },
    {
      name: AI_CALLING_TOOL_NAMES.updateLeadStatus,
      description:
        "Record a non-booking lead-status observation from the live call. The app finalizer decides durable status.",
      pre_call_message: "I am updating the lead status.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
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
          },
          note: { type: "string" },
          confidence: { type: "number" },
        },
        required: ["workspaceId", "leadId", "status"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(routes.updateLeadStatus, tokenPlaceholder, {
        workspaceId: "%(workspaceId)s",
        leadId: "%(leadId)s",
        providerCallId: "%(providerCallId)s",
        provider: "BOLNA",
        status: "%(status)s",
        note: "%(note)s",
        confidence: "%(confidence)f",
      }),
    },
    {
      name: AI_CALLING_TOOL_NAMES.finalizeAiCallOutcome,
      description: "Persist the final call outcome, summary, and next step before ending the call.",
      pre_call_message: "I am saving the call outcome.",
      parameters: {
        type: "object",
        properties: {
          workspaceId: { type: "string" },
          leadId: { type: "string" },
          providerCallId: { type: "string" },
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
          summary: { type: "string" },
          nextStep: { type: "string" },
          followUpNeeded: { type: "boolean" },
          bookingScheduled: { type: "boolean" },
          alreadySpokeWithConsultant: { type: "boolean" },
          notes: { type: "string" },
        },
        required: ["workspaceId", "leadId", "outcome", "summary"],
      },
      key: "custom_task",
      value: buildBolnaToolApiConfig(routes.finalizeAiCallOutcome, tokenPlaceholder, {
        workspaceId: "%(workspaceId)s",
        leadId: "%(leadId)s",
        providerCallId: "%(providerCallId)s",
        provider: "BOLNA",
        outcome: "%(outcome)s",
        summary: "%(summary)s",
        nextStep: "%(nextStep)s",
        followUpNeeded: "%(followUpNeeded)s",
        bookingScheduled: "%(bookingScheduled)s",
        alreadySpokeWithConsultant: "%(alreadySpokeWithConsultant)s",
        notes: "%(notes)s",
      }),
    },
  ];
}

export function verifyAICallingToolRequest(authHeader: string | null) {
  return verifySharedSecret(authHeader, [
    process.env.AI_CALLING_TOOL_SECRET,
    process.env.BOLNA_TOOL_SECRET,
    process.env.BOLNA_WEBHOOK_SECRET,
    process.env.VAPI_SERVER_SECRET,
  ]);
}

export function verifyAICallingWebhookRequest(
  authHeader: string | null,
  provider: AICallingProvider
) {
  const providerSecrets =
    provider === "BOLNA"
      ? [process.env.BOLNA_WEBHOOK_SECRET, process.env.BOLNA_TOOL_SECRET]
      : [process.env.VAPI_SERVER_SECRET];

  return verifySharedSecret(authHeader, [
    ...providerSecrets,
    process.env.AI_CALLING_WEBHOOK_SECRET,
    process.env.AI_CALLING_TOOL_SECRET,
  ]);
}

function verifySharedSecret(
  authHeader: string | null,
  candidates: Array<string | undefined>
) {
  const expectedSecrets = candidates
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));

  if (expectedSecrets.length === 0) {
    return (
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_UNSIGNED_VAPI_WEBHOOKS === "true"
    );
  }

  if (!authHeader) {
    return false;
  }

  const provided = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : authHeader.trim();

  for (const expected of expectedSecrets) {
    const providedBuffer = Buffer.from(provided);
    const expectedBuffer = Buffer.from(expected);
    if (
      providedBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      return true;
    }
  }

  return false;
}

function buildBolnaToolApiConfig(
  url: unknown,
  tokenPlaceholder: string,
  param: Record<string, unknown>
) {
  return {
    method: "POST",
    url,
    api_token: tokenPlaceholder,
    headers: {
      "Content-Type": "application/json",
    },
    param,
  };
}

function getAICallingToolNames(format: ToolNameFormat) {
  return format === "snake"
    ? AI_CALLING_TOOL_NAMES
    : {
        lookupInteractionMemory: "lookupInteractionMemory",
        lookupKnowledgeBase: "lookupKnowledgeBase",
        bookCustomerAppointment: "bookCustomerAppointment",
        requestHumanHandoff: "requestHumanHandoff",
        updateLeadStatus: "updateLeadStatus",
        finalizeAiCallOutcome: "finalizeAiCallOutcome",
      };
}

function formatToolName(
  routeName: string,
  names: ReturnType<typeof getAICallingToolNames>
) {
  switch (routeName) {
    case "lookupInteractionMemory":
      return names.lookupInteractionMemory;
    case "lookupKnowledgeBase":
      return names.lookupKnowledgeBase;
    case "bookCustomerAppointment":
      return names.bookCustomerAppointment;
    case "requestHumanHandoff":
      return names.requestHumanHandoff;
    case "updateLeadStatus":
      return names.updateLeadStatus;
    case "finalizeAiCallOutcome":
      return names.finalizeAiCallOutcome;
    default:
      return routeName;
  }
}

function parseJsonObject(text: string) {
  if (!text.trim()) {
    return null;
  }

  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isMockBolnaKey(apiKey: string) {
  const normalized = apiKey.toLowerCase();
  return normalized.startsWith("mock") || normalized.includes("test_bolna");
}
