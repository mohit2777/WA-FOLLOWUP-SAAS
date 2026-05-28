import {
  buildChannelSystemPromptLayers,
  type SystemPromptLayer,
} from "@/lib/ai/prompting";
import {
  buildUnifiedContext,
  type UnifiedContext,
} from "@/lib/ai/context";
import { DEFAULT_QUALIFICATION_SYSTEM_PROMPT } from "@/lib/ai/qualify";
import { buildDirectWhatsAppAdvisorPrompt } from "@/lib/ai/whatsapp-direct-advisor";
import {
  buildDirectPriyaLiveToolInstructionLayer,
  buildDirectPriyaLiveToolPromptLayers,
  buildDirectPriyaLiveToolSystemPrompt,
} from "@/lib/ai/priya-live-tool-prompt";
import {
  buildCompactPriyaMemory,
  buildPriyaMemorySessionKeyFromEnv,
  formatPriyaMemoryForPrompt,
} from "@/lib/ai/priya-memory";
import { prisma } from "@/lib/db";
import { renderPromptTemplate } from "@/lib/prompt-template";
import { truncate } from "@/lib/utils";
import {
  buildOutboundAssistantOverrides,
  buildVoiceBasePromptTemplate,
  buildVoiceMessageTemplates,
  buildVoicePromptTemplate,
} from "@/lib/vapi";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
  type WorkspaceAgentArchitecture,
} from "@/lib/workspace-profile";

export const TRANSPARENCY_AGENT_IDS = [
  "whatsapp-qualification",
  "vapi-voice",
] as const;

export type TransparencyAgentId = (typeof TRANSPARENCY_AGENT_IDS)[number];

type RuntimeBlockKind =
  | "knowledge_context"
  | "conversation_history"
  | "runtime_context"
  | "variables"
  | "message_templates"
  | "analysis_plan";

type ToolSurfaceKind =
  | "context_injection"
  | "model_callable"
  | "server_action"
  | "policy_only"
  | "provider_executor";

type ToolAvailability = "enabled" | "disabled" | "conditional" | "informational";

export type AgentTransparencyPayload = {
  workspace: {
    id: string;
    name: string;
  };
  agent: {
    id: TransparencyAgentId;
    name: string;
    shortLabel: string;
    channel: "WHATSAPP" | "VAPI";
    executionMode:
      | "server_orchestrated_structured_output"
      | "direct_priya_live_tools"
      | "provider_tool_calling";
    summary: string;
    promptSurface: string;
    outputMode: string;
  };
  lead: {
    id: string;
    name: string;
    phone: string;
    status: string;
    score: number;
  } | null;
  model: {
    provider: string | null;
    model: string | null;
  };
  systemPrompt: {
    rendered: string;
    layers: Array<SystemPromptLayer & { contrastTone: string; source: string }>;
  };
  runtimeBlocks: Array<{
    id: string;
    title: string;
    kind: RuntimeBlockKind;
    content: string;
    contrastTone: string;
    note?: string;
  }>;
  tools: Array<{
    id: string;
    name: string;
    kind: ToolSurfaceKind;
    availability: ToolAvailability;
    modelCallable: boolean;
    description: string;
    trigger: string;
    endpoint?: string;
    guardrail?: string;
  }>;
  connectedKnowledge: {
    enabled: boolean;
    labels: string[];
    documents: Array<{
      id: string;
      title: string;
      label: string | null;
      guide: string | null;
      sourceType: string;
      status: string;
    }>;
  };
  notes: string[];
};

type TransparencyAgentMeta = ReturnType<typeof listTransparencyAgents>[number];

type WorkspaceSnapshot = NonNullable<
  Awaited<ReturnType<typeof loadWorkspaceSnapshot>>
>;

export function isTransparencyAgentId(value: string): value is TransparencyAgentId {
  return (TRANSPARENCY_AGENT_IDS as readonly string[]).includes(value);
}

export function listTransparencyAgents() {
  return [
    {
      id: "whatsapp-qualification" as const,
      name: "WhatsApp Agent",
      shortLabel: "Chat Management",
      channel: "WHATSAPP" as const,
      summary:
        "Runs the direct Priya WhatsApp live-tool turn: reply to the lead, extract facts, request approved tools, and leave durable workflow decisions to the app.",
    },
    {
      id: "vapi-voice" as const,
      name: "Voice Agent",
      shortLabel: "Voice Agent",
      channel: "VAPI" as const,
      summary:
        "Runs live AI calls through the configured voice provider with callable tools for knowledge lookup, booking, handoff, and lead-status updates.",
    },
  ];
}

export async function buildAgentTransparencyPayload(input: {
  workspaceId: string;
  agentId: TransparencyAgentId;
  leadId?: string | null;
}) {
  const snapshot = await loadWorkspaceSnapshot(input.workspaceId, input.leadId);
  if (!snapshot) {
    throw new Error("Workspace not found");
  }

  const meta = listTransparencyAgents().find((agent) => agent.id === input.agentId);
  if (!meta) {
    throw new Error("Unknown agent");
  }

  switch (input.agentId) {
    case "whatsapp-qualification":
      return buildQualificationPayload(snapshot, meta);
    case "vapi-voice":
      return buildVoicePayload(snapshot, meta);
    default:
      throw new Error("Unsupported agent");
  }
}

async function loadWorkspaceSnapshot(workspaceId: string, leadId?: string | null) {
  const [workspace, aiConfig, vapiConfig, knowledgeDocuments, lead] =
    await Promise.all([
      prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, name: true, metadata: true },
      }),
      prisma.aIConfig.findUnique({
        where: { workspaceId },
        select: {
          provider: true,
          model: true,
          chatSystemPrompt: true,
          followUpPrompt: true,
        },
      }),
      prisma.vapiConfig.findUnique({
        where: { workspaceId },
      }),
      prisma.knowledgeDocument.findMany({
        where: {
          knowledgeBase: { workspaceId },
        },
        select: {
          id: true,
          title: true,
          label: true,
          guide: true,
          sourceType: true,
          status: true,
        },
        orderBy: [{ label: "asc" }, { title: "asc" }],
      }),
      leadId
        ? prisma.lead.findFirst({
            where: { id: leadId, workspaceId },
          })
        : Promise.resolve(null),
    ]);

  if (!workspace) {
    return null;
  }

  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  const businessProfile = getWorkspaceBusinessProfile(workspace.metadata);

  let unifiedContext: UnifiedContext | null = null;
  if (lead?.id) {
    try {
      unifiedContext = await buildUnifiedContext(
        workspaceId,
        lead.id,
        undefined,
        { includeInteractionMemory: true }
      );
    } catch {
      unifiedContext = null;
    }
  }

  return {
    workspace,
    aiConfig,
    vapiConfig,
    knowledgeDocuments,
    lead,
    architecture,
    businessProfile,
    unifiedContext,
  };
}

function buildQualificationPayload(
  snapshot: WorkspaceSnapshot,
  meta: TransparencyAgentMeta
): AgentTransparencyPayload {
  const basePrompt =
    snapshot.aiConfig?.chatSystemPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT;
  const workspacePrompt = buildDirectWhatsAppAdvisorPrompt({
    basePrompt,
    workspaceName: snapshot.workspace.name,
    businessProfile: snapshot.businessProfile,
  });
  const appInstructionPrompt = buildDirectPriyaLiveToolInstructionLayer();
  const systemLayers = mapPromptLayers(
    buildDirectPriyaLiveToolPromptLayers({
      workspacePrompt,
      appInstructionPrompt,
    })
  );
  const renderedSystemPrompt =
    buildDirectPriyaLiveToolSystemPrompt(workspacePrompt);

  return {
    workspace: {
      id: snapshot.workspace.id,
      name: snapshot.workspace.name,
    },
    agent: {
      id: meta.id,
      name: meta.name,
      shortLabel: meta.shortLabel,
      channel: meta.channel,
      executionMode: "direct_priya_live_tools",
      summary: meta.summary,
      promptSurface:
        "Two-part Priya prompt: workspace-editable tone and collection guidance, plus the app-bound live-tool and finalizer contract.",
      outputMode:
        "Priya may call lookupLeadContext, lookupKnowledge, requestImageSend, or requestHumanHandoff, then must finish with finalizePriyaWhatsAppTurn. The app sends only the reply and owns durable workflow.",
    },
    lead: mapLead(snapshot.lead),
    model: {
      provider: snapshot.aiConfig?.provider || null,
      model: snapshot.aiConfig?.model || null,
    },
    systemPrompt: {
      rendered: renderedSystemPrompt,
      layers: systemLayers,
    },
    runtimeBlocks: buildQualificationRuntimeBlocks(snapshot),
    tools: buildQualificationTools(snapshot.architecture),
    connectedKnowledge: mapKnowledge(snapshot),
    notes: [
      "This page describes the active normal WhatsApp path: direct Priya live tools, not the retired broad WhatsApp tool-agent contract.",
      "Priya owns the lead-facing reply, collected facts, summary, confidence, and advisory score/status signals.",
      "The app owns durable lead status, durable score, calls, bookings, consultant assignment, sequence enrollment, CRM sync, retries, and WhatsApp delivery.",
      "The required terminal tool is finalizePriyaWhatsAppTurn. A turn without that finalizer is a failed Priya turn, not a successful reply.",
      "Workspace admins can edit the workspace layer. The app-bound tool and output contract is shown for transparency but is not workspace-editable.",
    ],
  };
}

async function buildVoicePayload(
  snapshot: WorkspaceSnapshot,
  meta: TransparencyAgentMeta
): Promise<AgentTransparencyPayload> {
  if (!snapshot.vapiConfig) {
    throw new Error("Vapi is not configured for this workspace.");
  }

  const basePrompt = buildVoiceBasePromptTemplate(
    snapshot.vapiConfig,
    snapshot.architecture
  );
  const systemLayers = mapPromptLayers(
    buildChannelSystemPromptLayers({
      channel: "VAPI_VOICE",
      basePrompt,
      workspaceName: snapshot.workspace.name,
      businessProfile: snapshot.businessProfile,
      agentArchitecture: snapshot.architecture,
    })
  );
  const promptTemplate = buildVoicePromptTemplate(
    snapshot.vapiConfig,
    snapshot.workspace.name,
    snapshot.businessProfile,
    snapshot.architecture
  );
  const runtimeBlocks = await buildVoiceRuntimeBlocks(snapshot, promptTemplate);

  const renderedPromptBlock = runtimeBlocks.find(
    (block) => block.id === "rendered-system-prompt"
  );

  return {
    workspace: {
      id: snapshot.workspace.id,
      name: snapshot.workspace.name,
    },
    agent: {
      id: meta.id,
      name: meta.name,
      shortLabel: meta.shortLabel,
      channel: meta.channel,
      executionMode: "provider_tool_calling",
      summary: meta.summary,
      promptSurface:
        "Saved Vapi assistant prompt template with runtime variable overrides and real callable tools.",
      outputMode:
        "Live voice turns plus optional tool calls, followed by Vapi analysis outputs and post-call server processing.",
    },
    lead: mapLead(snapshot.lead),
    model: {
      provider: snapshot.vapiConfig.modelProvider || null,
      model: snapshot.vapiConfig.modelName || null,
    },
    systemPrompt: {
      rendered: renderedPromptBlock?.content || promptTemplate,
      layers: systemLayers,
    },
    runtimeBlocks,
    tools: buildVoiceTools(snapshot.architecture),
    connectedKnowledge: mapKnowledge(snapshot),
    notes: [
      "This voice surface uses provider-native callable tools. It is separate from the direct Priya WhatsApp live-tool path.",
      "The assistant runs inside Vapi, but booking, handoff, RAG, and lead-status writes still terminate in your app endpoints with workspace guardrails.",
      "Post-call summary, structured extraction, and success evaluation are additional Vapi analysis layers beyond the live assistant prompt.",
    ],
  };
}

function buildQualificationRuntimeBlocks(snapshot: WorkspaceSnapshot) {
  const runtimeBlocks: AgentTransparencyPayload["runtimeBlocks"] = [];
  const context = snapshot.unifiedContext;

  if (!context) {
    runtimeBlocks.push({
      id: "lead-selection-needed",
      title: "Lead-Specific Runtime Context",
      kind: "runtime_context",
      contrastTone: "slate",
      content:
        "Select a lead to inspect compact Priya memory, knowledge matches, asset catalog, and recent conversation history this agent would receive at runtime.",
    });
    return runtimeBlocks;
  }

  const memorySessionKey = buildPriyaMemorySessionKeyFromEnv({
    workspaceId: snapshot.workspace.id,
    phone: context.leadProfile.phone,
  });
  const compactMemory = buildCompactPriyaMemory(context, memorySessionKey);

  runtimeBlocks.push({
    id: "priya-session-memory",
    title: "Compact Priya Session Memory",
    kind: "runtime_context",
    contrastTone: "emerald",
    content: formatPriyaMemoryForPrompt(compactMemory),
    note:
      "This is the attached workspace-plus-phone memory block Priya receives before replying. The session key is internal and must not be sent to the lead.",
  });

  runtimeBlocks.push({
    id: "knowledge-context",
    title: "Preloaded Knowledge And Asset Context",
    kind: "knowledge_context",
    contrastTone: "cyan",
    content: buildQualificationKnowledgeContext(context),
    note:
      "The app can preload relevant context before Priya runs. Priya can also call lookupKnowledge when the latest message needs a specific factual lookup.",
  });

  runtimeBlocks.push({
    id: "conversation-history",
    title: "Conversation History Messages",
    kind: "conversation_history",
    contrastTone: "amber",
    content: formatConversationHistory(context),
    note:
      "These become the chat messages passed alongside the system prompt, including the latest inbound message.",
  });

  return runtimeBlocks;
}


async function buildVoiceRuntimeBlocks(
  snapshot: WorkspaceSnapshot,
  promptTemplate: string
) {
  const runtimeBlocks: AgentTransparencyPayload["runtimeBlocks"] = [];
  const messageTemplates = buildVoiceMessageTemplates(
    snapshot.vapiConfig!,
    snapshot.workspace.name
  );

  runtimeBlocks.push({
    id: "voice-message-templates",
    title: "Call Message Templates",
    kind: "message_templates",
    contrastTone: "amber",
    content: [
      `First message template:\n${messageTemplates.firstMessage}`,
      `Voicemail template:\n${messageTemplates.voicemailMessage}`,
      `End-call template:\n${messageTemplates.endCallMessage}`,
    ].join("\n\n"),
  });

  runtimeBlocks.push({
    id: "analysis-plan",
    title: "Post-Call Analysis Plan",
    kind: "analysis_plan",
    contrastTone: "violet",
    content: [
      "Summary: Summarize the call in 2-4 sentences with customer intent, objections, booking outcome, and next step.",
      "Structured extraction: outcome, confidence, booked, followUpNeeded, bookingScheduled, bookingStart, bookingLink, nextStep, labelUsed, and notes.",
      "Success evaluation: pass if the call resulted in booking, callback request, information request, or a meaningful next step.",
    ].join("\n\n"),
    note:
      "These are not live prompt layers. They are Vapi analysis tasks applied after the call completes.",
  });

  if (!snapshot.lead || !snapshot.unifiedContext) {
    runtimeBlocks.unshift({
      id: "lead-selection-needed",
      title: "Lead Runtime Overrides",
      kind: "variables",
      contrastTone: "slate",
      content:
        "Select a lead to render Vapi variable values and the final system prompt that will be saved into the outbound call request.",
    });
    return runtimeBlocks;
  }

  const assistantOverrides = await buildOutboundAssistantOverrides({
    workspaceId: snapshot.workspace.id,
    workspaceName: snapshot.workspace.name,
    lead: {
      id: snapshot.lead.id,
      name: snapshot.lead.name,
      whatsappName: snapshot.lead.whatsappName,
      company: snapshot.lead.company,
      whatsappPhone: snapshot.lead.whatsappPhone,
      score: snapshot.lead.score,
      tags: snapshot.lead.tags || [],
      status: snapshot.lead.status,
      email: snapshot.lead.email,
    },
    unifiedContext: snapshot.unifiedContext,
  });

  const variableValues = objectToStringRecord(
    (assistantOverrides.variableValues || {}) as Record<string, unknown>
  );

  runtimeBlocks.unshift({
    id: "assistant-variables",
    title: "Assistant Variable Overrides",
    kind: "variables",
    contrastTone: "cyan",
    content: JSON.stringify(variableValues, null, 2),
    note:
      "These variables are resolved by your app and passed into Vapi when the outbound assistant is created or overridden for a call.",
  });

  runtimeBlocks.unshift({
    id: "rendered-system-prompt",
    title: "Rendered Voice System Prompt",
    kind: "runtime_context",
    contrastTone: "emerald",
    content: renderPromptTemplate(promptTemplate, variableValues),
    note:
      "This is the final prompt text after the assistant template and runtime variables are combined for this lead.",
  });

  runtimeBlocks.push({
    id: "rendered-message-preview",
    title: "Rendered Voice Message Preview",
    kind: "message_templates",
    contrastTone: "emerald",
    content: [
      `First message:\n${renderPromptTemplate(messageTemplates.firstMessage, variableValues)}`,
      `Voicemail:\n${renderPromptTemplate(messageTemplates.voicemailMessage, variableValues)}`,
      `End call:\n${renderPromptTemplate(messageTemplates.endCallMessage, variableValues)}`,
    ].join("\n\n"),
    note:
      "These are previews of the voice-side message templates after lead-specific variables are applied.",
  });

  return runtimeBlocks;
}

function buildQualificationTools(
  architecture: WorkspaceAgentArchitecture
): AgentTransparencyPayload["tools"] {
  return [
    {
      id: "priya-lead-context-tool",
      name: "lookupLeadContext",
      kind: "model_callable",
      availability: architecture.orchestration.useLeadMemory
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Priya can read compact workspace-plus-phone session memory, known preferences, open questions, recent message count, and last assistant action.",
      trigger: "Direct Priya live-tool call",
      endpoint: "Internal Priya tool -> compact memory read model",
      guardrail: "Read-only. The app owns durable memory writes and refresh timing.",
    },
    {
      id: "priya-knowledge-tool",
      name: "lookupKnowledge",
      kind: "model_callable",
      availability:
        architecture.orchestration.useKnowledgeBase &&
        architecture.whatsappQualification.allowKnowledgeBaseLookup
          ? "enabled"
          : "disabled",
      modelCallable: true,
      description:
        "Priya can search workspace TXT/CSV knowledge for factual project, pricing, policy, amenity, inventory, or process questions.",
      trigger: "Direct Priya live-tool call",
      endpoint: "Internal Priya tool -> searchKnowledgeBaseDetailed",
      guardrail: "Workspace-scoped and read-only. No answer should be invented when no match is returned.",
    },
    {
      id: "priya-image-tool",
      name: "requestImageSend",
      kind: "model_callable",
      availability:
        architecture.orchestration.useBusinessAssets &&
        architecture.whatsappQualification.allowAssetSelection
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Priya can request a workspace-owned image asset. The app validates ownership, active state, and WhatsApp-safe delivery before sending.",
      trigger: "Direct Priya live-tool call",
      endpoint: "Internal Priya tool -> workspace asset validator",
      guardrail: "Priya cannot send arbitrary external image URLs.",
    },
    {
      id: "priya-handoff-tool",
      name: "requestHumanHandoff",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowHumanHandoff
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Priya can request human handoff when the lead asks for a person, confidence is low, compliance risk appears, or a high-touch case needs a teammate.",
      trigger: "Direct Priya live-tool call",
      endpoint: "Internal Priya tool -> handoff service",
      guardrail:
        "The app performs the handoff state transition, disables AI, cancels routing jobs, writes timeline, and refreshes memory.",
    },
    {
      id: "priya-finalizer-tool",
      name: "finalizePriyaWhatsAppTurn",
      kind: "model_callable",
      availability: "enabled",
      modelCallable: true,
      description:
        "Required terminal tool. Priya returns the exact WhatsApp reply, collected data, lead summary, advisory score/status signals, handoff flag, confidence, and any explanatory toolRequests.",
      trigger: "Direct Priya terminal tool call",
      guardrail: "If this tool is not called, the Priya turn fails visibly and can be retried.",
    },
    {
      id: "priya-whatsapp-send",
      name: "WhatsApp Outbound Send",
      kind: "server_action",
      availability: "enabled",
      modelCallable: false,
      description:
        "After Priya finalizes, the app sends only the final reply text and any validated staged image through the workspace WhatsApp channel.",
      trigger: "finalizePriyaWhatsAppTurn accepted by app",
      guardrail: "Meta delivery state and outbound message records remain app-owned.",
    },
    {
      id: "app-owned-workflow-policy",
      name: "App-Owned Workflow Decisions",
      kind: "server_action",
      availability: "enabled",
      modelCallable: false,
      description:
        "The app normalizes durable score/status, routing, follow-up timing, AI call consideration, booking progression, consultant assignment, and CRM sync after Priya responds.",
      trigger: "Validated Priya output plus workspace policy",
      guardrail:
        "Priya's scoreSignal and statusSignal are advisory only. Durable workflow remains server-owned.",
    },
  ];
}

function buildVoiceTools(
  architecture: WorkspaceAgentArchitecture
): AgentTransparencyPayload["tools"] {
  return [
    {
      id: "voice-rag-tool",
      name: "lookupKnowledgeBase",
      kind: "model_callable",
      availability: architecture.vapiVoice.allowKnowledgeBaseTool
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Fetches labeled RAG matches so the voice agent can answer factual business questions without guessing.",
      trigger: "Vapi tool call",
      endpoint: "/api/vapi/tools/rag",
      guardrail: "Server rejects calls when the workspace tool toggle is off.",
    },
    {
      id: "voice-booking-tool",
      name: "bookCustomerAppointment",
      kind: "model_callable",
      availability: architecture.vapiVoice.allowBookingTool
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Creates a booking, updates the lead, and can trigger CRM sync using your app-side booking executor.",
      trigger: "Vapi tool call",
      endpoint: "/api/vapi/tools/book",
    },
    {
      id: "voice-handoff-tool",
      name: "requestHumanHandoff",
      kind: "model_callable",
      availability: architecture.vapiVoice.allowHumanHandoffTool
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Requests human follow-up when the caller asks for a person or the AI should stop autonomous handling.",
      trigger: "Vapi tool call",
      endpoint: "/api/vapi/tools/handoff",
    },
    {
      id: "voice-status-tool",
      name: "updateLeadStatus",
      kind: "model_callable",
      availability: architecture.vapiVoice.allowLeadStatusTool
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Persists non-booking lead state changes during the call and refreshes lead memory afterward. Booked finality belongs to the booking tool and app policy.",
      trigger: "Vapi tool call",
      endpoint: "/api/vapi/tools/lead-status",
    },
    {
      id: "voice-endcall-tool",
      name: "endCall",
      kind: "model_callable",
      availability: architecture.vapiVoice.allowEndCallTool
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "Vapi-native tool that lets the assistant explicitly end the call once it confirms the final next step.",
      trigger: "Vapi default tool call",
    },
  ];
}

function buildQualificationKnowledgeContext(context: UnifiedContext) {
  let enrichedKnowledge = context.knowledgeContext || "";

  if (context.knowledgeMatches.length > 0) {
    const sourceList = context.knowledgeMatches
      .map(
        (match) =>
          `- ${match.title}${match.label ? ` [${match.label}]` : ""} (${match.sourceType}, similarity ${match.similarity.toFixed(3)})`
      )
      .join("\n");
    enrichedKnowledge = `RETRIEVED KNOWLEDGE SOURCES:\n${sourceList}${
      enrichedKnowledge ? `\n\n${enrichedKnowledge}` : ""
    }`;
  }

  if (context.callContext) {
    enrichedKnowledge += `${enrichedKnowledge ? "\n\n" : ""}PREVIOUS CALL OUTCOMES:\n${context.callContext}`;
  }

  if (context.businessAssets.length > 0) {
    const assetLines = context.businessAssets.map(
      (asset) =>
        `- ${asset.id}: ${asset.title}${asset.description ? ` - ${asset.description}` : ""}`
    );
    enrichedKnowledge += `${enrichedKnowledge ? "\n\n" : ""}BUSINESS IMAGE ASSET CATALOG:\n${assetLines.join("\n")}`;
  }

  return enrichedKnowledge || "No additional knowledge context is attached for this lead.";
}

function formatConversationHistory(context: UnifiedContext) {
  if (context.chatHistory.length === 0) {
    return "No conversation history is available for this lead yet.";
  }

  return context.chatHistory
    .slice(-14)
    .map(
      (message) => `${message.role.toUpperCase()}: ${truncate(message.content, 220)}`
    )
    .join("\n");
}

function mapPromptLayers(layers: SystemPromptLayer[]) {
  return layers.map((layer) => ({
    ...layer,
    contrastTone: promptLayerTone(layer.kind),
    source: promptLayerSource(layer.kind),
  }));
}

function mapKnowledge(snapshot: WorkspaceSnapshot) {
  const readyDocs = snapshot.knowledgeDocuments.filter(
    (document) => String(document.status) === "READY"
  );
  const labels = Array.from(
    new Set(
      readyDocs
        .map((document) => document.label?.trim())
        .filter((label): label is string => Boolean(label))
    )
  );

  return {
    enabled: snapshot.architecture.orchestration.useKnowledgeBase,
    labels,
    documents: snapshot.knowledgeDocuments.map((document) => ({
      id: document.id,
      title: document.title,
      label: document.label,
      guide: document.guide,
      sourceType: String(document.sourceType),
      status: String(document.status),
    })),
  };
}

function mapLead(lead: WorkspaceSnapshot["lead"]) {
  if (!lead) {
    return null;
  }

  return {
    id: lead.id,
    name: lead.name || lead.whatsappName || lead.whatsappPhone,
    phone: lead.whatsappPhone,
    status: lead.status,
    score: lead.score,
  };
}

function promptLayerTone(kind: SystemPromptLayer["kind"]) {
  switch (kind) {
    case "base_prompt":
      return "slate";
    case "business_profile":
      return "emerald";
    case "channel_rules":
      return "amber";
    case "capability_policy":
      return "violet";
    case "strict_rules":
      return "rose";
    default:
      return "slate";
  }
}

function promptLayerSource(kind: SystemPromptLayer["kind"]) {
  switch (kind) {
    case "base_prompt":
      return "workspace prompt field plus default channel prompt";
    case "business_profile":
      return "workspace metadata.businessProfile";
    case "channel_rules":
      return "server-authored channel overlay";
    case "capability_policy":
      return "workspace metadata.agentArchitecture";
    case "strict_rules":
      return "server-authored invariant guardrails";
    default:
      return "server";
  }
}

function objectToStringRecord(input: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, String(value ?? "")])
  );
}
