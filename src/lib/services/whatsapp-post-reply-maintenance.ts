import { Prisma, type AutomationJob } from "@prisma/client";

import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import type { LLMProvider } from "@/lib/ai/llm";
import type { QualificationResult } from "@/lib/ai/qualify";
import {
  recordAgentTurnTraceProgress,
  recordAgentTurnTraceSucceeded,
  type AgentTurnTraceProgressStatus,
} from "@/lib/ai/turn-trace";
import { enqueueAutomationJob } from "@/lib/automation/jobs";
import { refreshLeadMemory } from "@/lib/automation/memory";
import { kickAutomationQueueProcessing } from "@/lib/automation/queue-kick";
import { hasAutomationQueueDispatchSecret } from "@/lib/automation/whatsapp-queue-policy";
import { prisma } from "@/lib/db";
import {
  createLatencyTrace,
  type LatencyTraceSnapshot,
} from "@/lib/latency-trace";
import { createLogger } from "@/lib/logging";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

import {
  enqueueLeadRoutingEvaluationJob,
  evaluateAndApplyLeadRouting,
} from "./lead-routing";
import {
  applyWhatsAppPostReplyAutomationDecision,
  applyWhatsAppPostTurnLeadDecision,
  type WhatsAppPostTurnDecision,
} from "./whatsapp-post-turn-decision";

const logger = createLogger({ component: "whatsappPostReplyMaintenance" });
const POST_REPLY_ROUTING_TIMEOUT_MS = 12_000;
const TRACE_PROGRESS_BLOCKING_TIMEOUT_MS = 200;

export type WhatsAppPostReplyAgentRun = {
  provider: LLMProvider;
  model: string;
  finalText: string;
  executedTools: AgentToolExecutionRecord[];
};

export type WhatsAppPostReplyMaintenancePayload = {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  traceId?: string | null;
  inboundExternalMessageId?: string | null;
  outboundDedupeKey?: string | null;
  inboundMessageType?: string | null;
  aiProcessingMode?: string | null;
  agentRun: WhatsAppPostReplyAgentRun;
  qualification: QualificationResult;
  agentDecision: unknown;
  replyLatency: LatencyTraceSnapshot;
  knowledgeMatchCount: number;
  lastCallOutcome?: string | null;
  usedFastPathReply: boolean;
  usedDeterministicMemoryPath: boolean;
  usedDeterministicAssetPath: boolean;
};

export async function enqueueWhatsAppPostReplyMaintenanceJob(
  input: WhatsAppPostReplyMaintenancePayload
) {
  const dedupeKey = buildPostReplyMaintenanceDedupeKey(input);
  const job = await enqueueAutomationJob({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "PROCESS_WHATSAPP_POST_REPLY",
    payload: toPrismaJson({
      ...input,
      queuedAt: new Date().toISOString(),
    }),
    priority: 80,
    maxAttempts: 6,
    dedupeKey,
  });

  logger.info("enqueueWhatsAppPostReplyMaintenanceJob.queued", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    jobId: job?.id || null,
    dedupeKey,
    traceId: input.traceId || null,
  });

  await requestPostReplyMaintenanceWorker(job, input);

  return job;
}

async function requestPostReplyMaintenanceWorker(
  job: AutomationJob | null,
  input: Pick<
    WhatsAppPostReplyMaintenancePayload,
    "workspaceId" | "leadId" | "conversationId" | "traceId"
  >
) {
  if (!job) {
    return;
  }

  if (!hasAutomationQueueDispatchSecret()) {
    logger.warn("enqueueWhatsAppPostReplyMaintenanceJob.workerKickSkipped", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      jobId: job.id,
      reason: "missing_worker_secret",
    });
    return;
  }

  const kicked = await kickAutomationQueueProcessing({
    jobIds: [job.id],
    source: "whatsapp_post_reply_queued",
    timeoutMs: 2000,
    deferProcessing: true,
  });

  if (!kicked) {
    logger.warn("enqueueWhatsAppPostReplyMaintenanceJob.workerKickFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      traceId: input.traceId || null,
      jobId: job.id,
    });
  }
}

export async function processWhatsAppPostReplyMaintenanceJob(payload: unknown) {
  const input = readPostReplyMaintenancePayload(payload);
  const latencyTrace = createLatencyTrace();
  let traceStage = "post_reply_maintenance_started";
  let postTurnDecision: WhatsAppPostTurnDecision | null = null;
  let finalAutomationStatus = "POST_REPLY_PENDING";
  let deterministicRoutingResult: unknown = {
    action: "post_reply_maintenance_started",
  };

  await recordWhatsAppPostReplyProgress({
    traceId: input.traceId || undefined,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    stage: "post_reply_maintenance_started",
    status: "started",
    message:
      "The worker started durable post-reply lead maintenance after the WhatsApp reply was sent.",
    details: {
      inboundExternalMessageId: input.inboundExternalMessageId || null,
      outboundDedupeKey: input.outboundDedupeKey || null,
    },
  });

  await assertReplyWasPersisted(input);

  const workspace = await latencyTrace.measure("post_reply.load_workspace", () =>
    prisma.workspace.findUnique({
      where: { id: input.workspaceId },
      select: { metadata: true },
    })
  );
  if (!workspace) {
    throw new Error("Workspace not found for WhatsApp post-reply maintenance.");
  }

  const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
  const handoffResult = findToolResult(
    input.agentRun.executedTools,
    "requestHumanHandoff"
  );

  traceStage = "app_post_turn_decision";
  postTurnDecision = await applyWhatsAppPostTurnLeadDecision({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    messageContent: input.messageContent,
    qualification: input.qualification,
    handoffResult,
    architecture,
    lastCallOutcome: input.lastCallOutcome || null,
    executedTools: input.agentRun.executedTools,
    latencyTrace,
  });
  finalAutomationStatus = postTurnDecision.automation.status;

  await recordWhatsAppPostReplyProgress({
    traceId: input.traceId || undefined,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    stage: "app_post_turn_decision",
    status: "completed",
    message:
      "The app applied durable lead, score, handoff, booking-intent, CRM, and routing decisions.",
    details: {
      automationStatus: postTurnDecision.automation.status,
      routingTrigger: postTurnDecision.routing.trigger,
      shouldEvaluateRouting: postTurnDecision.routing.shouldEvaluate,
      routingReason: postTurnDecision.routing.reason,
    },
  });

  traceStage = "automation_state";
  finalAutomationStatus = await latencyTrace.measure(
    "post_reply.automation_state",
    () =>
      applyWhatsAppPostReplyAutomationDecision({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        decision: postTurnDecision,
        latencyTrace,
      })
  );

  traceStage = "deterministic_routing";
  const routingReferenceTime = new Date();
  deterministicRoutingResult = postTurnDecision.routing.shouldEvaluate
    ? await latencyTrace.measure("deterministic_routing", () =>
        runPostReplyTaskWithTimeout({
          label: "deterministic_routing",
          timeoutMs: POST_REPLY_ROUTING_TIMEOUT_MS,
          run: () =>
            evaluateAndApplyLeadRouting({
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              trigger: postTurnDecision.routing.trigger,
              referenceTime: routingReferenceTime,
              reason: postTurnDecision.routing.reason,
            }),
          onFailure: (error) => ({
            action: "routing_failed",
            error: error instanceof Error ? error.message : String(error),
          }),
          onTimeout: () => ({
            action: "routing_deferred",
            reason: "post_reply_maintenance_budget_exhausted",
            timeoutMs: POST_REPLY_ROUTING_TIMEOUT_MS,
          }),
          logContext: {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
          },
        })
      )
    : {
        action: "routing_skipped",
        reason: postTurnDecision.routing.reason,
      };

  deterministicRoutingResult = await enqueueRoutingRecoveryIfDeferred({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    referenceTime: routingReferenceTime,
    routingResult: deterministicRoutingResult,
  });

  await recordWhatsAppPostReplyProgress({
    traceId: input.traceId || undefined,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    stage: "post_reply_automation",
    status: "completed",
    message: "Post-reply automation state and routing decision finished.",
    details: {
      finalAutomationStatus,
      deterministicRoutingResult,
    },
  });

  traceStage = "post_reply_memory_refresh";
  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  }).catch((error) => {
    logger.warn("processWhatsAppPostReplyMaintenanceJob.memoryRefreshFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      error,
    });
  });

  await recordSuccessfulWhatsAppTurnTrace({
    ...input,
    finalAutomationStatus,
    deterministicRoutingResult,
    latency: combineLatencySnapshots(input.replyLatency, latencyTrace.snapshot()),
    postTurnDecision,
  });

  await recordWhatsAppPostReplyProgress({
    traceId: input.traceId || undefined,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    stage: "post_reply_maintenance_completed",
    status: "completed",
    message:
      "The durable post-reply maintenance job completed without re-sending WhatsApp.",
    details: {
      finalAutomationStatus,
      deterministicRoutingResult,
    },
  });

  logger.info("processWhatsAppPostReplyMaintenanceJob.completed", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    traceStage,
    finalAutomationStatus,
  });

  return {
    finalAutomationStatus,
    deterministicRoutingResult,
  };
}

async function assertReplyWasPersisted(input: WhatsAppPostReplyMaintenancePayload) {
  if (!input.outboundDedupeKey) {
    return;
  }

  const outboundReply = await prisma.outboundMessage.findUnique({
    where: { dedupeKey: input.outboundDedupeKey },
    select: {
      id: true,
      status: true,
      externalMessageId: true,
    },
  });

  if (!outboundReply) {
    throw new Error("Post-reply maintenance could not find the outbound reply.");
  }

  if (outboundReply.status === "FAILED") {
    throw new Error(
      `Post-reply maintenance requires a sent outbound reply; current status is ${outboundReply.status}.`
    );
  }
}

async function runPostReplyTaskWithTimeout<T>(input: {
  label: string;
  timeoutMs: number;
  run: () => Promise<T>;
  onFailure: (error: unknown) => T;
  onTimeout: () => T;
  logContext: Record<string, unknown>;
}): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  const work = input.run();
  const timeoutPromise = new Promise<T>((resolve) => {
    timeout = setTimeout(() => {
      logger.warn("processWhatsAppPostReplyMaintenanceJob.taskTimedOut", {
        task: input.label,
        timeoutMs: input.timeoutMs,
        ...input.logContext,
      });
      resolve(input.onTimeout());
    }, input.timeoutMs);
  });

  try {
    return await Promise.race([work, timeoutPromise]);
  } catch (error) {
    logger.error("processWhatsAppPostReplyMaintenanceJob.taskFailed", error, {
      task: input.label,
      ...input.logContext,
    });
    return input.onFailure(error);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

async function enqueueRoutingRecoveryIfDeferred(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  referenceTime: Date;
  routingResult: unknown;
}) {
  if (!isPostReplyRoutingDeferred(input.routingResult)) {
    return input.routingResult;
  }

  let job: AutomationJob | null = null;
  try {
    job = await enqueueLeadRoutingEvaluationJob({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "WHATSAPP_INBOUND",
      referenceTime: input.referenceTime,
      reason: "post_reply_routing_timeout_recovery",
    });
  } catch (error) {
    logger.error("processWhatsAppPostReplyMaintenanceJob.routingRecoveryFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      referenceTime: input.referenceTime.toISOString(),
    });

    return {
      ...input.routingResult,
      recoveryQueued: false,
      recoveryQueueError: error instanceof Error ? error.message : String(error),
    };
  }

  logger.warn("processWhatsAppPostReplyMaintenanceJob.routingRecoveryQueued", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    jobId: job?.id || null,
    referenceTime: input.referenceTime.toISOString(),
  });

  return {
    ...input.routingResult,
    recoveryQueued: true,
    recoveryJobId: job?.id || null,
  };
}

function isPostReplyRoutingDeferred(value: unknown): value is Record<string, unknown> {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value as Record<string, unknown>).action === "routing_deferred"
  );
}

async function recordSuccessfulWhatsAppTurnTrace(input: {
  traceId?: string | null;
  workspaceId: string;
  leadId: string;
  conversationId: string;
  inboundMessageType?: string | null;
  aiProcessingMode?: string | null;
  agentRun: WhatsAppPostReplyAgentRun;
  qualification: QualificationResult;
  usedFastPathReply: boolean;
  usedDeterministicMemoryPath: boolean;
  usedDeterministicAssetPath: boolean;
  finalAutomationStatus: string;
  deterministicRoutingResult: unknown;
  latency: LatencyTraceSnapshot;
  knowledgeMatchCount: number;
  agentDecision: unknown;
  postTurnDecision: WhatsAppPostTurnDecision | null;
}) {
  if (!input.traceId) {
    return;
  }

  await recordAgentTurnTraceSucceeded({
    traceId: input.traceId,
    executedTools: input.agentRun.executedTools,
    finalPayload: input.qualification as unknown as Record<string, unknown>,
    finalReplyText: input.qualification.suggestedResponse,
    usedDirectAiFallback: false,
    usedTechnicalFallback: false,
    diagnostics: {
      inboundMessageType: input.inboundMessageType || null,
      aiProcessingMode: input.aiProcessingMode || null,
      usedFastPathReply: input.usedFastPathReply,
      usedDeterministicMemoryPath: input.usedDeterministicMemoryPath,
      usedDeterministicAssetPath: input.usedDeterministicAssetPath,
      finalAutomationStatus: input.finalAutomationStatus,
      deterministicRoutingResult: input.deterministicRoutingResult,
      latency: input.latency,
      executedToolNames: input.agentRun.executedTools.map((tool) => tool.name),
      knowledgeMatchCount: input.knowledgeMatchCount,
      decision: input.agentDecision,
      appPostTurnDecision: input.postTurnDecision,
    },
  }).catch((error) => {
    logger.warn("processWhatsAppPostReplyMaintenanceJob.traceSucceededFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      traceId: input.traceId,
      error,
    });
  });
}

async function recordWhatsAppPostReplyProgress(input: {
  traceId?: string;
  workspaceId: string;
  leadId: string;
  conversationId: string;
  stage: string;
  status: AgentTurnTraceProgressStatus;
  message: string;
  details?: Record<string, unknown> | null;
}) {
  if (!input.traceId) {
    return;
  }

  await Promise.race([
    recordAgentTurnTraceProgress({
      traceId: input.traceId,
      stage: input.stage,
      status: input.status,
      message: input.message,
      details: input.details || null,
    }).catch((error) => {
      logger.warn("processWhatsAppPostReplyMaintenanceJob.traceProgressFailed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        traceId: input.traceId,
        stage: input.stage,
        error,
      });
    }),
    new Promise<void>((resolve) =>
      setTimeout(resolve, TRACE_PROGRESS_BLOCKING_TIMEOUT_MS)
    ),
  ]);
}

function readPostReplyMaintenancePayload(
  value: unknown
): WhatsAppPostReplyMaintenancePayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid WhatsApp post-reply maintenance payload.");
  }
  const payload = value as Record<string, unknown>;

  return {
    workspaceId: readRequiredString(payload.workspaceId, "workspaceId"),
    leadId: readRequiredString(payload.leadId, "leadId"),
    conversationId: readRequiredString(payload.conversationId, "conversationId"),
    messageContent: readRequiredString(payload.messageContent, "messageContent"),
    traceId: readOptionalString(payload.traceId),
    inboundExternalMessageId: readOptionalString(payload.inboundExternalMessageId),
    outboundDedupeKey: readOptionalString(payload.outboundDedupeKey),
    inboundMessageType: readOptionalString(payload.inboundMessageType),
    aiProcessingMode: readOptionalString(payload.aiProcessingMode),
    agentRun: readAgentRun(payload.agentRun),
    qualification: readQualification(payload.qualification),
    agentDecision: payload.agentDecision ?? null,
    replyLatency: readLatencySnapshot(payload.replyLatency),
    knowledgeMatchCount: readNumber(payload.knowledgeMatchCount),
    lastCallOutcome: readOptionalString(payload.lastCallOutcome),
    usedFastPathReply: readBoolean(payload.usedFastPathReply),
    usedDeterministicMemoryPath: readBoolean(payload.usedDeterministicMemoryPath),
    usedDeterministicAssetPath: readBoolean(payload.usedDeterministicAssetPath),
  };
}

function readAgentRun(value: unknown): WhatsAppPostReplyAgentRun {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid WhatsApp post-reply agent run.");
  }
  const agentRun = value as Record<string, unknown>;
  const executedTools = Array.isArray(agentRun.executedTools)
    ? (agentRun.executedTools as AgentToolExecutionRecord[])
    : [];

  return {
    provider: readRequiredString(agentRun.provider, "agentRun.provider") as LLMProvider,
    model: readRequiredString(agentRun.model, "agentRun.model"),
    finalText: readRequiredString(agentRun.finalText, "agentRun.finalText"),
    executedTools,
  };
}

function readQualification(value: unknown): QualificationResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid WhatsApp post-reply qualification.");
  }
  return value as QualificationResult;
}

function readLatencySnapshot(value: unknown): LatencyTraceSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { totalMs: 0, stages: {}, counts: {} };
  }
  const snapshot = value as Record<string, unknown>;
  return {
    totalMs: readNumber(snapshot.totalMs),
    stages: readNumberRecord(snapshot.stages),
    counts: readNumberRecord(snapshot.counts),
  };
}

function combineLatencySnapshots(
  replyLatency: LatencyTraceSnapshot,
  postReplyLatency: LatencyTraceSnapshot
): LatencyTraceSnapshot {
  return {
    totalMs: replyLatency.totalMs + postReplyLatency.totalMs,
    stages: {
      ...replyLatency.stages,
      ...prefixNumberRecord("post_reply", postReplyLatency.stages),
    },
    counts: {
      ...replyLatency.counts,
      ...prefixNumberRecord("post_reply", postReplyLatency.counts),
    },
  };
}

function prefixNumberRecord(prefix: string, value: Record<string, number>) {
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [`${prefix}.${key}`, entry])
  );
}

function findToolResult(
  executedTools: Array<{ name: string; result: unknown }>,
  toolName: string
) {
  const match = [...executedTools]
    .reverse()
    .find((tool) => tool.name === toolName);

  if (!match || !match.result || typeof match.result !== "object") {
    return null;
  }

  return match.result as Record<string, any>;
}

function buildPostReplyMaintenanceDedupeKey(
  input: Pick<
    WhatsAppPostReplyMaintenancePayload,
    "workspaceId" | "inboundExternalMessageId" | "outboundDedupeKey"
  >
) {
  const source = input.inboundExternalMessageId || input.outboundDedupeKey;
  return source
    ? ["whatsapp-post-reply", input.workspaceId, source].join(":")
    : null;
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function readRequiredString(value: unknown, fieldName: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing required WhatsApp post-reply field: ${fieldName}`);
  }
  return value.trim();
}

function readOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readBoolean(value: unknown) {
  return value === true;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function readNumberRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
      key,
      readNumber(entry),
    ])
  );
}
