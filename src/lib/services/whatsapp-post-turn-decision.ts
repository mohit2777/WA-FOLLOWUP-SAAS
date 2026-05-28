import type {
  AutomationStatus,
  HandoffReason,
  LeadStatus,
  Prisma,
} from "@prisma/client";

import type { QualificationResult } from "@/lib/ai/qualify";
import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { buildRealEstateLeadUpdate } from "@/lib/real-estate/lead-update";
import type { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

import { syncLeadToCrm } from "./crm-sync";

type WhatsAppRuntimeArchitecture = ReturnType<typeof getWorkspaceAgentArchitecture>;
type WhatsAppToolResult = Record<string, any> | null;
type WhatsAppLatencyTrace = {
  measure<T>(label: string, fn: () => Promise<T> | T): Promise<T>;
};

type BookingDecision = {
  action: "NONE" | "EXISTING_BOOKING" | "BOOKING_POLICY_PENDING";
  intentDetected: boolean;
  hasFutureBooking: boolean;
  activeBookingId: string | null;
  reason: string | null;
};

export type WhatsAppPostTurnDecision = {
  source: "whatsapp_app_post_turn_decision";
  durableStatus: LeadStatus;
  durableScore: number;
  previousStatus: LeadStatus;
  previousScore: number;
  priyaSignal: {
    status: QualificationResult["status"];
    score: number;
    nextAction: QualificationResult["nextAction"];
    handoffRequested: boolean;
    confidence: number | null;
  };
  handoff: {
    accepted: boolean;
    requested: boolean;
    reason: HandoffReason | null;
    source: "priya_tool" | "priya_signal" | "app_policy" | null;
  };
  booking: BookingDecision;
  automation: {
    status: AutomationStatus;
    reason: string;
    handoffReason: HandoffReason | null;
    replyRequired: boolean;
  };
  routing: {
    shouldEvaluate: boolean;
    trigger: "WHATSAPP_INBOUND";
    reason: string;
  };
  followUp: {
    owner: "deterministic_routing";
    shouldEvaluate: boolean;
  };
  aiCall: {
    owner: "deterministic_routing";
    shouldEvaluate: boolean;
  };
  crm: {
    shouldSyncQualified: boolean;
    trigger: "qualified" | null;
  };
  realEstate: {
    applied: boolean;
    scoreBand: string | null;
    scoreReasons: string[];
    nextAction: Prisma.InputJsonValue | null;
  };
};

const logger = createLogger({ component: "whatsappPostTurnDecision" });

export async function applyWhatsAppPostTurnLeadDecision(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  qualification: QualificationResult;
  handoffResult: WhatsAppToolResult;
  architecture: WhatsAppRuntimeArchitecture;
  lastCallOutcome: string | null;
  executedTools: AgentToolExecutionRecord[];
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<WhatsAppPostTurnDecision> {
  const [existingLead, activeFutureBooking] = await input.latencyTrace.measure(
    "post_turn_decision.load_state",
    () =>
      Promise.all([
        prisma.lead.findFirst({
          where: { id: input.leadId, workspaceId: input.workspaceId },
          select: {
            id: true,
            status: true,
            score: true,
            metadata: true,
          },
        }),
        prisma.booking.findFirst({
          where: {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            status: "CONFIRMED",
            startTime: { gte: new Date() },
          },
          orderBy: { startTime: "asc" },
          select: { id: true, startTime: true },
        }),
      ])
  );

  if (!existingLead) {
    throw new Error("Lead not found for WhatsApp post-turn decision.");
  }

  const handoffAccepted = Boolean(input.handoffResult?.success);
  const realEstateLeadUpdate = buildRealEstateLeadUpdate({
    existingMetadata: existingLead.metadata,
    qualification: input.qualification,
    latestMessage: input.messageContent,
    nowIso: new Date().toISOString(),
    hasFutureBooking: Boolean(activeFutureBooking),
    lastCallOutcome: input.lastCallOutcome,
    automationStatus: handoffAccepted ? "HANDOFF_REQUIRED" : null,
  });
  const decision = buildWhatsAppPostTurnDecision({
    qualification: input.qualification,
    architecture: input.architecture,
    previousStatus: existingLead.status,
    previousScore: existingLead.score,
    acceptedScore: realEstateLeadUpdate.score,
    hasFutureBooking: Boolean(activeFutureBooking),
    activeBookingId: activeFutureBooking?.id || null,
    handoffResult: input.handoffResult,
    realEstateApplied: realEstateLeadUpdate.realEstateApplied,
    realEstateScoreBand: realEstateLeadUpdate.realEstateScoreBand,
    realEstateScoreReasons: realEstateLeadUpdate.realEstateScoreReasons,
    realEstateNextAction: realEstateLeadUpdate.realEstateNextAction,
  });

  const updateData: Record<string, any> = {
    score: decision.durableScore,
    status: decision.durableStatus,
    metadata: realEstateLeadUpdate.metadata,
  };

  if (input.qualification.extractedInfo.name) {
    updateData.name = input.qualification.extractedInfo.name;
  }
  if (input.qualification.extractedInfo.email) {
    updateData.email = input.qualification.extractedInfo.email;
  }
  if (input.qualification.extractedInfo.company) {
    updateData.company = input.qualification.extractedInfo.company;
  }

  await input.latencyTrace.measure("post_turn_decision.persist_lead", () =>
    prisma.lead.update({
      where: { id: input.leadId },
      data: updateData,
    })
  );

  await input.latencyTrace.measure("post_turn_decision.timeline", () =>
    recordWhatsAppPostTurnDecisionTimeline({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      conversationId: input.conversationId,
      decision,
      qualification: input.qualification,
      executedTools: input.executedTools,
    })
  );

  if (decision.crm.shouldSyncQualified) {
    logger.info("applyWhatsAppPostTurnLeadDecision.crmSyncQueued", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: decision.crm.trigger,
    });
    syncLeadToCrm({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: decision.crm.trigger || "qualified",
    }).catch((error) =>
      logger.error("applyWhatsAppPostTurnLeadDecision.crmSyncFailed", error, {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        trigger: decision.crm.trigger,
      })
    );
  }

  logger.info("applyWhatsAppPostTurnLeadDecision.completed", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    durableStatus: decision.durableStatus,
    durableScore: decision.durableScore,
    automationStatus: decision.automation.status,
    bookingAction: decision.booking.action,
    handoffAccepted: decision.handoff.accepted,
    executedToolNames: input.executedTools.map((tool) => tool.name),
  });

  return decision;
}

export async function applyWhatsAppPostReplyAutomationDecision(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  decision: WhatsAppPostTurnDecision;
  latencyTrace: WhatsAppLatencyTrace;
}): Promise<AutomationStatus> {
  await input.latencyTrace.measure("post_turn_decision.automation_state", () =>
    touchLeadAutomationState({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: input.decision.automation.status,
      patch: {
        lastOutboundAt: new Date(),
        replyRequired: input.decision.automation.replyRequired,
        nextActionAt: null,
        handoffReason: input.decision.automation.handoffReason,
        lastAiConfidence: input.decision.priyaSignal.confidence,
        lastAiDecision: input.decision,
      },
    })
  );

  logger.info("applyWhatsAppPostReplyAutomationDecision.updated", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    automationStatus: input.decision.automation.status,
    reason: input.decision.automation.reason,
  });

  return input.decision.automation.status;
}

function buildWhatsAppPostTurnDecision(input: {
  qualification: QualificationResult;
  architecture: WhatsAppRuntimeArchitecture;
  previousStatus: LeadStatus;
  previousScore: number;
  acceptedScore: number;
  hasFutureBooking: boolean;
  activeBookingId: string | null;
  handoffResult: WhatsAppToolResult;
  realEstateApplied: boolean;
  realEstateScoreBand: string | null;
  realEstateScoreReasons: string[];
  realEstateNextAction: unknown;
}): WhatsAppPostTurnDecision {
  const durableScore = clampScore(input.acceptedScore);
  const booking = decideBookingPolicy({
    qualification: input.qualification,
    hasFutureBooking: input.hasFutureBooking,
    activeBookingId: input.activeBookingId,
  });
  const durableStatus = decideDurableStatus({
    qualification: input.qualification,
    durableScore,
    booking,
  });
  const handoff = decideHandoff({
    qualification: input.qualification,
    handoffResult: input.handoffResult,
  });
  const automation = decideAutomation({
    durableStatus,
    booking,
    handoff,
    architecture: input.architecture,
  });
  const shouldSyncQualified =
    durableStatus === "QUALIFIED" &&
    input.previousStatus !== "QUALIFIED" &&
    input.architecture.whatsappQualification.allowCrmSyncOnQualified;

  return {
    source: "whatsapp_app_post_turn_decision",
    durableStatus,
    durableScore,
    previousStatus: input.previousStatus,
    previousScore: input.previousScore,
    priyaSignal: {
      status: input.qualification.status,
      score: input.qualification.score,
      nextAction: input.qualification.nextAction,
      handoffRequested: Boolean(input.qualification.priyaHandoffRequested),
      confidence:
        typeof input.qualification.priyaConfidence === "number"
          ? input.qualification.priyaConfidence
          : null,
    },
    handoff,
    booking,
    automation,
    routing: {
      shouldEvaluate: true,
      trigger: "WHATSAPP_INBOUND",
      reason: "post_whatsapp_app_decision",
    },
    followUp: {
      owner: "deterministic_routing",
      shouldEvaluate: true,
    },
    aiCall: {
      owner: "deterministic_routing",
      shouldEvaluate: true,
    },
    crm: {
      shouldSyncQualified,
      trigger: shouldSyncQualified ? "qualified" : null,
    },
    realEstate: {
      applied: input.realEstateApplied,
      scoreBand: input.realEstateScoreBand,
      scoreReasons: input.realEstateScoreReasons,
      nextAction: toTimelineJsonValue(input.realEstateNextAction),
    },
  };
}

function decideDurableStatus(input: {
  qualification: QualificationResult;
  durableScore: number;
  booking: BookingDecision;
}): LeadStatus {
  if (input.booking.hasFutureBooking) {
    return "BOOKED";
  }

  if (
    input.qualification.status === "NOT_INTERESTED" ||
    input.qualification.nextAction === "DISQUALIFY"
  ) {
    return "NOT_INTERESTED";
  }

  if (input.qualification.status === "QUALIFIED" || input.durableScore >= 75) {
    return "QUALIFIED";
  }

  if (input.qualification.status === "INTERESTED" || input.durableScore >= 40) {
    return "INTERESTED";
  }

  return "QUALIFYING";
}

function decideBookingPolicy(input: {
  qualification: QualificationResult;
  hasFutureBooking: boolean;
  activeBookingId: string | null;
}): BookingDecision {
  if (input.hasFutureBooking) {
    return {
      action: "EXISTING_BOOKING",
      intentDetected: true,
      hasFutureBooking: true,
      activeBookingId: input.activeBookingId,
      reason: "A future confirmed booking already exists.",
    };
  }

  const intentDetected = hasBookingIntent(input.qualification);
  return {
    action: intentDetected ? "BOOKING_POLICY_PENDING" : "NONE",
    intentDetected,
    hasFutureBooking: false,
    activeBookingId: null,
    reason: intentDetected
      ? "Priya detected call or site-visit intent; app-owned routing/booking policy must decide the next step without auto-creating a booking."
      : null,
  };
}

function decideHandoff(input: {
  qualification: QualificationResult;
  handoffResult: WhatsAppToolResult;
}): WhatsAppPostTurnDecision["handoff"] {
  if (input.handoffResult?.success) {
    return {
      accepted: true,
      requested: true,
      reason: normalizeHandoffReason(input.handoffResult.handoffReason),
      source: "priya_tool",
    };
  }

  if (input.qualification.priyaHandoffRequested) {
    return {
      accepted: false,
      requested: true,
      reason: "LOW_CONFIDENCE",
      source: "priya_signal",
    };
  }

  return {
    accepted: false,
    requested: false,
    reason: null,
    source: null,
  };
}

function decideAutomation(input: {
  durableStatus: LeadStatus;
  booking: BookingDecision;
  handoff: WhatsAppPostTurnDecision["handoff"];
  architecture: WhatsAppRuntimeArchitecture;
}): WhatsAppPostTurnDecision["automation"] {
  if (input.handoff.accepted) {
    return {
      status: "HANDOFF_REQUIRED",
      reason: "accepted_priya_handoff",
      handoffReason: input.handoff.reason || "LOW_CONFIDENCE",
      replyRequired: false,
    };
  }

  if (input.durableStatus === "BOOKED") {
    return {
      status: "COMPLETED",
      reason: "future_booking_exists",
      handoffReason: null,
      replyRequired: false,
    };
  }

  if (input.durableStatus === "NOT_INTERESTED") {
    return {
      status: "STOPPED",
      reason: "lead_not_interested",
      handoffReason: null,
      replyRequired: false,
    };
  }

  if (
    input.booking.intentDetected &&
    input.architecture.whatsappQualification.allowHumanHandoff
  ) {
    return {
      status: "HANDOFF_REQUIRED",
      reason: "booking_intent_requires_app_policy",
      handoffReason: "HIGH_VALUE_LEAD",
      replyRequired: true,
    };
  }

  return {
    status: "ACTIVE",
    reason: "continue_app_owned_routing",
    handoffReason: null,
    replyRequired: false,
  };
}

async function recordWhatsAppPostTurnDecisionTimeline(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  decision: WhatsAppPostTurnDecision;
  qualification: QualificationResult;
  executedTools: AgentToolExecutionRecord[];
}) {
  if (input.decision.previousStatus !== input.decision.durableStatus) {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "LEAD_STATUS_UPDATED",
      source: "WHATSAPP_APP_DECISION",
      summary: `App accepted durable lead status ${input.decision.durableStatus.toLowerCase()} after Priya WhatsApp turn.`,
      conversationId: input.conversationId,
      details: {
        previousStatus: input.decision.previousStatus,
        nextStatus: input.decision.durableStatus,
        previousScore: input.decision.previousScore,
        nextScore: input.decision.durableScore,
        priyaSignal: input.decision.priyaSignal,
        realEstate: input.decision.realEstate,
        executedToolNames: input.executedTools.map((tool) => tool.name),
      },
    });
  }

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "AUTOMATION_STATE_UPDATED",
    source: "WHATSAPP_APP_DECISION",
    summary: `App post-turn decision: ${input.decision.automation.status.toLowerCase()} after Priya reply.`,
    conversationId: input.conversationId,
    details: {
      durableStatus: input.decision.durableStatus,
      durableScore: input.decision.durableScore,
      priyaSignal: input.decision.priyaSignal,
      handoff: input.decision.handoff,
      booking: input.decision.booking,
      routing: input.decision.routing,
      followUp: input.decision.followUp,
      aiCall: input.decision.aiCall,
      crm: input.decision.crm,
      realEstate: input.decision.realEstate,
      qualificationSummary: input.qualification.summary || null,
      executedToolNames: input.executedTools.map((tool) => tool.name),
    },
  });
}

function hasBookingIntent(qualification: QualificationResult) {
  if (qualification.nextAction === "BOOK_CALL") {
    return true;
  }

  if (qualification.intent === "BOOK_CALL" || qualification.intent === "SITE_VISIT") {
    return true;
  }

  const signal = [
    qualification.summary,
    qualification.reasoning,
    qualification.consultantNextBestAction,
    qualification.suggestedResponse,
    qualification.extractedInfo.timeline,
    ...(qualification.extractedInfo.needs || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return /\b(book|schedule|site\s*visit|visit|callback|call)\b/.test(signal);
}

function normalizeHandoffReason(value: unknown): HandoffReason {
  const reason = String(value || "").trim().toUpperCase();
  if (reason === "CUSTOMER_REQUESTED_HUMAN") return "CUSTOMER_REQUESTED_HUMAN";
  if (reason === "HIGH_VALUE_LEAD") return "HIGH_VALUE_LEAD";
  if (reason === "COMPLIANCE_RISK") return "COMPLIANCE_RISK";
  if (reason === "NO_RAG_MATCH") return "NO_RAG_MATCH";
  if (reason === "DELIVERY_FAILURE") return "DELIVERY_FAILURE";
  if (reason === "TEMPLATE_NOT_APPROVED") return "TEMPLATE_NOT_APPROVED";
  if (reason === "BOOKING_CONFLICT") return "BOOKING_CONFLICT";
  return "LOW_CONFIDENCE";
}

function clampScore(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toTimelineJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null || value === undefined) {
    return null;
  }

  try {
    const serialized = JSON.stringify(value);
    if (!serialized) {
      return null;
    }
    return JSON.parse(serialized) as Prisma.InputJsonValue;
  } catch {
    return String(value);
  }
}
