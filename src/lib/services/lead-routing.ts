import type { AutomationJobType, Prisma } from "@prisma/client";

import {
  enqueueAutomationJob,
  touchLeadAutomationState,
} from "@/lib/automation/jobs";
import {
  dispatchAutomationJobImmediately,
  shouldDispatchAutomationJobNow,
} from "@/lib/automation/dispatch";
import {
  recordLeadTimelineEvent,
  refreshLeadMemory,
} from "@/lib/automation/memory";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { getOrCreateActiveConversation } from "@/lib/conversations";
import { assignConsultantToLead } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import {
  REAL_ESTATE_DATA_POINT_KEYS,
  REAL_ESTATE_QUALIFICATION_METADATA_KEY,
  type RealEstateDataPointKey,
} from "@/lib/real-estate/qualification-contract";
import { createWhatsAppClientFromConfig } from "@/lib/whatsapp";

const logger = createLogger({ component: "leadRouting" });

const ROUTING_SOURCE = "deterministic-lead-routing";
const WHATSAPP_FOLLOW_UP_DELAY_MINUTES = 30;
const AI_CALL_DELAY_MINUTES = 120;
const HOT_LEAD_AI_CALL_DELAY_MINUTES = 15;
const AI_NO_ANSWER_RETRY_DELAY_MINUTES = 240;
const MAX_AI_CALL_ATTEMPTS = 3;
const HOT_LEAD_SCORE_THRESHOLD = 80;
const WHATSAPP_FREE_TEXT_WINDOW_MS = 24 * 60 * 60 * 1000;
const REAL_ESTATE_DATA_POINT_SET = new Set<string>(REAL_ESTATE_DATA_POINT_KEYS);

const TERMINAL_LEAD_STATUSES = new Set([
  "BOOKED",
  "CONVERTED",
  "NOT_INTERESTED",
  "LOST",
]);

const QUALIFIED_LEAD_STATUSES = new Set(["QUALIFIED", "BOOKED", "CONVERTED"]);

type RoutingQualificationState = {
  shouldTriggerCall?: boolean;
  missingDataPoints: RealEstateDataPointKey[];
  askedFor: RealEstateDataPointKey[];
  summary: string | null;
  consultantNextBestAction: string | null;
};

export type LeadRoutingTrigger =
  | "WHATSAPP_INBOUND"
  | "FORM_SUBMISSION"
  | "AI_CALL_COMPLETED"
  | "AI_CALL_FINALIZED"
  | "CONSULTANT_MARKED_QUALIFIED"
  | "MANUAL_STATUS_CHANGE"
  | "HUMAN_HANDOFF";

const LEAD_ROUTING_TRIGGERS = new Set<LeadRoutingTrigger>([
  "WHATSAPP_INBOUND",
  "FORM_SUBMISSION",
  "AI_CALL_COMPLETED",
  "AI_CALL_FINALIZED",
  "CONSULTANT_MARKED_QUALIFIED",
  "MANUAL_STATUS_CHANGE",
  "HUMAN_HANDOFF",
]);

export async function enqueueLeadRoutingEvaluationJob(input: {
  workspaceId: string;
  leadId: string;
  trigger: LeadRoutingTrigger;
  referenceTime: Date;
  reason: string;
  runAt?: Date;
  priority?: number;
}) {
  const dedupeKey = [
    ROUTING_SOURCE,
    "routing-evaluation",
    input.trigger.toLowerCase(),
    input.leadId,
    input.referenceTime.getTime(),
  ].join(":");

  return enqueueDeterministicRoutingJob({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "APPLY_LEAD_ROUTING",
    priority: input.priority ?? 95,
    runAt: input.runAt || new Date(),
    maxAttempts: 4,
    dedupeKey,
    payload: {
      source: ROUTING_SOURCE,
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: input.trigger,
      reason: input.reason,
      referenceTime: input.referenceTime.toISOString(),
    },
  });
}

export async function processLeadRoutingEvaluationJob(payload: unknown) {
  const body = asRecord(payload);
  const workspaceId = readString(body.workspaceId);
  const leadId = readString(body.leadId);
  const trigger = readLeadRoutingTrigger(body.trigger);

  if (!workspaceId || !leadId || !trigger) {
    throw new Error("Lead routing job requires workspaceId, leadId, and trigger.");
  }

  return evaluateAndApplyLeadRouting({
    workspaceId,
    leadId,
    trigger,
    referenceTime: readDate(body.referenceTime) || undefined,
    reason: readString(body.reason) || "queued_routing_evaluation",
  });
}

export async function evaluateAndApplyLeadRouting(input: {
  workspaceId: string;
  leadId: string;
  trigger: LeadRoutingTrigger;
  referenceTime?: Date;
  reason?: string;
  assignedByUserId?: string | null;
  whatsAppFollowUp?: {
    templateName?: string | null;
    templateLanguage?: string | null;
    templateComponents?: Prisma.InputJsonValue | null;
    content?: string | null;
  };
}) {
  const now = input.referenceTime || new Date();
  const snapshot = await loadRoutingSnapshot(input.workspaceId, input.leadId);

  if (!snapshot) {
    throw new Error("Lead not found in workspace.");
  }

  const qualification = readRoutingQualification(snapshot.metadata);

  if (
    input.trigger === "WHATSAPP_INBOUND" ||
    input.trigger === "CONSULTANT_MARKED_QUALIFIED" ||
    input.trigger === "MANUAL_STATUS_CHANGE" ||
    input.trigger === "HUMAN_HANDOFF"
  ) {
    await cancelPendingRoutingJobs({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      reason: `${input.trigger.toLowerCase()}_${input.reason || "state_changed"}`,
    });
  }

  if (TERMINAL_LEAD_STATUSES.has(snapshot.status)) {
    if (QUALIFIED_LEAD_STATUSES.has(snapshot.status)) {
      await ensureConsultantAssigned(input);
    }

    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status:
        snapshot.status === "NOT_INTERESTED" || snapshot.status === "LOST"
          ? "STOPPED"
          : "COMPLETED",
      patch: {
        replyRequired: false,
        nextActionAt: null,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: "terminal_state",
          status: snapshot.status,
        },
      },
    });

    return { action: "terminal_state", status: snapshot.status };
  }

  if (input.trigger === "AI_CALL_COMPLETED" || input.trigger === "AI_CALL_FINALIZED") {
    const lastCall = snapshot.callLogs[0] || null;

    if (hasActiveBooking(snapshot)) {
      await touchLeadAutomationState({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "COMPLETED",
        patch: {
          replyRequired: false,
          nextActionAt: null,
          lastAiDecision: {
            source: ROUTING_SOURCE,
            trigger: input.trigger,
            action: "active_booking_after_call",
          },
        },
      });

      return { action: "active_booking_after_call" };
    }

    if (isHumanHandoffActive(snapshot)) {
      await touchLeadAutomationState({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          nextActionAt: null,
          lastAiDecision: {
            source: ROUTING_SOURCE,
            trigger: input.trigger,
            action: "human_handoff_active",
            conversationAiEnabled: snapshot.latestConversation?.isAiEnabled ?? null,
            automationStatus: snapshot.automationState?.status || null,
          },
        },
      });

      return { action: "human_handoff_active" };
    }

    if (shouldRetryAiCall(lastCall, snapshot.callLogs.length)) {
      await ensureConsultantAssigned({
        ...input,
        reason: input.reason || "ai_callback_retry",
      });
      const nextAttempt = Math.min(snapshot.callLogs.length + 1, MAX_AI_CALL_ATTEMPTS);
      const runAt = addMinutes(now, AI_NO_ANSWER_RETRY_DELAY_MINUTES);

      await scheduleAiCallback({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        runAt,
        requiresNoInboundAfter: now,
        callAttempt: nextAttempt,
        reason: "no_answer_retry",
        force: isQualifiedEnough(snapshot.status, snapshot.score),
      });

      await touchLeadAutomationState({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "WAITING_FOR_CALL_RESULT",
        patch: {
          replyRequired: false,
          nextActionAt: runAt,
          lastAiDecision: {
            source: ROUTING_SOURCE,
            trigger: input.trigger,
            action: "scheduled_ai_call_retry",
            callAttempt: nextAttempt,
            runAt: runAt.toISOString(),
          },
        },
      });

      return {
        action: "scheduled_ai_call_retry",
        runAt,
        callAttempt: nextAttempt,
      };
    }

    if (snapshot.callLogs.length >= MAX_AI_CALL_ATTEMPTS) {
      await touchLeadAutomationState({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          replyRequired: true,
          nextActionAt: null,
          lastAiDecision: {
            source: ROUTING_SOURCE,
            trigger: input.trigger,
            action: "max_ai_call_attempts_reached",
          },
        },
      });

      return { action: "max_ai_call_attempts_reached" };
    }

    if (isQualifiedEnough(snapshot.status, snapshot.score)) {
      const assignment = await ensureConsultantAssigned(input);
      await touchLeadAutomationState({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          replyRequired: false,
          nextActionAt: null,
          lastAiDecision: {
            source: ROUTING_SOURCE,
            trigger: input.trigger,
            action: "consultant_handoff_after_call",
            status: snapshot.status,
            score: snapshot.score,
            consultantId: assignment.consultant?.id || null,
          },
        },
      });

      return {
        action: "consultant_handoff_after_call",
        consultantId: assignment.consultant?.id || null,
      };
    }

    return { action: "call_result_recorded" };
  }

  if (shouldSchedulePriorityAiCall(snapshot, input.trigger, qualification)) {
    const assignment = await ensureConsultantAssigned({
      ...input,
      reason: input.reason || "priority_ai_callback",
    });
    const runAt = addMinutes(now, HOT_LEAD_AI_CALL_DELAY_MINUTES);

    await scheduleAiCallback({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      runAt,
      requiresNoInboundAfter: now,
      callAttempt: snapshot.callLogs.length + 1,
      reason: "hot_or_qualified_lead_callback",
      force: true,
      shouldTriggerCall: qualification?.shouldTriggerCall,
      missingDataPoints: qualification?.missingDataPoints,
      askedFor: qualification?.askedFor,
    });

    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: "WAITING_FOR_CALL_RESULT",
      patch: {
        replyRequired: false,
        nextActionAt: runAt,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: "scheduled_priority_ai_call",
          status: snapshot.status,
          score: snapshot.score,
          runAt: runAt.toISOString(),
          consultantId: assignment.consultant?.id || null,
          qualification,
        },
      },
    });

    return {
      action: "scheduled_priority_ai_call",
      runAt,
      consultantId: assignment.consultant?.id || null,
    };
  }

  if (isQualifiedEnough(snapshot.status, snapshot.score)) {
    const assignment = await ensureConsultantAssigned(input);
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        replyRequired: false,
        nextActionAt: null,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: "consultant_handoff",
          status: snapshot.status,
          score: snapshot.score,
          consultantId: assignment.consultant?.id || null,
        },
      },
    });

    return {
      action: "consultant_handoff",
      consultantId: assignment.consultant?.id || null,
    };
  }

  if (isHumanHandoffActive(snapshot)) {
    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        nextActionAt: null,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: "human_handoff_active",
          conversationAiEnabled: snapshot.latestConversation?.isAiEnabled ?? null,
          automationStatus: snapshot.automationState?.status || null,
        },
      },
    });

    return { action: "human_handoff_active" };
  }

  if (input.trigger === "FORM_SUBMISSION") {
    const followUpTemplateName = input.whatsAppFollowUp?.templateName?.trim();
    const followUpRunAt = addMinutes(now, WHATSAPP_FOLLOW_UP_DELAY_MINUTES);
    const callRunAt = addMinutes(now, AI_CALL_DELAY_MINUTES);
    const hasTemplateFollowUp = Boolean(followUpTemplateName);
    const shouldScheduleCall = shouldTriggerCallAfterNoReply(qualification);

    if (hasTemplateFollowUp) {
      await scheduleWhatsAppFollowUp({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        runAt: followUpRunAt,
        requiresNoInboundAfter: now,
        leadName: snapshot.name || snapshot.whatsappName || null,
        reason: "form_submission_template_follow_up",
        content: input.whatsAppFollowUp?.content || undefined,
        templateName: followUpTemplateName,
        templateLanguage: input.whatsAppFollowUp?.templateLanguage || undefined,
        templateComponents:
          input.whatsAppFollowUp?.templateComponents || undefined,
      });
    }

    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status:
        hasTemplateFollowUp || shouldScheduleCall ? "WAITING_FOR_REPLY" : "ACTIVE",
      patch: {
        replyRequired: false,
        nextActionAt: hasTemplateFollowUp
          ? followUpRunAt
          : shouldScheduleCall
            ? callRunAt
            : null,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: getFormSubmissionDecisionAction(
            hasTemplateFollowUp,
            shouldScheduleCall
          ),
          followUpRunAt: hasTemplateFollowUp
            ? followUpRunAt.toISOString()
            : null,
          callRunAt: shouldScheduleCall ? callRunAt.toISOString() : null,
          qualification,
        },
      },
    });

    if (shouldScheduleCall) {
      await scheduleAiCallback({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        runAt: callRunAt,
        requiresNoInboundAfter: now,
        callAttempt: 1,
        reason: "form_submission_no_whatsapp_engagement",
        shouldTriggerCall: qualification?.shouldTriggerCall,
        missingDataPoints: qualification?.missingDataPoints,
        askedFor: qualification?.askedFor,
      });
    }

    return {
      action: getFormSubmissionRoutingAction(
        hasTemplateFollowUp,
        shouldScheduleCall
      ),
      followUpRunAt: hasTemplateFollowUp ? followUpRunAt : null,
      callRunAt: shouldScheduleCall ? callRunAt : null,
    };
  }

  if (input.trigger === "WHATSAPP_INBOUND") {
    const followUpRunAt = addMinutes(now, WHATSAPP_FOLLOW_UP_DELAY_MINUTES);
    const callRunAt = addMinutes(now, AI_CALL_DELAY_MINUTES);
    const shouldScheduleFollowUp = shouldScheduleQualificationFollowUp(qualification);
    const shouldScheduleCall = shouldTriggerCallAfterNoReply(qualification);

    if (shouldScheduleFollowUp) {
      await scheduleWhatsAppFollowUp({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        runAt: followUpRunAt,
        requiresNoInboundAfter: now,
        leadName: snapshot.name || snapshot.whatsappName || null,
        reason: qualification
          ? "qualification_missing_data_follow_up"
          : undefined,
        content: qualification
          ? buildQualificationFollowUpText(
              snapshot.name || snapshot.whatsappName || null,
              qualification
            )
          : undefined,
      });
    }

    if (shouldScheduleCall) {
      await scheduleAiCallback({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        runAt: callRunAt,
        requiresNoInboundAfter: shouldScheduleFollowUp ? followUpRunAt : now,
        callAttempt: 1,
        reason: shouldScheduleFollowUp
          ? "whatsapp_follow_up_not_engaged"
          : "whatsapp_qualification_call_recommended",
        shouldTriggerCall: qualification?.shouldTriggerCall,
        missingDataPoints: qualification?.missingDataPoints,
        askedFor: qualification?.askedFor,
      });
    }

    await touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: shouldScheduleFollowUp ? "WAITING_FOR_REPLY" : "ACTIVE",
      patch: {
        replyRequired: false,
        nextActionAt: shouldScheduleFollowUp
          ? followUpRunAt
          : shouldScheduleCall
            ? callRunAt
            : null,
        lastAiDecision: {
          source: ROUTING_SOURCE,
          trigger: input.trigger,
          action: getWhatsAppInboundRoutingAction(
            shouldScheduleFollowUp,
            shouldScheduleCall
          ),
          followUpRunAt: shouldScheduleFollowUp
            ? followUpRunAt.toISOString()
            : null,
          callRunAt: shouldScheduleCall ? callRunAt.toISOString() : null,
          qualification,
        },
      },
    });

    return {
      action: getWhatsAppInboundRoutingAction(
        shouldScheduleFollowUp,
        shouldScheduleCall
      ),
      followUpRunAt: shouldScheduleFollowUp ? followUpRunAt : null,
      callRunAt: shouldScheduleCall ? callRunAt : null,
    };
  }

  return { action: "no_route_change" };
}

export async function shouldStartScheduledAICall(payload: unknown) {
  const body = asRecord(payload);
  if (body.source !== ROUTING_SOURCE) {
    return { shouldStart: true, reason: "not_deterministic_routing_job" };
  }

  const workspaceId = readString(body.workspaceId);
  const leadId = readString(body.leadId);
  if (!workspaceId || !leadId) {
    return { shouldStart: false, reason: "missing_workspace_or_lead" };
  }

  const snapshot = await loadRoutingSnapshot(workspaceId, leadId);
  if (!snapshot) {
    return { shouldStart: false, reason: "lead_not_found" };
  }

  const force = readBoolean(body.force);

  if (readOptionalBoolean(body.shouldTriggerCall) === false) {
    return { shouldStart: false, reason: "routing_decision_disallowed_call" };
  }

  if (TERMINAL_LEAD_STATUSES.has(snapshot.status) || hasActiveBooking(snapshot)) {
    return { shouldStart: false, reason: "lead_already_resolved" };
  }

  if (!force && isQualifiedEnough(snapshot.status, snapshot.score)) {
    return { shouldStart: false, reason: "lead_already_resolved" };
  }

  const requiresNoInboundAfter = readDate(body.requiresNoInboundAfter);
  if (
    requiresNoInboundAfter &&
    snapshot.lastInboundAt &&
    snapshot.lastInboundAt > requiresNoInboundAfter
  ) {
    return { shouldStart: false, reason: "lead_replied_after_scheduling" };
  }

  if (isHumanHandoffActive(snapshot)) {
    await cancelPendingRoutingJobs({
      workspaceId,
      leadId,
      reason: "scheduled_call_blocked_by_human_handoff",
    });
    return { shouldStart: false, reason: "human_handoff_active" };
  }

  const callAttempt = readNumber(body.callAttempt) || snapshot.callLogs.length + 1;
  if (callAttempt > MAX_AI_CALL_ATTEMPTS || snapshot.callLogs.length >= MAX_AI_CALL_ATTEMPTS) {
    return { shouldStart: false, reason: "max_ai_call_attempts_reached" };
  }

  await ensureConsultantAssigned({
    workspaceId,
    leadId,
    trigger: "AI_CALL_COMPLETED",
    reason: "before_scheduled_ai_callback",
  });

  return { shouldStart: true, reason: "eligible_for_ai_callback" };
}

export async function sendDeterministicWhatsAppMessage(payload: unknown) {
  const body = asRecord(payload);
  const workspaceId = readString(body.workspaceId);
  const leadId = readString(body.leadId);

  if (!workspaceId || !leadId) {
    throw new Error("workspaceId and leadId are required.");
  }

  const snapshot = await loadRoutingSnapshot(workspaceId, leadId);
  if (!snapshot) {
    throw new Error("Lead not found in workspace.");
  }

  if (
    TERMINAL_LEAD_STATUSES.has(snapshot.status) ||
    isQualifiedEnough(snapshot.status, snapshot.score)
  ) {
    return { skipped: true, reason: "lead_already_resolved" };
  }

  if (isHumanHandoffActive(snapshot)) {
    return { skipped: true, reason: "human_handoff_active" };
  }

  const requiresNoInboundAfter = readDate(body.requiresNoInboundAfter);
  if (
    requiresNoInboundAfter &&
    snapshot.lastInboundAt &&
    snapshot.lastInboundAt > requiresNoInboundAfter
  ) {
    return { skipped: true, reason: "lead_replied_after_scheduling" };
  }

  const config = await prisma.whatsAppConfig.findFirst({
    where: {
      workspaceId,
      isActive: true,
    },
  });

  if (!config) {
    throw new Error("Active WhatsApp configuration is required.");
  }

  const conversation = await getOrCreateActiveConversation({
    workspaceId,
    leadId,
    channel: "WHATSAPP",
    isAiEnabled: true,
  });

  const client = createWhatsAppClientFromConfig(config);
  const content =
    readString(body.content) || buildDefaultFollowUpText(snapshot.name || snapshot.whatsappName);
  const templateName = readString(body.templateName);
  const templateLanguage = readString(body.templateLanguage) || "en";
  const templateComponents = Array.isArray(body.templateComponents)
    ? body.templateComponents
    : undefined;

  const lastInboundAt = snapshot.lastInboundAt;
  const canUseFreeText =
    lastInboundAt &&
    Date.now() - lastInboundAt.getTime() <= WHATSAPP_FREE_TEXT_WINDOW_MS;

  let externalMessageId: string;
  let sendMode = "DETERMINISTIC_FREE_TEXT";

  if (canUseFreeText && !templateName) {
    externalMessageId = await client.sendTextMessage(snapshot.whatsappPhone, content);
  } else {
    if (!templateName) {
      return {
        skipped: true,
        reason: "template_required_outside_24h_window",
      };
    }
    externalMessageId = await client.sendTemplateMessage(
      snapshot.whatsappPhone,
      templateName,
      templateLanguage,
      templateComponents
    );
    sendMode = "DETERMINISTIC_TEMPLATE";
  }

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "ASSISTANT",
      content,
      whatsappMsgId: externalMessageId,
      metadata: {
        source: ROUTING_SOURCE,
        sendMode,
        templateName: templateName || null,
      },
    },
  });

  await createOutboundMessageRecord({
    workspaceId,
    leadId,
    conversationId: conversation.id,
    externalMessageId,
    provider: client.provider,
    templateName: templateName || null,
    sendMode,
    status: "SENT",
    content,
    variableData: {
      source: ROUTING_SOURCE,
      templateLanguage,
      templateComponents: templateComponents || null,
    },
    refreshMemory: false,
  });

  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "WAITING_FOR_REPLY",
    patch: {
      lastOutboundAt: new Date(),
      nextActionAt: null,
      lastAiDecision: {
        source: ROUTING_SOURCE,
        action: "deterministic_whatsapp_follow_up_sent",
        sendMode,
      },
    },
  });

  await refreshLeadMemory({
    workspaceId,
    leadId,
    mode: "light",
  });

  return {
    sent: true,
    messageId: message.id,
    externalMessageId,
    sendMode,
  };
}

export async function cancelDeterministicRoutingJobsForLead(input: {
  workspaceId: string;
  leadId: string;
  reason: string;
}) {
  return cancelPendingRoutingJobs(input);
}

async function scheduleWhatsAppFollowUp(input: {
  workspaceId: string;
  leadId: string;
  runAt: Date;
  requiresNoInboundAfter: Date;
  leadName?: string | null;
  reason?: string;
  content?: string | null;
  templateName?: string | null;
  templateLanguage?: string | null;
  templateComponents?: Prisma.InputJsonValue | null;
}) {
  const dedupeKey = [
    ROUTING_SOURCE,
    "whatsapp-follow-up",
    input.leadId,
    input.requiresNoInboundAfter.getTime(),
  ].join(":");

  return enqueueDeterministicRoutingJob({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "SEND_WHATSAPP_MESSAGE",
    priority: 80,
    runAt: input.runAt,
    maxAttempts: 3,
    dedupeKey,
    payload: {
      source: ROUTING_SOURCE,
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      reason: input.reason || "not_qualified_after_whatsapp",
      content: input.content || buildDefaultFollowUpText(input.leadName),
      templateName: input.templateName || undefined,
      templateLanguage: input.templateLanguage || undefined,
      templateComponents: input.templateComponents || undefined,
      requiresNoInboundAfter: input.requiresNoInboundAfter.toISOString(),
    },
  });
}

async function scheduleAiCallback(input: {
  workspaceId: string;
  leadId: string;
  runAt: Date;
  requiresNoInboundAfter: Date;
  callAttempt: number;
  reason: string;
  force?: boolean;
  shouldTriggerCall?: boolean;
  missingDataPoints?: RealEstateDataPointKey[];
  askedFor?: RealEstateDataPointKey[];
}) {
  const dedupeKey = [
    ROUTING_SOURCE,
    "ai-call",
    input.leadId,
    input.callAttempt,
    input.requiresNoInboundAfter.getTime(),
  ].join(":");

  return enqueueDeterministicRoutingJob({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "START_AI_CALL",
    priority: 90,
    runAt: input.runAt,
    maxAttempts: 2,
    dedupeKey,
    payload: {
      source: ROUTING_SOURCE,
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      callAttempt: input.callAttempt,
      reason: input.reason,
      force: Boolean(input.force),
      requiresNoInboundAfter: input.requiresNoInboundAfter.toISOString(),
      ...(typeof input.shouldTriggerCall === "boolean"
        ? { shouldTriggerCall: input.shouldTriggerCall }
        : {}),
      ...(input.missingDataPoints?.length
        ? { missingDataPoints: input.missingDataPoints }
        : {}),
      ...(input.askedFor?.length ? { askedFor: input.askedFor } : {}),
    },
  });
}

async function enqueueDeterministicRoutingJob(input: {
  workspaceId: string;
  leadId: string;
  type: AutomationJobType;
  payload: Prisma.InputJsonValue;
  runAt: Date;
  priority: number;
  maxAttempts: number;
  dedupeKey: string;
}) {
  const existing = await prisma.automationJob.findUnique({
    where: { dedupeKey: input.dedupeKey },
  });

  if (!existing) {
    const job = await enqueueAutomationJob(input);
    await dispatchDueRoutingJob(job, input.type);
    return job;
  }

  if (existing.status === "CANCELLED" || existing.status === "FAILED") {
    const job = await prisma.automationJob.update({
      where: { id: existing.id },
      data: {
        status: "PENDING",
        runAt: input.runAt,
        priority: input.priority,
        maxAttempts: input.maxAttempts,
        attempts: 0,
        leaseExpiresAt: null,
        lastError: null,
        payload: input.payload,
      },
    });
    await dispatchDueRoutingJob(job, input.type);
    return job;
  }

  await dispatchDueRoutingJob(existing, input.type);
  return existing;
}

async function dispatchDueRoutingJob(
  job: Awaited<ReturnType<typeof enqueueAutomationJob>>,
  type: AutomationJobType
) {
  if (!job || job.status !== "PENDING" || !shouldDispatchAutomationJobNow(job)) {
    return;
  }

  await dispatchAutomationJobImmediately({
    job,
    source: `lead_routing_${type.toLowerCase()}_immediate`,
  });
}

async function cancelPendingRoutingJobs(input: {
  workspaceId: string;
  leadId: string;
  reason: string;
}) {
  const result = await prisma.automationJob.updateMany({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: "PENDING",
      type: { in: ["SEND_WHATSAPP_MESSAGE", "START_AI_CALL"] },
      payload: {
        path: ["source"],
        equals: ROUTING_SOURCE,
      },
    } as Prisma.AutomationJobWhereInput,
    data: {
      status: "CANCELLED",
      lastError: `Cancelled by ${ROUTING_SOURCE}: ${input.reason}`,
      leaseExpiresAt: null,
    },
  });

  if (result.count > 0) {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "AUTOMATION_STATE_UPDATED",
      source: ROUTING_SOURCE,
      summary: `Cancelled ${result.count} pending deterministic routing job(s).`,
      details: {
        reason: input.reason,
        cancelledJobCount: result.count,
      },
    }).catch((error) => {
      logger.warn("cancelPendingRoutingJobs.timelineFailed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        error,
      });
    });
  }

  return result.count;
}

async function ensureConsultantAssigned(input: {
  workspaceId: string;
  leadId: string;
  trigger: LeadRoutingTrigger;
  reason?: string;
  assignedByUserId?: string | null;
}) {
  return assignConsultantToLead({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    assignedByUserId: input.assignedByUserId || null,
    reason: input.reason || input.trigger,
  });
}

async function loadRoutingSnapshot(workspaceId: string, leadId: string) {
  const [lead, latestInbound, latestConversation, automationState, activeBooking] = await Promise.all([
    prisma.lead.findFirst({
      where: { id: leadId, workspaceId },
      select: {
        id: true,
        workspaceId: true,
        whatsappPhone: true,
        whatsappName: true,
        name: true,
        status: true,
        score: true,
        metadata: true,
        assignedConsultantId: true,
        assignedConsultant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            title: true,
            bio: true,
            isActive: true,
          },
        },
        callLogs: {
          orderBy: [{ createdAt: "desc" }],
          take: MAX_AI_CALL_ATTEMPTS,
          select: {
            id: true,
            status: true,
            outcome: true,
            createdAt: true,
            endedAt: true,
          },
        },
      },
    }),
    prisma.message.findFirst({
      where: {
        role: "USER",
        conversation: {
          workspaceId,
          leadId,
        },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.conversation.findFirst({
      where: {
        workspaceId,
        leadId,
        channel: "WHATSAPP",
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true, isAiEnabled: true },
    }),
    prisma.leadAutomationState.findFirst({
      where: { workspaceId, leadId },
      select: {
        status: true,
        handoffReason: true,
      },
    }),
    prisma.booking.findFirst({
      where: {
        workspaceId,
        leadId,
        status: "CONFIRMED",
        startTime: { gte: new Date() },
      },
      orderBy: { startTime: "asc" },
      select: {
        id: true,
        startTime: true,
        consultantId: true,
      },
    }),
  ]);

  if (!lead) return null;

  return {
    ...lead,
    lastInboundAt: latestInbound?.createdAt || null,
    latestConversationId: latestConversation?.id || null,
    latestConversation,
    automationState,
    activeBooking,
  };
}

function shouldSchedulePriorityAiCall(
  snapshot: {
    status: string;
    score: number;
    callLogs: Array<unknown>;
    latestConversation?: { isAiEnabled: boolean } | null;
    automationState?: { status: string; handoffReason: string | null } | null;
    activeBooking?: { id: string } | null;
  },
  trigger: LeadRoutingTrigger,
  qualification?: RoutingQualificationState | null
) {
  if (trigger !== "WHATSAPP_INBOUND" && trigger !== "FORM_SUBMISSION") {
    return false;
  }

  if (qualification?.shouldTriggerCall === false) {
    return false;
  }

  if (!isPriorityVoiceLead(snapshot.status, snapshot.score)) {
    return false;
  }

  if (
    snapshot.callLogs.length >= MAX_AI_CALL_ATTEMPTS ||
    hasActiveBooking(snapshot) ||
    isHumanHandoffActive(snapshot)
  ) {
    return false;
  }

  return true;
}

function isPriorityVoiceLead(status: string, score: number) {
  return status === "QUALIFIED" || score >= HOT_LEAD_SCORE_THRESHOLD;
}

function hasActiveBooking(snapshot: { activeBooking?: { id: string } | null }) {
  return Boolean(snapshot.activeBooking);
}

function isHumanHandoffActive(snapshot: {
  latestConversation?: { isAiEnabled: boolean } | null;
  automationState?: { status: string; handoffReason: string | null } | null;
}) {
  return (
    snapshot.latestConversation?.isAiEnabled === false ||
    snapshot.automationState?.status === "HANDOFF_REQUIRED"
  );
}

function shouldRetryAiCall(
  lastCall: { status: string; outcome: string | null } | null,
  callCount: number
) {
  if (!lastCall || callCount >= MAX_AI_CALL_ATTEMPTS) {
    return false;
  }

  return (
    lastCall.status === "NO_ANSWER" ||
    lastCall.status === "FAILED" ||
    lastCall.outcome === "VOICEMAIL" ||
    lastCall.outcome === "CALLBACK_REQUESTED"
  );
}

function isQualifiedEnough(status: string, score: number) {
  return QUALIFIED_LEAD_STATUSES.has(status) || status === "QUALIFIED" || score >= 75;
}

function readRoutingQualification(
  metadata: unknown
): RoutingQualificationState | null {
  const metadataRecord = asRecord(metadata);
  const raw = asRecord(metadataRecord[REAL_ESTATE_QUALIFICATION_METADATA_KEY]);
  if (Object.keys(raw).length === 0) {
    return null;
  }

  return {
    shouldTriggerCall: readOptionalBoolean(raw.shouldTriggerCall),
    missingDataPoints: readDataPointKeys(raw.missingDataPoints),
    askedFor: readDataPointKeys(raw.askedFor),
    summary: readString(raw.summary) || null,
    consultantNextBestAction: readString(raw.consultantNextBestAction) || null,
  };
}

function shouldScheduleQualificationFollowUp(
  qualification: RoutingQualificationState | null
) {
  if (!qualification) {
    return true;
  }

  return (
    qualification.missingDataPoints.length > 0 || qualification.askedFor.length > 0
  );
}

function shouldTriggerCallAfterNoReply(
  qualification: RoutingQualificationState | null
) {
  if (!qualification) {
    return true;
  }

  if (typeof qualification.shouldTriggerCall === "boolean") {
    return qualification.shouldTriggerCall;
  }

  return shouldScheduleQualificationFollowUp(qualification);
}

function getFormSubmissionRoutingAction(
  hasTemplateFollowUp: boolean,
  shouldScheduleCall: boolean
) {
  if (hasTemplateFollowUp && shouldScheduleCall) {
    return "scheduled_form_whatsapp_then_ai_call";
  }

  if (hasTemplateFollowUp) {
    return "scheduled_form_whatsapp_follow_up";
  }

  return shouldScheduleCall
    ? "scheduled_ai_call_after_form"
    : "routing_paused_by_qualification";
}

function getFormSubmissionDecisionAction(
  hasTemplateFollowUp: boolean,
  shouldScheduleCall: boolean
) {
  if (hasTemplateFollowUp && shouldScheduleCall) {
    return "scheduled_form_whatsapp_then_ai_call";
  }

  if (hasTemplateFollowUp) {
    return "scheduled_form_whatsapp_follow_up";
  }

  return shouldScheduleCall
    ? "wait_for_whatsapp_engagement_before_call"
    : "routing_paused_by_qualification";
}

function getWhatsAppInboundRoutingAction(
  shouldScheduleFollowUp: boolean,
  shouldScheduleCall: boolean
) {
  if (shouldScheduleFollowUp && shouldScheduleCall) {
    return "scheduled_whatsapp_then_ai_call";
  }

  if (shouldScheduleFollowUp) {
    return "scheduled_whatsapp_follow_up";
  }

  return shouldScheduleCall
    ? "scheduled_ai_call_after_whatsapp"
    : "routing_paused_by_qualification";
}

function buildQualificationFollowUpText(
  leadName: string | null | undefined,
  qualification: RoutingQualificationState
) {
  const name = firstName(leadName);
  const fields = (
    qualification.askedFor.length > 0
      ? qualification.askedFor
      : qualification.missingDataPoints
  ).slice(0, 2);

  if (fields.length === 0) {
    return buildDefaultFollowUpText(leadName);
  }

  return [
    name ? `Hi ${name},` : "Hi,",
    `please share your ${formatDataPointList(fields)} so I can suggest the right options.`,
  ].join(" ");
}

function buildDefaultFollowUpText(leadName?: string | null) {
  const name = firstName(leadName);
  return [
    name ? `Hi ${name},` : "Hi,",
    "just checking if you still want help with your requirement.",
    "Reply here with your budget, location, preferred property type, or callback time and I will continue from there.",
  ].join(" ");
}

function formatDataPointList(keys: RealEstateDataPointKey[]) {
  const labels = keys.map(formatDataPointLabel);
  if (labels.length <= 1) {
    return labels[0] || "requirement details";
  }

  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

function formatDataPointLabel(key: RealEstateDataPointKey) {
  switch (key) {
    case "budget":
      return "budget";
    case "timeline":
      return "timeline";
    case "location":
      return "preferred location";
    case "propertyType":
      return "property type";
    case "purpose":
      return "purpose";
    case "loanApproval":
      return "loan or financing status";
  }
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function firstName(value?: string | null) {
  return value?.trim().split(/\s+/)[0] || "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readLeadRoutingTrigger(value: unknown): LeadRoutingTrigger | null {
  if (typeof value !== "string") {
    return null;
  }

  return LEAD_ROUTING_TRIGGERS.has(value as LeadRoutingTrigger)
    ? (value as LeadRoutingTrigger)
    : null;
}

function readNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function readBoolean(value: unknown) {
  return value === true || value === "true";
}

function readOptionalBoolean(value: unknown) {
  if (value === true || value === "true") {
    return true;
  }

  if (value === false || value === "false") {
    return false;
  }

  return undefined;
}

function readDataPointKeys(value: unknown): RealEstateDataPointKey[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();
  return value.reduce<RealEstateDataPointKey[]>((acc, entry) => {
    const key = readString(entry);
    if (!key || seen.has(key) || !REAL_ESTATE_DATA_POINT_SET.has(key)) {
      return acc;
    }

    seen.add(key);
    acc.push(key as RealEstateDataPointKey);
    return acc;
  }, []);
}

function readDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
