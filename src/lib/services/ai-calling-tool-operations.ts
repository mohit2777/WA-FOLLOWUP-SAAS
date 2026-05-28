import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import {
  normalizeAICallingProvider,
  type AICallingProvider,
} from "@/lib/ai-calling";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { bookLeadUsingCalendar } from "@/lib/services/booking";
import {
  applyVoiceCallOutcome,
  normalizeVoiceBookingRequest,
  recordVoiceLeadStatusObservation,
  type VoiceCallOutcome,
  type VoiceLeadStatus,
} from "@/lib/services/ai-call-outcome-policy";
import {
  cancelDeterministicRoutingJobsForLead,
  evaluateAndApplyLeadRouting,
} from "@/lib/services/lead-routing";
import { assertLeadBelongsToWorkspace } from "@/lib/voice-tool-security";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

export type AICallingToolName =
  | "interaction-memory"
  | "rag"
  | "book"
  | "handoff"
  | "lead-status"
  | "finalize-call";

const MEMORY_FETCH_LIMITS = {
  recentMessageLimit: 28,
  oldestMessageLimit: 4,
  outboundLimit: 6,
  callLimit: 3,
  bookingLimit: 3,
  timelineLimit: 6,
};

const MEMORY_FORMAT_LIMITS = {
  recentMessageLimit: 10,
  oldestMessageLimit: 4,
};

const ALLOWED_LEAD_STATUSES = new Set([
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "CONVERTED",
  "LOST",
]);

export async function executeAICallingToolOperation(
  toolName: AICallingToolName,
  body: unknown
) {
  switch (toolName) {
    case "interaction-memory":
      return lookupInteractionMemory(body);
    case "rag":
      return lookupKnowledgeBase(body);
    case "book":
      return bookCustomerAppointment(body);
    case "handoff":
      return requestHumanHandoff(body);
    case "lead-status":
      return updateLeadStatus(body);
    case "finalize-call":
      return finalizeAiCallOutcome(body);
    default:
      throw new Error("Unsupported tool");
  }
}

async function lookupInteractionMemory(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const query =
    readStringField(body, "query") || "Retrieve prior interaction memory for this lead.";
  const memory = await getLeadInteractionMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    ...MEMORY_FETCH_LIMITS,
  });

  return {
    success: true,
    query,
    context: formatLeadInteractionMemoryForPrompt(memory, MEMORY_FORMAT_LIMITS),
    totals: memory.totals,
    lastAssistantAction: memory.lastAssistantAction,
    durableMemory: memory.durableMemory,
    latestCall: memory.callLogs[0] || null,
    latestBooking: memory.bookings[0] || null,
  };
}

async function lookupKnowledgeBase(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const query = readStringField(body, "query");
  if (!query) {
    throw new Error("query is required");
  }

  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowKnowledgeBaseTool) {
    throw new Error("Knowledge lookup tool is disabled for this workspace.");
  }

  const matches = await searchKnowledgeBaseDetailed(
    context.workspaceId,
    query,
    {
      labels: readStringArrayField(body, "labelHints"),
      topK: normalizeMaxResults(readUnknownField(body, "maxResults")),
    }
  );

  return {
    success: true,
    answerable: matches.length > 0,
    noMatchPolicy:
      matches.length > 0
        ? null
        : "Do not invent facts. Acknowledge that the team will verify the detail.",
    matches,
    context: formatKnowledgeMatches(matches),
  };
}

async function bookCustomerAppointment(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowBookingTool) {
    throw new Error("Booking tool is disabled for this workspace.");
  }

  const bookingRequest = normalizeVoiceBookingRequest({
    attendeeName: readStringField(body, "attendeeName") || undefined,
    attendeeEmail: readStringField(body, "attendeeEmail") || undefined,
    preferredDate: readStringField(body, "preferredDate") || undefined,
    preferredTimeWindow: readStringField(body, "preferredTimeWindow") || undefined,
    preferredTime: readStringField(body, "preferredTime") || undefined,
    notes: readStringField(body, "notes") || undefined,
  });

  if (!bookingRequest) {
    throw new Error(
      "Booking requires an explicit preferredDate before the app can create a booking."
    );
  }

  const bookingResult = await bookLeadUsingCalendar({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    attendeeName: bookingRequest.attendeeName,
    attendeeEmail: bookingRequest.attendeeEmail,
    preferredDate: bookingRequest.preferredDate,
    preferredTimeWindow: bookingRequest.preferredTimeWindow,
    preferredTime: bookingRequest.preferredTime,
    notes: bookingRequest.notes,
    source: getBookingSource(context.provider),
  });

  return {
    success: bookingResult.success,
    alreadyBooked: bookingResult.alreadyBooked || false,
    booking: bookingResult.booking
      ? {
          id: bookingResult.booking.id,
          startTime: bookingResult.booking.startTime,
          endTime: bookingResult.booking.endTime,
          meetingLink: bookingResult.booking.meetingLink,
        }
      : null,
    message:
      bookingResult.success && bookingResult.booking
        ? `Booked for ${bookingResult.booking.startTime.toISOString()}${
            bookingResult.booking.meetingLink
              ? ` with link ${bookingResult.booking.meetingLink}`
              : ""
          }.`
        : bookingResult.reason || "Booking could not be completed right now.",
  };
}

async function requestHumanHandoff(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowHumanHandoffTool) {
    throw new Error("Human handoff tool is disabled for this workspace.");
  }

  const reason = readStringField(body, "reason") || "customer_requested_human";
  const note = readStringField(body, "note") || "";
  const handoffReason = mapHandoffReason(reason);
  const conversation = await prisma.conversation.findFirst({
    where: {
      workspaceId: context.workspaceId,
      leadId: context.leadId,
      channel: "WHATSAPP",
    },
    orderBy: { updatedAt: "desc" },
  });

  if (conversation) {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { isAiEnabled: false },
    });
  }

  await touchLeadAutomationState({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    status: "HANDOFF_REQUIRED",
    patch: {
      handoffReason,
      replyRequired: false,
      lastAiDecision: {
        source: getToolSource(context.provider),
        tool: "requestHumanHandoff",
        reason,
        note: note || null,
      },
    },
  });
  await cancelDeterministicRoutingJobsForLead({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    reason: "voice_tool_handoff",
  }).catch(() => null);

  await recordLeadTimelineEvent({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    type: "HANDOFF_CHANGED",
    source: getToolSource(context.provider),
    summary: note
      ? `${getProviderLabel(context.provider)} requested human handoff: ${note}`
      : `${getProviderLabel(context.provider)} requested human handoff (${reason}).`,
    conversationId: conversation?.id || null,
    details: {
      reason,
      handoffReason,
      note: note || null,
      providerCallId: context.providerCallId || null,
    },
  });

  await refreshLeadMemory({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    mode: "light",
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    trigger: "HUMAN_HANDOFF",
    reason: "voice_tool_handoff",
  }).catch(() => null);

  return {
    success: true,
    handoffReason,
    conversationId: conversation?.id || null,
    message: "Human handoff requested successfully.",
  };
}

async function updateLeadStatus(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const architecture = await getVoiceArchitecture(context.workspaceId);
  if (!architecture.allowLeadStatusTool) {
    throw new Error("Lead status tool is disabled for this workspace.");
  }

  const requestedStatus = readStringField(body, "status").toUpperCase();
  const note = readStringField(body, "note");
  const confidence = readNumberField(body, "confidence");

  if (!ALLOWED_LEAD_STATUSES.has(requestedStatus)) {
    throw new Error(`Unsupported lead status: ${requestedStatus || "missing"}.`);
  }

  return recordVoiceLeadStatusObservation({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    provider: context.provider,
    providerCallId: context.providerCallId,
    requestedStatus: requestedStatus as VoiceLeadStatus,
    note,
    confidence,
    source: getToolSource(context.provider),
  });
}

async function finalizeAiCallOutcome(body: unknown) {
  const context = await readVerifiedToolContext(body);
  const outcome = normalizeOutcome(readStringField(body, "outcome"));
  const summary = readStringField(body, "summary");
  const nextStep = readStringField(body, "nextStep");
  const followUpNeeded = readBooleanField(body, "followUpNeeded");
  const bookingScheduled = readBooleanField(body, "bookingScheduled");
  const alreadySpokeWithConsultant = readBooleanField(
    body,
    "alreadySpokeWithConsultant"
  );
  const notes = readStringField(body, "notes");

  if (!summary) {
    throw new Error("summary is required");
  }

  const result = await applyVoiceCallOutcome({
    workspaceId: context.workspaceId,
    leadId: context.leadId,
    provider: context.provider,
    providerCallId: context.providerCallId,
    source: getToolSource(context.provider),
    statusObservation: outcome === "NO_ANSWER" ? "NO_ANSWER" : "COMPLETED",
    outcomeObservation: outcome,
    summary,
    nextStep: nextStep || null,
    followUpNeeded,
    bookingRequested: bookingScheduled,
    alreadySpokeWithConsultant,
    metadataPatch: {
      finalToolOutcome: {
        outcome,
        summary,
        nextStep: nextStep || null,
        followUpNeeded,
        bookingScheduled,
        alreadySpokeWithConsultant,
        notes: notes || null,
        provider: context.provider,
        providerCallId: context.providerCallId || null,
        finalizedAt: new Date().toISOString(),
      },
    },
    refreshMode: "light",
    routingReason: alreadySpokeWithConsultant
      ? "already_spoke_with_consultant"
      : "voice_tool_finalized",
  });

  return {
    success: true,
    outcome,
    finalCallOutcome: result.finalCallOutcome,
    callLogId: result.callLogId,
    leadStatus: result.leadStatus,
    bookingDisposition: result.appDecision.bookingDisposition,
    confirmedBooking: result.appDecision.confirmedBooking,
    message: "Call outcome finalized successfully.",
  };
}

async function getVoiceArchitecture(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });

  return getWorkspaceAgentArchitecture(workspace?.metadata).vapiVoice;
}

type ToolContext = {
  workspaceId: string;
  leadId: string;
  provider: AICallingProvider;
  providerCallId: string | null;
};

function readToolContext(body: unknown): ToolContext {
  const workspaceId = readStringField(body, "workspaceId");
  const leadId = readStringField(body, "leadId");
  if (!workspaceId || !leadId) {
    throw new Error("workspaceId and leadId are required");
  }

  return {
    workspaceId,
    leadId,
    provider: normalizeAICallingProvider(readStringField(body, "provider")),
    providerCallId:
      readStringField(body, "providerCallId") ||
      readStringField(body, "callId") ||
      null,
  };
}

async function readVerifiedToolContext(body: unknown): Promise<ToolContext> {
  const context = readToolContext(body);
  await assertLeadBelongsToWorkspace(context.workspaceId, context.leadId);
  return context;
}

function normalizeMaxResults(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 3;
  }

  return Math.max(1, Math.min(3, Math.round(numeric)));
}

function readStringField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed.startsWith("%(")) {
      return "";
    }
    return trimmed;
  }
  return "";
}

function readNumberField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function readBooleanField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value.toLowerCase() === "true") return true;
    if (value.toLowerCase() === "false") return false;
  }
  return false;
}

function readStringArrayField(body: unknown, key: string) {
  const value = readUnknownField(body, key);
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed.startsWith("%(")) {
      return [];
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed.split(",").map((item) => item.trim()).filter(Boolean);
    }
  }
  return [];
}

function readUnknownField(body: unknown, key: string) {
  const record = asRecord(body);
  return record ? record[key] : undefined;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function getBookingSource(provider: AICallingProvider): "VAPI" | "BOLNA" {
  return provider === "BOLNA" ? "BOLNA" : "VAPI";
}

function getToolSource(provider: AICallingProvider): "VAPI_TOOL" | "BOLNA_TOOL" {
  return provider === "BOLNA" ? "BOLNA_TOOL" : "VAPI_TOOL";
}

function getProviderLabel(provider: AICallingProvider) {
  return provider === "BOLNA" ? "Bolna" : "Vapi";
}

function mapHandoffReason(reason: string) {
  switch (reason) {
    case "low_confidence":
      return "LOW_CONFIDENCE";
    case "compliance_risk":
      return "COMPLIANCE_RISK";
    case "high_value_lead":
      return "HIGH_VALUE_LEAD";
    case "customer_requested_human":
      return "CUSTOMER_REQUESTED_HUMAN";
    default:
      return "LOW_CONFIDENCE";
  }
}

function normalizeOutcome(value: string) {
  const normalized = value.toUpperCase();
  if (
    [
      "BOOKED",
      "INTERESTED",
      "NOT_INTERESTED",
      "CALLBACK_REQUESTED",
      "VOICEMAIL",
      "NO_ANSWER",
      "UNRESOLVED",
    ].includes(normalized)
  ) {
    return normalized as VoiceCallOutcome;
  }
  return "UNRESOLVED";
}
