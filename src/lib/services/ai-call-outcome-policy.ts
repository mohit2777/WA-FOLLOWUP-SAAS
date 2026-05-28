import type { AICallingProvider } from "@/lib/ai-calling";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import {
  recordLeadTimelineEvent,
  refreshLeadMemory,
} from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { bookLeadUsingCalendar } from "@/lib/services/booking";
import {
  cancelDeterministicRoutingJobsForLead,
  evaluateAndApplyLeadRouting,
} from "@/lib/services/lead-routing";

export type VoiceCallOutcome =
  | "BOOKED"
  | "INTERESTED"
  | "NOT_INTERESTED"
  | "CALLBACK_REQUESTED"
  | "VOICEMAIL"
  | "NO_ANSWER"
  | "UNRESOLVED";

export type VoiceLeadStatus =
  | "NEW"
  | "QUALIFYING"
  | "QUALIFIED"
  | "INTERESTED"
  | "NOT_INTERESTED"
  | "BOOKED"
  | "CONVERTED"
  | "LOST";

export type VoiceAutomationStatus =
  | "ACTIVE"
  | "COMPLETED"
  | "STOPPED"
  | "HANDOFF_REQUIRED";

export type VoiceCallStatusObservation =
  | "INITIATED"
  | "RINGING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "NO_ANSWER";

export type VoiceOutcomeSource =
  | "VAPI_WEBHOOK"
  | "BOLNA_WEBHOOK"
  | "VAPI_TOOL"
  | "BOLNA_TOOL";

export type VoiceBookingDisposition =
  | "BOOKING_NOT_REQUESTED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_REQUESTED_WITHOUT_RECORD";

export type ConfirmedVoiceBooking = {
  id: string;
  startTime: string;
  endTime: string;
  meetingLink: string | null;
};

export type VoiceLeadStateDecision = {
  requestedBooking: boolean;
  bookingDisposition: VoiceBookingDisposition;
  confirmedBooking: ConfirmedVoiceBooking | null;
  humanHandoffRequested: boolean;
  finalCallOutcome:
    | "BOOKED"
    | "INTERESTED"
    | "NOT_INTERESTED"
    | "CALLBACK_REQUESTED"
    | "VOICEMAIL"
    | null;
  leadStatus: VoiceLeadStatus | null;
  automationStatus: VoiceAutomationStatus | null;
};

export type VoiceBookingRequest = {
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  preferredTime?: string;
  notes?: string;
};

export type VoiceOutcomeObservation = {
  source: VoiceOutcomeSource;
  provider: AICallingProvider;
  providerCallId: string | null;
  callLogId?: string | null;
  workspaceId: string;
  leadId: string;
  statusObservation: VoiceCallStatusObservation;
  outcomeObservation: VoiceCallOutcome;
  summary?: string | null;
  transcript?: string | null;
  recordingUrl?: string | null;
  durationSeconds?: number | null;
  endedAt?: Date | null;
  nextStep?: string | null;
  followUpNeeded?: boolean;
  bookingRequested?: boolean;
  bookingRequest?: VoiceBookingRequest | null;
  humanHandoffRequested?: boolean;
  alreadySpokeWithConsultant?: boolean;
  confidence?: number | null;
  sourceEvents?: Array<Record<string, unknown>>;
  providerPayload?: Record<string, unknown> | null;
  metadataPatch?: Record<string, unknown>;
  refreshMode?: "light" | "full";
  routingReason?: string;
};

export type VoiceOutcomeApplicationResult = {
  callLogId: string | null;
  finalCallStatus: VoiceCallStatusObservation;
  finalCallOutcome: VoiceLeadStateDecision["finalCallOutcome"];
  leadStatus: VoiceLeadStatus | null;
  automationStatus: VoiceAutomationStatus | null;
  appDecision: VoiceLeadStateDecision;
  bookingAttempt: {
    attempted: boolean;
    success: boolean;
    reason: string | null;
    bookingId: string | null;
  };
};

export async function applyVoiceCallOutcome(
  input: VoiceOutcomeObservation
): Promise<VoiceOutcomeApplicationResult> {
  const now = new Date();
  const callLog = await findCallLog(input);
  const bookingAttempt = await attemptBookingFromVoiceObservation(input);
  const appDecision = await decideVoiceLeadState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    outcome: input.outcomeObservation,
    bookingScheduled: Boolean(
      input.bookingRequested ||
        input.bookingRequest ||
        input.outcomeObservation === "BOOKED"
    ),
    alreadySpokeWithConsultant: Boolean(input.alreadySpokeWithConsultant),
    humanHandoffRequested: Boolean(input.humanHandoffRequested),
  });
  const finalCallStatus = normalizeFinalCallStatus(input);
  const observation = buildObservationRecord(input, appDecision, bookingAttempt, now);

  const updatedCallLog = callLog
    ? await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: finalCallStatus as any,
          outcome: appDecision.finalCallOutcome as any,
          summary: input.summary || undefined,
          transcript: input.transcript || undefined,
          recordingUrl: input.recordingUrl || undefined,
          duration:
            typeof input.durationSeconds === "number"
              ? Math.max(0, Math.round(input.durationSeconds))
              : undefined,
          endedAt: callLog.endedAt || input.endedAt || now,
          metadata: mergeCallMetadata(callLog.metadata, observation, input) as any,
        },
      })
    : null;

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "CALL_COMPLETED",
    source: input.provider,
    summary: `${getProviderLabel(input.provider)} call reached ${finalCallStatus.toLowerCase()} through ${input.source.toLowerCase()}.`,
    callLogId: updatedCallLog?.id || null,
    occurredAt: input.endedAt || now,
    details: {
      providerCallId: input.providerCallId,
      status: finalCallStatus,
      source: input.source,
      appDecision,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "CALL_SUMMARIZED",
    source: input.provider,
    summary:
      input.summary ||
      `Call outcome applied as ${
        appDecision.finalCallOutcome || "unresolved"
      }.`,
    callLogId: updatedCallLog?.id || null,
    occurredAt: now,
    details: {
      providerCallId: input.providerCallId,
      outcomeObservation: input.outcomeObservation,
      finalCallOutcome: appDecision.finalCallOutcome,
      nextStep: input.nextStep || null,
      followUpNeeded: Boolean(input.followUpNeeded),
      alreadySpokeWithConsultant: Boolean(input.alreadySpokeWithConsultant),
      appDecision,
      bookingAttempt,
    },
  });

  if (appDecision.leadStatus) {
    await prisma.lead.update({
      where: { id: input.leadId },
      data: { status: appDecision.leadStatus as any },
    });

    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "LEAD_STATUS_UPDATED",
      source: input.provider,
      summary: `Lead status updated to ${appDecision.leadStatus.toLowerCase()} by app-owned voice outcome policy.`,
      callLogId: updatedCallLog?.id || null,
      occurredAt: now,
      details: {
        providerCallId: input.providerCallId,
        status: appDecision.leadStatus,
        outcomeObservation: input.outcomeObservation,
        finalCallOutcome: appDecision.finalCallOutcome,
        source: input.source,
      },
    });
  }

  const automationStatus = appDecision.humanHandoffRequested
    ? "HANDOFF_REQUIRED"
    : appDecision.automationStatus || "ACTIVE";

  await touchLeadAutomationState({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    status: automationStatus,
    patch: {
      replyRequired: Boolean(input.followUpNeeded),
      handoffReason: appDecision.humanHandoffRequested
        ? "CUSTOMER_REQUESTED_HUMAN"
        : null,
      lastAiDecision: {
        source: input.source,
        provider: input.provider,
        providerCallId: input.providerCallId,
        outcomeObservation: input.outcomeObservation,
        finalCallOutcome: appDecision.finalCallOutcome,
        nextStep: input.nextStep || null,
        alreadySpokeWithConsultant: Boolean(input.alreadySpokeWithConsultant),
        appDecision,
        bookingAttempt,
      },
    },
  });

  if (appDecision.humanHandoffRequested) {
    await cancelDeterministicRoutingJobsForLead({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      reason: "voice_outcome_handoff",
    }).catch(() => null);

    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "HANDOFF_CHANGED",
      source: input.provider,
      summary: `${getProviderLabel(
        input.provider
      )} call outcome requested human handoff.`,
      callLogId: updatedCallLog?.id || null,
      occurredAt: now,
      details: {
        providerCallId: input.providerCallId,
        source: input.source,
        appDecision,
      },
    });
  }

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: input.refreshMode || "light",
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger:
      input.source === "VAPI_TOOL" || input.source === "BOLNA_TOOL"
        ? "AI_CALL_FINALIZED"
        : "AI_CALL_COMPLETED",
    reason: input.routingReason || input.source.toLowerCase(),
  }).catch(() => null);

  return {
    callLogId: updatedCallLog?.id || null,
    finalCallStatus,
    finalCallOutcome: appDecision.finalCallOutcome,
    leadStatus: appDecision.leadStatus,
    automationStatus,
    appDecision,
    bookingAttempt,
  };
}

export async function recordVoiceLeadStatusObservation(input: {
  workspaceId: string;
  leadId: string;
  provider: AICallingProvider;
  providerCallId: string | null;
  requestedStatus: VoiceLeadStatus;
  note?: string | null;
  confidence?: number | null;
  source: "VAPI_TOOL" | "BOLNA_TOOL";
}) {
  const callLog = await findCallLog({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    provider: input.provider,
    providerCallId: input.providerCallId,
  });
  const now = new Date();
  const observation = {
    source: input.source,
    provider: input.provider,
    providerCallId: input.providerCallId,
    requestedStatus: input.requestedStatus,
    note: input.note || null,
    confidence: input.confidence ?? null,
    observedAt: now.toISOString(),
    appliedDurableStatus: false,
  };

  if (callLog) {
    await prisma.callLog.update({
      where: { id: callLog.id },
      data: {
        metadata: {
          ...asRecord(callLog.metadata),
          voiceLeadStatusObservations: appendBounded(
            asRecord(callLog.metadata).voiceLeadStatusObservations,
            observation
          ),
        },
      },
    });
  }

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "CALL_SUMMARIZED",
    source: input.provider,
    summary: `Voice tool observed lead status ${input.requestedStatus.toLowerCase()}; final durable status will be decided by call finalization.`,
    callLogId: callLog?.id || null,
    occurredAt: now,
    details: observation,
  });

  return {
    success: true,
    statusObservation: input.requestedStatus,
    appliedDurableStatus: false,
    callLogId: callLog?.id || null,
    message:
      "Lead status observation recorded. The app will apply durable status when finalizeAiCallOutcome runs.",
  };
}

export async function decideVoiceLeadState(input: {
  workspaceId: string;
  leadId: string;
  outcome: VoiceCallOutcome;
  bookingScheduled: boolean;
  alreadySpokeWithConsultant: boolean;
  humanHandoffRequested?: boolean;
}): Promise<VoiceLeadStateDecision> {
  const requestedBooking = input.bookingScheduled || input.outcome === "BOOKED";
  const confirmedBooking = requestedBooking
    ? await findFutureConfirmedBooking({
        workspaceId: input.workspaceId,
        leadId: input.leadId,
      })
    : null;
  const humanHandoffRequested = Boolean(input.humanHandoffRequested);

  if (input.alreadySpokeWithConsultant) {
    return {
      requestedBooking,
      bookingDisposition: resolveBookingDisposition(
        requestedBooking,
        confirmedBooking
      ),
      confirmedBooking,
      humanHandoffRequested,
      finalCallOutcome: requestedBooking
        ? confirmedBooking
          ? "BOOKED"
          : "INTERESTED"
        : mapOutcomeToStoredCallOutcome(input.outcome),
      leadStatus: "QUALIFIED",
      automationStatus: humanHandoffRequested ? "HANDOFF_REQUIRED" : "ACTIVE",
    };
  }

  if (requestedBooking) {
    if (confirmedBooking) {
      return {
        requestedBooking,
        bookingDisposition: "BOOKING_CONFIRMED",
        confirmedBooking,
        humanHandoffRequested,
        finalCallOutcome: "BOOKED",
        leadStatus: "BOOKED",
        automationStatus: humanHandoffRequested
          ? "HANDOFF_REQUIRED"
          : "COMPLETED",
      };
    }

    return {
      requestedBooking,
      bookingDisposition: "BOOKING_REQUESTED_WITHOUT_RECORD",
      confirmedBooking: null,
      humanHandoffRequested,
      finalCallOutcome: "INTERESTED",
      leadStatus: "INTERESTED",
      automationStatus: humanHandoffRequested ? "HANDOFF_REQUIRED" : "ACTIVE",
    };
  }

  const leadStatus = mapOutcomeToLeadStatus(input.outcome);
  return {
    requestedBooking,
    bookingDisposition: "BOOKING_NOT_REQUESTED",
    confirmedBooking: null,
    humanHandoffRequested,
    finalCallOutcome: mapOutcomeToStoredCallOutcome(input.outcome),
    leadStatus,
    automationStatus: humanHandoffRequested
      ? "HANDOFF_REQUIRED"
      : leadStatus
        ? mapVoiceLeadStatusToAutomationStatus(leadStatus)
        : "ACTIVE",
  };
}

export function mapVoiceLeadStatusToAutomationStatus(
  status: string
): VoiceAutomationStatus {
  switch (status) {
    case "BOOKED":
    case "CONVERTED":
      return "COMPLETED";
    case "NOT_INTERESTED":
    case "LOST":
      return "STOPPED";
    default:
      return "ACTIVE";
  }
}

export function mapOutcomeToLeadStatus(
  outcome: VoiceCallOutcome
): VoiceLeadStatus | null {
  switch (outcome) {
    case "BOOKED":
      return "BOOKED";
    case "INTERESTED":
    case "CALLBACK_REQUESTED":
      return "INTERESTED";
    case "NOT_INTERESTED":
      return "NOT_INTERESTED";
    default:
      return null;
  }
}

export function mapOutcomeToStoredCallOutcome(
  outcome: VoiceCallOutcome
): VoiceLeadStateDecision["finalCallOutcome"] {
  switch (outcome) {
    case "BOOKED":
    case "INTERESTED":
    case "NOT_INTERESTED":
    case "CALLBACK_REQUESTED":
    case "VOICEMAIL":
      return outcome;
    case "NO_ANSWER":
      return "VOICEMAIL";
    default:
      return null;
  }
}

async function attemptBookingFromVoiceObservation(input: VoiceOutcomeObservation) {
  const bookingRequest = normalizeVoiceBookingRequest(input.bookingRequest);
  if (!bookingRequest) {
    return {
      attempted: false,
      success: false,
      reason: input.bookingRequest ? "insufficient_booking_details" : null,
      bookingId: null,
    };
  }

  const result = await bookLeadUsingCalendar({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    attendeeName: bookingRequest.attendeeName,
    attendeeEmail: bookingRequest.attendeeEmail,
    preferredDate: bookingRequest.preferredDate,
    preferredTimeWindow: bookingRequest.preferredTimeWindow,
    preferredTime: bookingRequest.preferredTime,
    notes: bookingRequest.notes || input.summary || undefined,
    source: input.provider === "BOLNA" ? "BOLNA" : "VAPI",
  }).catch((error) => ({
    success: false as const,
    reason:
      error instanceof Error
        ? error.message
        : "Booking failed during voice outcome processing",
  }));

  return {
    attempted: true,
    success: Boolean(result.success),
    reason: result.success
      ? result.alreadyBooked
        ? "already_booked"
        : "created"
      : result.reason || "Booking failed",
    bookingId: result.success ? result.booking?.id || null : null,
  };
}

export function normalizeVoiceBookingRequest(
  request?: VoiceBookingRequest | null
): VoiceBookingRequest | null {
  if (!request) return null;

  const normalized = {
    attendeeName: cleanOptionalString(request.attendeeName),
    attendeeEmail: cleanOptionalString(request.attendeeEmail),
    preferredDate: cleanOptionalString(request.preferredDate),
    preferredTimeWindow: cleanOptionalString(request.preferredTimeWindow),
    preferredTime: cleanOptionalString(request.preferredTime),
    notes: cleanOptionalString(request.notes),
  };

  if (!normalized.preferredDate) {
    return null;
  }

  return normalized;
}

async function findCallLog(input: {
  callLogId?: string | null;
  workspaceId: string;
  leadId: string;
  provider?: AICallingProvider;
  providerCallId?: string | null;
}) {
  const whereLeadWorkspace = {
    leadId: input.leadId,
    lead: {
      workspaceId: input.workspaceId,
    },
  };

  if (input.callLogId) {
    const callLog = await prisma.callLog.findFirst({
      where: {
        id: input.callLogId,
        ...whereLeadWorkspace,
      },
    });
    if (callLog) return callLog;
  }

  if (input.providerCallId) {
    const callLog = await prisma.callLog.findFirst({
      where: {
        providerCallId: input.providerCallId,
        ...whereLeadWorkspace,
      },
    });
    if (callLog) return callLog;
  }

  return prisma.callLog.findFirst({
    where: {
      ...whereLeadWorkspace,
      ...(input.provider ? { provider: input.provider } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

async function findFutureConfirmedBooking(input: {
  workspaceId: string;
  leadId: string;
}): Promise<ConfirmedVoiceBooking | null> {
  const booking = await prisma.booking.findFirst({
    where: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      status: "CONFIRMED",
      startTime: { gte: new Date() },
    },
    orderBy: { startTime: "asc" },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      meetingLink: true,
    },
  });

  if (!booking) return null;
  return {
    id: booking.id,
    startTime: booking.startTime.toISOString(),
    endTime: booking.endTime.toISOString(),
    meetingLink: booking.meetingLink,
  };
}

function normalizeFinalCallStatus(
  input: Pick<VoiceOutcomeObservation, "statusObservation" | "outcomeObservation">
): VoiceCallStatusObservation {
  if (input.outcomeObservation === "NO_ANSWER") return "NO_ANSWER";
  return input.statusObservation;
}

function mergeCallMetadata(
  currentMetadata: unknown,
  observation: Record<string, unknown>,
  input: VoiceOutcomeObservation
) {
  const current = asRecord(currentMetadata);
  return {
    ...current,
    ...input.metadataPatch,
    voiceOutcomeStateMachine: observation,
    voiceOutcomeObservations: appendBounded(
      current.voiceOutcomeObservations,
      observation
    ),
  };
}

function buildObservationRecord(
  input: VoiceOutcomeObservation,
  appDecision: VoiceLeadStateDecision,
  bookingAttempt: VoiceOutcomeApplicationResult["bookingAttempt"],
  now: Date
) {
  return {
    source: input.source,
    provider: input.provider,
    providerCallId: input.providerCallId,
    statusObservation: input.statusObservation,
    outcomeObservation: input.outcomeObservation,
    summary: input.summary || null,
    nextStep: input.nextStep || null,
    followUpNeeded: Boolean(input.followUpNeeded),
    bookingRequested: Boolean(
      input.bookingRequested ||
        input.bookingRequest ||
        input.outcomeObservation === "BOOKED"
    ),
    humanHandoffRequested: Boolean(input.humanHandoffRequested),
    alreadySpokeWithConsultant: Boolean(input.alreadySpokeWithConsultant),
    confidence: input.confidence ?? null,
    sourceEvents: input.sourceEvents || [],
    providerPayload: input.providerPayload || null,
    appDecision,
    bookingAttempt,
    appliedAt: now.toISOString(),
  };
}

function appendBounded(value: unknown, entry: Record<string, unknown>) {
  const existing = Array.isArray(value) ? value : [];
  return [...existing.slice(-9), entry];
}

function resolveBookingDisposition(
  requestedBooking: boolean,
  confirmedBooking: ConfirmedVoiceBooking | null
): VoiceBookingDisposition {
  if (!requestedBooking) return "BOOKING_NOT_REQUESTED";
  return confirmedBooking
    ? "BOOKING_CONFIRMED"
    : "BOOKING_REQUESTED_WITHOUT_RECORD";
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

function cleanOptionalString(value?: string) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function getProviderLabel(provider: AICallingProvider) {
  return provider === "BOLNA" ? "Bolna" : "Vapi";
}
