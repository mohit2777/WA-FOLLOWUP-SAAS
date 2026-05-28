import { Prisma } from "@prisma/client";

import type { UnifiedContext } from "@/lib/ai/context";
import type {
  AgentConversationMessage,
  AgentToolDefinition,
  AgentToolExecutionRecord,
} from "@/lib/ai/chat-agent-types";
import type { SystemPromptLayer } from "@/lib/ai/prompting";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { redactSensitiveText } from "@/lib/redaction";

const logger = createLogger({ component: "agentTurnTrace" });

export const AGENT_TRACE_IDS = {
  WHATSAPP_QUALIFICATION: "whatsapp-qualification",
} as const;

export type TracePromptLayer = {
  id: string;
  title: string;
  kind: string;
  content: string;
  source: string;
  contrastTone: "slate" | "cyan" | "amber" | "violet" | "emerald" | "rose";
};

export type TraceRuntimeContext = {
  leadProfile: UnifiedContext["leadProfile"];
  chatHistory: AgentConversationMessage[];
  callContext: string | null;
  leadMemory: UnifiedContext["leadMemory"];
  interactionMemoryContext: string | null;
  temporalContext: UnifiedContext["temporalContext"];
  businessAssets: UnifiedContext["businessAssets"];
  knowledgeContext: string;
  knowledgeMatchCount: number;
  knowledgeMatchTitles: string[];
};

export type TraceToolCatalogEntry = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  modelCallable: true;
};

export type AgentTurnTraceListItem = {
  id: string;
  agentId: string;
  channel: string;
  triggerSource: string;
  status: string;
  provider: string | null;
  model: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  usedDirectAiFallback: boolean;
  usedTechnicalFallback: boolean;
  errorStage: string | null;
  errorMessage: string | null;
  finalReplyPreview: string | null;
  lead: {
    id: string | null;
    name: string | null;
    whatsappName: string | null;
    whatsappPhone: string | null;
    status: string | null;
  };
};

export type AgentTurnTraceDetail = {
  id: string;
  workspace: {
    id: string;
    name: string;
  };
  lead: {
    id: string | null;
    name: string | null;
    whatsappName: string | null;
    whatsappPhone: string | null;
    status: string | null;
    score: number | null;
  };
  conversationId: string | null;
  agentId: string;
  channel: string;
  triggerSource: string;
  status: string;
  provider: string | null;
  model: string | null;
  inboundExternalMessageId: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  usedDirectAiFallback: boolean;
  usedTechnicalFallback: boolean;
  messageContent: string | null;
  systemPrompt: string | null;
  promptLayers: TracePromptLayer[];
  runtimeContext: TraceRuntimeContext | null;
  knowledgeMatches: Array<Record<string, unknown>>;
  availableTools: TraceToolCatalogEntry[];
  executedTools: AgentToolExecutionRecord[];
  finalPayload: Record<string, unknown> | null;
  finalReplyText: string | null;
  diagnostics: Record<string, unknown> | null;
  errorStage: string | null;
  errorMessage: string | null;
};

export type AgentTurnTraceProgressStatus =
  | "started"
  | "completed"
  | "skipped"
  | "failed"
  | "deferred";

export type AgentTurnTraceProgressEntry = {
  at: string;
  stage: string;
  status: AgentTurnTraceProgressStatus;
  message: string | null;
  details: Record<string, unknown> | null;
};

const TRACE_PROGRESS_LIMIT = 80;

function mapPromptLayerSource(kind: string) {
  switch (kind) {
    case "base_prompt":
      return { source: "workspace_prompt", contrastTone: "slate" as const };
    case "business_profile":
      return { source: "workspace_profile", contrastTone: "cyan" as const };
    case "channel_rules":
      return { source: "channel_overlay", contrastTone: "amber" as const };
    case "capability_policy":
      return { source: "capability_policy", contrastTone: "violet" as const };
    case "strict_rules":
      return { source: "server_guardrail", contrastTone: "rose" as const };
    default:
      return { source: "runtime", contrastTone: "emerald" as const };
  }
}

function sanitizeJsonValue(value: unknown): unknown {
  if (value === undefined || value === null) {
    return Prisma.JsonNull;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry));
  }

  if (typeof value === "object") {
    const output: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry === undefined) {
        continue;
      }
      output[key] = sanitizeJsonValue(entry) as Prisma.InputJsonValue;
    }
    return output;
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    if (typeof value === "string") {
      return redactSensitiveText(value);
    }

    return value;
  }

  return String(value);
}

function jsonObject(value: unknown) {
  return sanitizeJsonValue(value) as Prisma.InputJsonValue;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray<T = Record<string, unknown>>(value: unknown) {
  return Array.isArray(value) ? (value as T[]) : [];
}

function isTraceProgressEntry(
  value: Record<string, unknown>
): value is AgentTurnTraceProgressEntry {
  return (
    typeof value.at === "string" &&
    typeof value.stage === "string" &&
    typeof value.status === "string"
  );
}

async function mergeTraceDiagnostics(
  traceId: string,
  diagnostics?: Record<string, unknown> | null
) {
  if (!diagnostics) {
    return undefined;
  }

  const existing = await prisma.agentTurnTrace.findUnique({
    where: { id: traceId },
    select: { diagnostics: true },
  });

  return jsonObject({
    ...(asRecord(existing?.diagnostics) || {}),
    ...diagnostics,
  });
}

export function decoratePromptLayers(layers: SystemPromptLayer[]): TracePromptLayer[] {
  return layers.map((layer) => ({
    ...layer,
    ...mapPromptLayerSource(layer.kind),
  }));
}

export function buildTraceRuntimeContextSnapshot(input: {
  unifiedCtx: UnifiedContext;
  conversationHistory: AgentConversationMessage[];
}): TraceRuntimeContext {
  const { unifiedCtx, conversationHistory } = input;
  return {
    leadProfile: unifiedCtx.leadProfile,
    chatHistory: conversationHistory.map((message) => ({
      ...message,
      content: truncateTraceText(message.content, 900),
    })),
    callContext: truncateTraceText(unifiedCtx.callContext, 2000) || null,
    leadMemory: unifiedCtx.leadMemory,
    interactionMemoryContext:
      truncateTraceText(unifiedCtx.interactionMemoryContext, 2400) || null,
    temporalContext: unifiedCtx.temporalContext,
    businessAssets: unifiedCtx.businessAssets,
    knowledgeContext: truncateTraceText(unifiedCtx.knowledgeContext, 3000),
    knowledgeMatchCount: unifiedCtx.knowledgeMatches.length,
    knowledgeMatchTitles: unifiedCtx.knowledgeMatches.map((match) => match.title),
  };
}

function truncateTraceText(value: string | null | undefined, maxLength: number) {
  const text = String(value || "").trim();
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength).trim()}...`;
}

export function buildTraceToolCatalog(
  tools: Array<Pick<AgentToolDefinition<unknown>, "name" | "description" | "parameters">>
): TraceToolCatalogEntry[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters as Record<string, unknown>,
    modelCallable: true,
  }));
}

export async function upsertQueuedAgentTurnTrace(input: {
  workspaceId: string;
  leadId?: string | null;
  conversationId?: string | null;
  agentId: string;
  channel: string;
  triggerSource: string;
  dedupeKey: string;
  providerEventId?: string | null;
  inboundExternalMessageId?: string | null;
  messageContent?: string | null;
  diagnostics?: Record<string, unknown> | null;
}) {
  const messageContent =
    typeof input.messageContent === "string"
      ? redactSensitiveText(input.messageContent)
      : input.messageContent;
  const timer = logger.startTimer("upsertQueuedAgentTurnTrace", {
    workspaceId: input.workspaceId,
    leadId: input.leadId || null,
    conversationId: input.conversationId || null,
    agentId: input.agentId,
    dedupeKey: input.dedupeKey,
  });

  try {
    const existing = await prisma.agentTurnTrace.findUnique({
      where: { dedupeKey: input.dedupeKey },
    });

    const trace = existing
      ? await prisma.agentTurnTrace.update({
          where: { id: existing.id },
          data: {
            workspaceId: input.workspaceId,
            leadId: input.leadId || null,
            conversationId: input.conversationId || null,
            agentId: input.agentId,
            channel: input.channel,
            triggerSource: input.triggerSource,
            providerEventId: input.providerEventId || existing.providerEventId,
            inboundExternalMessageId:
              input.inboundExternalMessageId || existing.inboundExternalMessageId,
            messageContent: messageContent || existing.messageContent,
            diagnostics: input.diagnostics
              ? jsonObject({
                  ...(asRecord(existing.diagnostics) || {}),
                  ...input.diagnostics,
                })
              : undefined,
          },
        })
      : await prisma.agentTurnTrace.create({
          data: {
            workspaceId: input.workspaceId,
            leadId: input.leadId || null,
            conversationId: input.conversationId || null,
            agentId: input.agentId,
            channel: input.channel,
            triggerSource: input.triggerSource,
            status: "QUEUED",
            dedupeKey: input.dedupeKey,
            providerEventId: input.providerEventId || null,
            inboundExternalMessageId: input.inboundExternalMessageId || null,
            messageContent: messageContent || null,
            diagnostics: input.diagnostics ? jsonObject(input.diagnostics) : undefined,
          },
        });

    timer.success({ traceId: trace.id });
    return trace;
  } catch (error) {
    timer.fail(error);
    throw error;
  }
}

export async function attachAutomationJobToTrace(traceId: string, automationJobId: string | null) {
  await prisma.agentTurnTrace.update({
    where: { id: traceId },
    data: {
      automationJobId,
    },
  });
}

export async function recordAgentTurnTraceDiagnostics(input: {
  traceId: string;
  diagnostics: Record<string, unknown>;
}) {
  const existing = await prisma.agentTurnTrace.findUnique({
    where: { id: input.traceId },
    select: { diagnostics: true },
  });

  if (!existing) {
    return false;
  }

  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      diagnostics: jsonObject({
        ...(asRecord(existing.diagnostics) || {}),
        ...input.diagnostics,
      }),
    },
  });

  return true;
}

export async function recordAgentTurnTraceProgress(input: {
  traceId: string;
  stage: string;
  status: AgentTurnTraceProgressStatus;
  message?: string | null;
  details?: Record<string, unknown> | null;
}) {
  const existing = await prisma.agentTurnTrace.findUnique({
    where: { id: input.traceId },
    select: { diagnostics: true },
  });

  if (!existing) {
    return false;
  }

  const diagnostics = asRecord(existing.diagnostics) || {};
  const previousProgress = asArray<Record<string, unknown>>(
    diagnostics.progress
  ).filter(isTraceProgressEntry);
  const entry: AgentTurnTraceProgressEntry = {
    at: new Date().toISOString(),
    stage: input.stage,
    status: input.status,
    message: input.message || null,
    details: input.details || null,
  };
  const progress = [...previousProgress, entry].slice(-TRACE_PROGRESS_LIMIT);

  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      diagnostics: jsonObject({
        ...diagnostics,
        progress,
        lastProgress: entry,
      }),
    },
  });

  return true;
}

export async function markAgentTurnTraceRunning(input: {
  traceId: string;
  automationJobId?: string | null;
}) {
  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      completedAt: null,
      automationJobId: input.automationJobId || undefined,
      errorStage: null,
      errorMessage: null,
    },
  });
}

export async function recordAgentTurnTracePrepared(input: {
  traceId: string;
  provider: string;
  model: string;
  systemPrompt: string;
  promptLayers: TracePromptLayer[];
  conversationHistory: AgentConversationMessage[];
  runtimeContext: TraceRuntimeContext;
  knowledgeMatches: Array<Record<string, unknown>>;
  availableTools: TraceToolCatalogEntry[];
  diagnostics?: Record<string, unknown> | null;
}) {
  const diagnostics = await mergeTraceDiagnostics(
    input.traceId,
    input.diagnostics
  );

  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      provider: input.provider,
      model: input.model,
      systemPrompt: input.systemPrompt,
      promptLayers: jsonObject(input.promptLayers),
      conversationHistory: jsonObject(input.conversationHistory),
      runtimeContext: jsonObject(input.runtimeContext),
      knowledgeMatches: jsonObject(input.knowledgeMatches),
      availableTools: jsonObject(input.availableTools),
      diagnostics,
    },
  });
}

export async function recordAgentTurnTraceToolProgress(input: {
  traceId: string;
  executedTools: AgentToolExecutionRecord[];
}) {
  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      status: "RUNNING",
      executedTools: jsonObject(input.executedTools),
    },
  });
}

export async function recordAgentTurnTraceSucceeded(input: {
  traceId: string;
  executedTools: AgentToolExecutionRecord[];
  finalPayload: Record<string, unknown>;
  finalReplyText: string | null;
  usedDirectAiFallback: boolean;
  usedTechnicalFallback: boolean;
  diagnostics?: Record<string, unknown> | null;
}) {
  const diagnostics = await mergeTraceDiagnostics(
    input.traceId,
    input.diagnostics
  );

  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      status: "SUCCEEDED",
      executedTools: jsonObject(input.executedTools),
      finalPayload: jsonObject(input.finalPayload),
      finalReplyText:
        typeof input.finalReplyText === "string"
          ? redactSensitiveText(input.finalReplyText)
          : input.finalReplyText,
      usedDirectAiFallback: input.usedDirectAiFallback,
      usedTechnicalFallback: input.usedTechnicalFallback,
      diagnostics,
      completedAt: new Date(),
      errorStage: null,
      errorMessage: null,
    },
  });
}

export async function recordAgentTurnTraceFailed(input: {
  traceId: string;
  errorStage: string;
  error: unknown;
  diagnostics?: Record<string, unknown> | null;
}) {
  const message =
    input.error instanceof Error ? input.error.message : String(input.error);
  const redactedMessage = redactSensitiveText(message);
  const diagnostics = await mergeTraceDiagnostics(
    input.traceId,
    input.diagnostics
  );

  await prisma.agentTurnTrace.update({
    where: { id: input.traceId },
    data: {
      status: "FAILED",
      errorStage: input.errorStage,
      errorMessage: redactedMessage,
      diagnostics,
      completedAt: new Date(),
    },
  });
}

export async function listAgentTurnTraces(workspaceId: string, limit = 40) {
  const traces = await prisma.agentTurnTrace.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(limit, 100)),
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
          status: true,
        },
      },
    },
  });

  return traces.map<AgentTurnTraceListItem>((trace) => ({
    id: trace.id,
    agentId: trace.agentId,
    channel: trace.channel,
    triggerSource: trace.triggerSource,
    status: trace.status,
    provider: trace.provider,
    model: trace.model,
    createdAt: trace.createdAt.toISOString(),
    startedAt: trace.startedAt?.toISOString() || null,
    completedAt: trace.completedAt?.toISOString() || null,
    usedDirectAiFallback: trace.usedDirectAiFallback,
    usedTechnicalFallback: trace.usedTechnicalFallback,
    errorStage: trace.errorStage,
    errorMessage: trace.errorMessage ? redactSensitiveText(trace.errorMessage) : null,
    finalReplyPreview: trace.finalReplyText
      ? redactSensitiveText(trace.finalReplyText).slice(0, 220)
      : null,
    lead: {
      id: trace.lead?.id || null,
      name: trace.lead?.name || null,
      whatsappName: trace.lead?.whatsappName || null,
      whatsappPhone: trace.lead?.whatsappPhone || null,
      status: trace.lead?.status || null,
    },
  }));
}

export async function getAgentTurnTraceDetail(workspaceId: string, traceId: string) {
  const trace = await prisma.agentTurnTrace.findFirst({
    where: {
      id: traceId,
      workspaceId,
    },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
        },
      },
      lead: {
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
          status: true,
          score: true,
        },
      },
    },
  });

  if (!trace) {
    return null;
  }

  return {
    id: trace.id,
    workspace: {
      id: trace.workspace.id,
      name: trace.workspace.name,
    },
    lead: {
      id: trace.lead?.id || null,
      name: trace.lead?.name || null,
      whatsappName: trace.lead?.whatsappName || null,
      whatsappPhone: trace.lead?.whatsappPhone || null,
      status: trace.lead?.status || null,
      score: trace.lead?.score ?? null,
    },
    conversationId: trace.conversationId,
    agentId: trace.agentId,
    channel: trace.channel,
    triggerSource: trace.triggerSource,
    status: trace.status,
    provider: trace.provider,
    model: trace.model,
    inboundExternalMessageId: trace.inboundExternalMessageId,
    createdAt: trace.createdAt.toISOString(),
    startedAt: trace.startedAt?.toISOString() || null,
    completedAt: trace.completedAt?.toISOString() || null,
    usedDirectAiFallback: trace.usedDirectAiFallback,
    usedTechnicalFallback: trace.usedTechnicalFallback,
    messageContent: trace.messageContent
      ? redactSensitiveText(trace.messageContent)
      : trace.messageContent,
    systemPrompt: trace.systemPrompt,
    promptLayers: asArray<TracePromptLayer>(trace.promptLayers),
    runtimeContext: (asRecord(trace.runtimeContext) as TraceRuntimeContext | null) || null,
    knowledgeMatches: asArray<Record<string, unknown>>(trace.knowledgeMatches),
    availableTools: asArray<TraceToolCatalogEntry>(trace.availableTools),
    executedTools: asArray<AgentToolExecutionRecord>(trace.executedTools),
    finalPayload: asRecord(trace.finalPayload),
    finalReplyText: trace.finalReplyText
      ? redactSensitiveText(trace.finalReplyText)
      : trace.finalReplyText,
    diagnostics: asRecord(trace.diagnostics),
    errorStage: trace.errorStage,
    errorMessage: trace.errorMessage ? redactSensitiveText(trace.errorMessage) : null,
  } satisfies AgentTurnTraceDetail;
}
