import {
  buildChannelSystemPromptLayers,
  composeChannelSystemPrompt,
  type SystemPromptLayer,
} from "@/lib/ai/prompting";
import {
  buildUnifiedContext,
  formatContextForPrompt,
  type UnifiedContext,
} from "@/lib/ai/context";
import { DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { DEFAULT_QUALIFICATION_SYSTEM_PROMPT } from "@/lib/ai/qualify";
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
  "whatsapp-follow-up",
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
      name: "WhatsApp Qualification Agent",
      shortLabel: "Inbound Qualifier",
      channel: "WHATSAPP" as const,
      summary:
        "Handles inbound WhatsApp messages, qualifies the lead, and decides whether to reply, book, hand off, or continue nurturing.",
    },
    {
      id: "whatsapp-follow-up" as const,
      name: "WhatsApp Follow-up Writer",
      shortLabel: "Follow-up Writer",
      channel: "WHATSAPP" as const,
      summary:
        "Generates outbound follow-up messages for sequence steps using shared memory, timing, RAG, and business asset context.",
    },
    {
      id: "vapi-voice" as const,
      name: "Vapi Voice Agent",
      shortLabel: "Voice Agent",
      channel: "VAPI" as const,
      summary:
        "Runs live AI calls in Vapi with model-callable tools for knowledge lookup, booking, handoff, and lead-status updates.",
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
    case "whatsapp-follow-up":
      return buildFollowUpPayload(snapshot, meta);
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
  const systemLayers = mapPromptLayers(
    buildChannelSystemPromptLayers({
      channel: "WHATSAPP_QUALIFICATION",
      basePrompt,
      workspaceName: snapshot.workspace.name,
      businessProfile: snapshot.businessProfile,
      agentArchitecture: snapshot.architecture,
    })
  );
  const renderedSystemPrompt = composeChannelSystemPrompt({
    channel: "WHATSAPP_QUALIFICATION",
    basePrompt,
    workspaceName: snapshot.workspace.name,
    businessProfile: snapshot.businessProfile,
    agentArchitecture: snapshot.architecture,
  });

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
        "System prompt plus runtime context, with real callable internal tools for RAG, assets, booking, handoff, sequence enrollment, reply staging, and finalization.",
      outputMode:
        "Tool calls culminating in replyToLead and finalizeConversationTurn, which together produce the outbound WhatsApp reply and structured qualification result.",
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
      "This agent now uses real model-callable tools through the shared tool-agent runner.",
      "The allowKnowledgeBaseLookup toggle still works alongside the shared orchestration.useKnowledgeBase flag, which remains the hard gate for knowledge usage.",
      "The model must stage the outbound reply through replyToLead before finalizeConversationTurn can complete successfully.",
      "Server code still performs the actual persistence, WhatsApp send, CRM sync, and automation-state updates after tool finalization.",
    ],
  };
}

function buildFollowUpPayload(
  snapshot: WorkspaceSnapshot,
  meta: TransparencyAgentMeta
): AgentTransparencyPayload {
  const basePrompt = snapshot.aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT;
  const systemLayers = mapPromptLayers(
    buildChannelSystemPromptLayers({
      channel: "WHATSAPP_FOLLOW_UP",
      basePrompt,
      workspaceName: snapshot.workspace.name,
      businessProfile: snapshot.businessProfile,
      agentArchitecture: snapshot.architecture,
    })
  );
  const renderedSystemPrompt = composeChannelSystemPrompt({
    channel: "WHATSAPP_FOLLOW_UP",
    basePrompt,
    workspaceName: snapshot.workspace.name,
    businessProfile: snapshot.businessProfile,
    agentArchitecture: snapshot.architecture,
  });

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
      executionMode: "server_orchestrated_structured_output",
      summary: meta.summary,
      promptSurface:
        "System prompt plus a user-side runtime context block. Long histories may be summarized before follow-up generation.",
      outputMode:
        "Structured JSON with message, tone, reasoning, and optional assetId.",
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
    runtimeBlocks: buildFollowUpRuntimeBlocks(snapshot),
    tools: buildFollowUpTools(snapshot.architecture),
    connectedKnowledge: mapKnowledge(snapshot),
    notes: [
      "This agent also has no model-callable tools today. It writes a draft response and the orchestrator decides how to send it.",
      "If chat history exceeds 20 messages, the follow-up flow first summarizes the conversation before building the final prompt.",
      "Template variables, image sends, and WhatsApp-window compliance are enforced by server code around the LLM, not by the LLM itself.",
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
      "This is the only agent in the repo that currently has true model-callable tools attached to the LLM.",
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
        "Select a lead to inspect the knowledge append, asset catalog, and recent conversation history this agent would receive at runtime.",
    });
    return runtimeBlocks;
  }

  runtimeBlocks.push({
    id: "knowledge-context",
    title: "Knowledge Context Append",
    kind: "knowledge_context",
    contrastTone: "cyan",
    content: buildQualificationKnowledgeContext(context),
    note:
      "This block is appended inside qualifyLead() under KNOWLEDGE BASE CONTEXT. It is not a callable tool.",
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

function buildFollowUpRuntimeBlocks(snapshot: WorkspaceSnapshot) {
  const runtimeBlocks: AgentTransparencyPayload["runtimeBlocks"] = [];
  const context = snapshot.unifiedContext;

  if (!context) {
    runtimeBlocks.push({
      id: "lead-selection-needed",
      title: "Lead-Specific Runtime Context",
      kind: "runtime_context",
      contrastTone: "slate",
      content:
        "Select a lead to inspect the full context block and conversation window the follow-up writer would receive.",
    });
    return runtimeBlocks;
  }

  runtimeBlocks.push({
    id: "unified-context",
    title: "Unified Context User Block",
    kind: "runtime_context",
    contrastTone: "cyan",
    content: formatContextForPrompt(context),
    note:
      "This becomes the user-side context block before the follow-up model writes the outbound message.",
  });

  runtimeBlocks.push({
    id: "conversation-window",
    title: "Conversation Window Logic",
    kind: "conversation_history",
    contrastTone: "amber",
    content: buildFollowUpConversationWindow(context),
    note:
      "If chatHistory exceeds 20 messages, summarizeConversation() runs first. Otherwise raw history is appended.",
  });

  runtimeBlocks.push({
    id: "sequence-context",
    title: "Sequence Step Context",
    kind: "runtime_context",
    contrastTone: "violet",
    content:
      "At runtime, the sequence engine may append: step number, total send steps, and days since last contact. Those values are only known during live sequence execution.",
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
      id: "qualification-kb-tool",
      name: "lookupKnowledgeBase",
      kind: "model_callable",
      availability: architecture.orchestration.useKnowledgeBase
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can fetch grounded business facts from the workspace knowledge base during the chat instead of relying on pre-attached KB text.",
      trigger: "Tool agent function call",
      endpoint: "Internal tool registry -> searchKnowledgeBaseDetailed",
      guardrail: "Only enabled when shared knowledge-base usage and the WhatsApp KB tool toggle are both on.",
    },
    {
      id: "qualification-asset-tool",
      name: "listBusinessAssets",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowAssetSelection
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can search the active workspace image catalog by title, description, usage guide, and tags before choosing a visual asset.",
      trigger: "Tool agent function call",
      endpoint: "Internal tool registry -> listWorkspaceAssetCatalog",
    },
    {
      id: "qualification-send-image-tool",
      name: "sendBusinessImage",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowAssetSelection
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can stage a selected image asset for WhatsApp delivery, then send a separate confirmation text through replyToLead.",
      trigger: "Tool agent function call after listBusinessAssets",
      endpoint: "Internal tool registry -> sendBusinessAssetMessage",
    },
    {
      id: "qualification-booking-tool",
      name: "bookCustomerAppointment",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowAutoBooking
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can create a real booking through the calendar executor instead of merely proposing a call.",
      trigger: "Tool agent function call",
      endpoint: "Internal tool registry -> bookLeadUsingCalendar",
    },
    {
      id: "qualification-sequence-tool",
      name: "enrollDefaultFollowUpSequence",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowSequenceEnrollment
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can explicitly enroll an interested lead into the default follow-up sequence when nurture is the right next step.",
      trigger: "Tool agent function call",
      endpoint: "Internal tool registry -> enrollInDefaultSequence",
    },
    {
      id: "qualification-handoff-tool",
      name: "requestHumanHandoff",
      kind: "model_callable",
      availability: architecture.whatsappQualification.allowHumanHandoff
        ? "enabled"
        : "disabled",
      modelCallable: true,
      description:
        "The WhatsApp agent can stop autonomous handling and hand the lead to a human when the conversation requires it.",
      trigger: "Tool agent function call",
      endpoint: "Internal tool registry -> requestHumanHandoff",
    },
    {
      id: "qualification-reply-tool",
      name: "replyToLead",
      kind: "model_callable",
      availability: "enabled",
      modelCallable: true,
      description:
        "The WhatsApp agent stages the exact outbound text reply. If sendBusinessImage was used, this text is sent as a separate confirmation after the image.",
      trigger: "Tool agent function call before finalization",
    },
    {
      id: "qualification-finalizer-tool",
      name: "finalizeConversationTurn",
      kind: "model_callable",
      availability: "enabled",
      modelCallable: true,
      description:
        "Required terminal tool that records the qualification result after replyToLead has already staged the outbound message.",
      trigger: "Tool agent terminal function call",
    },
    {
      id: "qualification-lead-persistence",
      name: "Lead State Persistence",
      kind: "server_action",
      availability: "enabled",
      modelCallable: false,
      description:
        "After finalization, server code persists score, extracted facts, CRM-eligible status changes, outbound records, and automation state updates.",
      trigger: "replyToLead + finalizeConversationTurn output -> lead update pipeline and WhatsApp send",
    },
    {
      id: "qualification-crm-sync",
      name: "CRM Sync On Qualified",
      kind: "server_action",
      availability: architecture.whatsappQualification.allowCrmSyncOnQualified
        ? "conditional"
        : "disabled",
      modelCallable: false,
      description:
        "Qualified outcomes can still trigger CRM sync after the tool agent finalizes, if CRM is configured and active for the workspace.",
      trigger: "finalized qualification.status === QUALIFIED",
    },
  ];
}

function buildFollowUpTools(
  architecture: WorkspaceAgentArchitecture
): AgentTransparencyPayload["tools"] {
  return [
    {
      id: "followup-unified-context",
      name: "Unified Context Injection",
      kind: "context_injection",
      availability: "enabled",
      modelCallable: false,
      description:
        "Lead memory, timing, call outcomes, business assets, and optionally RAG are assembled and attached before generation.",
      trigger: "buildUnifiedContext -> formatContextForPrompt",
      guardrail:
        "Hard-gated by shared orchestration flags, not by follow-up-specific prompt text alone.",
    },
    {
      id: "followup-conversation-summary",
      name: "Conversation Summarizer",
      kind: "server_action",
      availability: "conditional",
      modelCallable: false,
      description:
        "For long histories, the system first asks another LLM call to summarize the conversation before the final follow-up prompt is built.",
      trigger: "chatHistory.length > 20",
    },
    {
      id: "followup-ai-free-text",
      name: "AI Free-Text Generation",
      kind: "server_action",
      availability: architecture.whatsappFollowUp.allowAiGeneratedFreeText
        ? "enabled"
        : "disabled",
      modelCallable: false,
      description:
        "Controls whether the follow-up writer is allowed to generate a fresh WhatsApp message instead of falling back to static node text.",
      trigger: "sequence send-message execution",
    },
    {
      id: "followup-template-variables",
      name: "Approved Template Variable Generation",
      kind: "server_action",
      availability: architecture.whatsappFollowUp.allowTemplateVariableGeneration
        ? "enabled"
        : "disabled",
      modelCallable: false,
      description:
        "Lets server code fill approved WhatsApp template variables using lead context before sending.",
      trigger: "approved template path in sequence execution",
    },
    {
      id: "followup-asset-selection",
      name: "Business Asset Selection",
      kind: "server_action",
      availability: architecture.whatsappFollowUp.allowAssetSelection
        ? "enabled"
        : "disabled",
      modelCallable: false,
      description:
        "The model may return an assetId in JSON and the orchestrator decides whether to send one image with the follow-up.",
      trigger: "followUp.assetId -> sendBusinessAssetMessage",
    },
    {
      id: "followup-template-window-guard",
      name: "24-Hour Window Compliance",
      kind: "provider_executor",
      availability: architecture.orchestration.requireApprovedTemplateOutside24h
        ? "enabled"
        : "informational",
      modelCallable: false,
      description:
        "The orchestrator blocks unsupported free-text sends outside the WhatsApp 24-hour window and requires approved templates.",
      trigger: "pre-send compliance guard",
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
        "Persists durable lead state changes during the call and refreshes lead memory afterward.",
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

function buildFollowUpConversationWindow(context: UnifiedContext) {
  const previewMessages = context.chatHistory
    .slice(-12)
    .map(
      (message) => `${message.role.toUpperCase()}: ${truncate(message.content, 220)}`
    );

  return [
    `Current chatHistory count: ${context.chatHistory.length}`,
    context.chatHistory.length > 20
      ? "Mode right now: conversation summary path would run before the final follow-up prompt."
      : "Mode right now: raw conversation history would be appended directly.",
    "",
    previewMessages.length > 0
      ? previewMessages.join("\n")
      : "No conversation history is available for this lead.",
  ].join("\n");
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
