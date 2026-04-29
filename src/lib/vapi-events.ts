import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { bookLeadUsingCalendar } from "@/lib/services/pipeline";
import { getVapiCall } from "@/lib/vapi";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";

const logger = createLogger({ component: "vapiEvents" });

export type VapiServerMessage = {
  type: string;
  status?: string;
  endedReason?: string;
  analysis?: {
    summary?: string;
    structuredData?: Record<string, unknown>;
    successEvaluation?: unknown;
  };
  call?: {
    id?: string;
    startedAt?: string;
    endedAt?: string;
    metadata?: Record<string, string>;
  };
  artifact?: {
    transcript?: string;
    messages?: Array<{ role: string; message: string }>;
    recording?: Record<string, unknown>;
  };
};

export async function processVapiServerMessage(message: VapiServerMessage) {
  const maybeCallId = message?.call?.id;
  const timer = logger.startTimer("processVapiServerMessage", {
    callId: maybeCallId || null,
    messageType: message?.type || null,
    status: message?.status || null,
    endedReason: message?.endedReason || null,
  });
  if (!message?.call?.id) {
    timer.success({ ignored: true, reason: "missing_call_id" });
    return { status: "ignored" as const };
  }
  const callId = message.call.id;

  const callLog = await prisma.callLog.findFirst({
    where: { providerCallId: callId },
    include: {
      lead: {
        select: {
          id: true,
          workspaceId: true,
        },
      },
    },
  });

  if (!callLog) {
    timer.success({ status: "unknown_call" });
    return { status: "unknown_call" as const };
  }

  const callLogger = logger.child({
    callId,
    callLogId: callLog.id,
    leadId: callLog.lead.id,
    workspaceId: callLog.lead.workspaceId,
    messageType: message.type,
  });

  switch (message.type) {
    case "status-update":
      await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: mapVapiStatus(message.status),
          metadata: {
            ...(callLog.metadata as Record<string, unknown> | null),
            latestVapiStatus: message.status,
          },
        },
      });
      callLogger.info("processVapiServerMessage.statusUpdated", {
        mappedStatus: mapVapiStatus(message.status),
        rawStatus: message.status || null,
      });
      break;

    case "end-of-call-report":
      const completedCallLog = await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: mapEndedReasonToStatus(message.endedReason),
          transcript: message.artifact?.transcript || undefined,
          recordingUrl: resolveRecordingUrl(message.artifact?.recording),
          endedAt: message.call.endedAt ? new Date(message.call.endedAt) : new Date(),
          metadata: {
            ...(callLog.metadata as Record<string, unknown> | null),
            endedReason: message.endedReason || null,
            artifactMessages: message.artifact?.messages || [],
          },
        },
      });

      await recordLeadTimelineEvent({
        workspaceId: callLog.lead.workspaceId,
        leadId: callLog.lead.id,
        type: "CALL_COMPLETED",
        source: "VAPI",
        summary: `Vapi call completed with status ${mapEndedReasonToStatus(message.endedReason).toLowerCase()}.`,
        callLogId: completedCallLog.id,
        occurredAt: completedCallLog.endedAt || new Date(),
        details: {
          providerCallId: callId,
          endedReason: message.endedReason || null,
          status: completedCallLog.status,
        },
      });

      await enrichVapiAnalysis(
        callLog.id,
        callLog.lead.workspaceId,
        callLog.lead.id,
        callId,
        message
      );
      callLogger.info("processVapiServerMessage.endOfCallStored", {
        status: completedCallLog.status,
        endedReason: message.endedReason || null,
      });
      break;

    default:
      callLogger.debug("processVapiServerMessage.ignoredType");
      break;
  }

  timer.success({ status: "ok" });
  return { status: "ok" as const };
}

async function enrichVapiAnalysis(
  callLogId: string,
  workspaceId: string,
  leadId: string,
  callId: string,
  message: VapiServerMessage
) {
  const timer = logger.startTimer("enrichVapiAnalysis", {
    callLogId,
    workspaceId,
    leadId,
    callId,
    hasInlineAnalysis: Boolean(message.analysis),
  });
  const vapiConfig = await prisma.vapiConfig.findUnique({
    where: { workspaceId },
    select: { apiKey: true },
  });

  if (!vapiConfig?.apiKey) {
    timer.success({ skipped: true, reason: "missing_vapi_api_key" });
    return;
  }

  try {
    const call = message.analysis
      ? {
          analysis: message.analysis,
          artifact: {
            transcript: message.artifact?.transcript,
            recording: message.artifact?.recording,
          },
        }
      : await getVapiCall(vapiConfig.apiKey, callId);
    const structuredData = call?.analysis?.structuredData || {};
    const outcome = deriveOutcome(structuredData, message.endedReason);
    logger.info("enrichVapiAnalysis.analysisResolved", {
      callLogId,
      workspaceId,
      leadId,
      callId,
      outcome,
      endedReason: message.endedReason || null,
      structuredDataKeys: Object.keys(structuredData),
    });

    await prisma.callLog.update({
      where: { id: callLogId },
      data: {
        status: mapEndedReasonToStatus(message.endedReason),
        summary: call?.analysis?.summary || undefined,
        outcome,
        transcript:
          message.artifact?.transcript ||
          call?.artifact?.transcript ||
          undefined,
        recordingUrl:
          resolveRecordingUrl(message.artifact?.recording) ||
          resolveRecordingUrl(call?.artifact?.recording),
        metadata: {
          structuredData,
          successEvaluation: call?.analysis?.successEvaluation || null,
          endedReason: message.endedReason || null,
        },
      },
    });

    await recordLeadTimelineEvent({
      workspaceId,
      leadId,
      type: "CALL_SUMMARIZED",
      source: "VAPI",
      summary: call?.analysis?.summary || "Vapi call analysis completed.",
      callLogId,
      occurredAt: new Date(),
      details: {
        providerCallId: callId,
        outcome,
        structuredData,
      },
    });

    const nextLeadStatus = outcome === "BOOKED" ? null : mapOutcomeToLeadStatus(outcome);
    if (nextLeadStatus) {
      await prisma.lead.update({
        where: { id: leadId },
        data: { status: nextLeadStatus },
      });

      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "LEAD_STATUS_UPDATED",
        source: "VAPI",
        summary: `Lead status updated to ${nextLeadStatus.toLowerCase()} from Vapi call outcome.`,
        callLogId,
        occurredAt: new Date(),
        details: {
          outcome,
          status: nextLeadStatus,
        },
      });
      logger.info("enrichVapiAnalysis.leadStatusUpdated", {
        callLogId,
        leadId,
        workspaceId,
        nextLeadStatus,
        outcome,
      });
    }

    await prisma.leadAutomationState.upsert({
      where: { leadId },
      create: {
        workspaceId,
        leadId,
        status:
          outcome === "BOOKED"
            ? "COMPLETED"
            : outcome === "INTERESTED" || outcome === "CALLBACK_REQUESTED"
              ? "ACTIVE"
              : outcome === "NOT_INTERESTED"
                ? "STOPPED"
                : "ACTIVE",
        lastAiDecision: {
          source: "vapi",
          outcome,
          endedReason: message.endedReason || null,
        },
      },
      update: {
        status:
          outcome === "BOOKED"
            ? "COMPLETED"
            : outcome === "INTERESTED" || outcome === "CALLBACK_REQUESTED"
              ? "ACTIVE"
              : outcome === "NOT_INTERESTED"
                ? "STOPPED"
                : "ACTIVE",
        lastAiDecision: {
          source: "vapi",
          outcome,
          endedReason: message.endedReason || null,
        },
      },
    });

    if (outcome === "BOOKED") {
      const bookingResult = await bookLeadUsingCalendar({
        workspaceId,
        leadId,
        attendeeName:
          typeof structuredData.attendeeName === "string"
            ? structuredData.attendeeName
            : undefined,
        attendeeEmail:
          typeof structuredData.attendeeEmail === "string"
            ? structuredData.attendeeEmail
            : undefined,
        preferredDate:
          typeof structuredData.preferredDate === "string"
            ? structuredData.preferredDate
            : undefined,
        preferredTimeWindow:
          typeof structuredData.preferredTimeWindow === "string"
            ? structuredData.preferredTimeWindow
            : undefined,
        notes:
          typeof structuredData.notes === "string"
            ? structuredData.notes
            : call?.analysis?.summary || undefined,
        source: "VAPI",
      });

      await prisma.callLog.update({
        where: { id: callLogId },
        data: {
          metadata: {
            structuredData,
            successEvaluation: call?.analysis?.successEvaluation || null,
            endedReason: message.endedReason || null,
            bookingResult: bookingResult.success
              ? {
                  bookingId: bookingResult.booking?.id || null,
                  meetingLink: bookingResult.booking?.meetingLink || null,
                  alreadyBooked: bookingResult.alreadyBooked || false,
                }
              : {
                  success: false,
                  reason: bookingResult.reason || "Booking failed",
                },
          },
        },
      });

      if (!bookingResult.success) {
        await prisma.lead.update({
          where: { id: leadId },
          data: { status: "INTERESTED" },
        });

        await prisma.leadAutomationState.update({
          where: { leadId },
          data: { status: "ACTIVE" },
        });
      }

      logger.info("enrichVapiAnalysis.bookingAttemptCompleted", {
        callLogId,
        leadId,
        workspaceId,
        bookingSuccess: bookingResult.success,
        bookingReason: bookingResult.success
          ? bookingResult.alreadyBooked
            ? "already_booked"
            : "created"
          : bookingResult.reason || null,
      });
    }

    await refreshLeadMemory({
      workspaceId,
      leadId,
      mode: "full",
    });
    timer.success({
      outcome,
      refreshedMemory: true,
    });
  } catch (error) {
    timer.fail(error);
  }
}

function mapVapiStatus(status?: string) {
  switch (status) {
    case "ringing":
    case "queued":
    case "scheduled":
      return "RINGING";
    case "in-progress":
    case "forwarding":
      return "IN_PROGRESS";
    case "ended":
      return "COMPLETED";
    default:
      return "INITIATED";
  }
}

function mapEndedReasonToStatus(endedReason?: string) {
  if (!endedReason) return "COMPLETED";
  if (endedReason === "customer-did-not-answer" || endedReason === "customer-busy") {
    return "NO_ANSWER";
  }
  if (endedReason.includes("error") || endedReason.includes("failed")) {
    return "FAILED";
  }
  return "COMPLETED";
}

function deriveOutcome(structuredData: Record<string, unknown>, endedReason?: string) {
  const rawOutcome = typeof structuredData.outcome === "string" ? structuredData.outcome : "";
  const normalized = rawOutcome.toUpperCase();

  if (
    [
      "BOOKED",
      "INTERESTED",
      "NOT_INTERESTED",
      "CALLBACK_REQUESTED",
      "VOICEMAIL",
    ].includes(normalized)
  ) {
    return normalized as
      | "BOOKED"
      | "INTERESTED"
      | "NOT_INTERESTED"
      | "CALLBACK_REQUESTED"
      | "VOICEMAIL";
  }

  if (endedReason === "voicemail") return "VOICEMAIL";
  if (endedReason === "customer-did-not-answer") return "CALLBACK_REQUESTED";

  return null;
}

function mapOutcomeToLeadStatus(outcome: string | null) {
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

function resolveRecordingUrl(recording: Record<string, unknown> | undefined) {
  if (!recording) return null;

  if (typeof recording.url === "string") return recording.url;
  if (typeof recording.stereoUrl === "string") return recording.stereoUrl;

  const mono = recording.mono as Record<string, unknown> | undefined;
  if (mono && typeof mono.url === "string") {
    return mono.url;
  }

  return null;
}
