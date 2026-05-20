import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { bookLeadUsingCalendar } from "@/lib/services/pipeline";
import { getVapiCall } from "@/lib/vapi";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { evaluateAndApplyLeadRouting } from "@/lib/services/lead-routing";

const logger = createLogger({ component: "vapiEvents" });

export type VapiServerMessage = {
  type: string;
  status?: string;
  endedReason?: string;
  transcript?: string;
  transcriptType?: string;
  role?: string;
  timestamp?: string | number;
  startedAt?: string;
  endedAt?: string;
  recordingUrl?: string;
  stereoRecordingUrl?: string;
  durationSeconds?: number;
  durationMs?: number;
  analysis?: {
    summary?: string;
    structuredData?: Record<string, unknown>;
    successEvaluation?: unknown;
  };
  call?: {
    id?: string;
    startedAt?: string;
    endedAt?: string;
    durationSeconds?: number;
    durationMs?: number;
    metadata?: Record<string, string>;
  };
  artifact?: {
    transcript?: unknown;
    messages?: unknown;
    recording?: unknown;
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
  const callLogMetadata = asRecord(callLog.metadata) || {};

  if (isTranscriptMessage(message)) {
    const transcriptFragment = resolveTranscriptEventLine(message);
    if (!transcriptFragment) {
      callLogger.debug("processVapiServerMessage.transcriptIgnored", {
        reason: "empty_transcript",
      });
      timer.success({ status: "ok", transcriptIgnored: true });
      return { status: "ok" as const };
    }

    await prisma.callLog.update({
      where: { id: callLog.id },
      data: {
        transcript: appendTranscriptFragment(
          callLog.transcript,
          transcriptFragment
        ),
        metadata: {
          ...callLogMetadata,
          latestTranscriptAt: new Date().toISOString(),
          latestTranscriptRole: message.role || null,
        },
      },
    });
    callLogger.debug("processVapiServerMessage.transcriptStored", {
      transcriptType: message.transcriptType || null,
      role: message.role || null,
    });
    timer.success({ status: "ok", transcriptStored: true });
    return { status: "ok" as const };
  }

  switch (message.type) {
    case "status-update":
      await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: mapVapiStatus(message.status),
          metadata: {
            ...callLogMetadata,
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
      const transcript = resolveMessageTranscript(message);
      const recordingUrl = resolveMessageRecordingUrl(message);
      const persistedRecordingUrl =
        recordingUrl || readString(callLogMetadata, "recordingUrl");
      const endedAt = resolveEndedAt(message) || new Date();
      const duration = resolveCallDurationSeconds(message);
      const completedCallLog = await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: mapEndedReasonToStatus(message.endedReason),
          transcript: transcript || undefined,
          recordingUrl: persistedRecordingUrl || undefined,
          duration: duration ?? undefined,
          endedAt,
          metadata: {
            ...callLogMetadata,
            endedReason: message.endedReason || null,
            artifactMessages: resolveArtifactMessages(message),
            recordingUrl: persistedRecordingUrl,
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
            transcript: message.artifact?.transcript || message.transcript,
            recording: message.artifact?.recording || message.recordingUrl,
          },
        }
      : await getVapiCall(vapiConfig.apiKey, callId);
    const structuredData = call?.analysis?.structuredData || {};
    const outcome = deriveOutcome(structuredData, message.endedReason);
    const currentCallLog = await prisma.callLog.findUnique({
      where: { id: callLogId },
      select: { metadata: true },
    });
    const currentMetadata = asRecord(currentCallLog?.metadata) || {};
    const transcript =
      resolveMessageTranscript(message) ||
      resolveTranscriptText(call?.artifact?.transcript);
    const recordingUrl =
      resolveMessageRecordingUrl(message) ||
      resolveRecordingUrl(call?.artifact?.recording);
    const persistedRecordingUrl =
      recordingUrl || readString(currentMetadata, "recordingUrl");
    const duration = resolveCallDurationSeconds(message);
    const artifactMessages = resolveArtifactMessages(message);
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
        transcript: transcript || undefined,
        recordingUrl: persistedRecordingUrl || undefined,
        duration: duration ?? undefined,
        metadata: {
          ...currentMetadata,
          structuredData,
          successEvaluation: call?.analysis?.successEvaluation || null,
          endedReason: message.endedReason || null,
          artifactMessages:
            artifactMessages.length > 0
              ? artifactMessages
              : currentMetadata.artifactMessages || [],
          recordingUrl: persistedRecordingUrl,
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
            ...(await readCallLogMetadata(callLogId)),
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
    await evaluateAndApplyLeadRouting({
      workspaceId,
      leadId,
      trigger: "AI_CALL_COMPLETED",
      reason: "vapi_end_of_call_report",
    }).catch((routingError) => {
      logger.warn("enrichVapiAnalysis.deterministicRoutingFailed", {
        workspaceId,
        leadId,
        callLogId,
        error: routingError,
      });
    });
    timer.success({
      outcome,
      refreshedMemory: true,
    });
  } catch (error) {
    timer.fail(error);
    throw error;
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

async function readCallLogMetadata(callLogId: string) {
  const callLog = await prisma.callLog.findUnique({
    where: { id: callLogId },
    select: { metadata: true },
  });

  return asRecord(callLog?.metadata) || {};
}

function isTranscriptMessage(message: VapiServerMessage) {
  return (
    message.type === "transcript" ||
    Boolean(message.type?.startsWith("transcript["))
  );
}

function resolveTranscriptEventLine(message: VapiServerMessage) {
  const transcript = resolveTranscriptText(message.transcript);
  if (!transcript) {
    return null;
  }

  const role =
    typeof message.role === "string" && message.role.trim()
      ? message.role.trim()
      : "speaker";

  return `${role}: ${transcript}`;
}

function appendTranscriptFragment(
  existingTranscript: string | null,
  transcriptFragment: string
) {
  const existing = existingTranscript?.trim() || "";
  const fragment = transcriptFragment.trim();
  if (!existing) {
    return fragment;
  }

  if (existing.includes(fragment)) {
    return existing;
  }

  return `${existing}\n${fragment}`;
}

function resolveMessageTranscript(message: VapiServerMessage) {
  return (
    resolveTranscriptText(message.artifact?.transcript) ||
    resolveTranscriptText(message.transcript)
  );
}

function resolveTranscriptText(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null;
  }

  if (!Array.isArray(value)) {
    return null;
  }

  const lines = value
    .map((entry) => {
      if (typeof entry === "string") {
        return entry.trim();
      }

      const record = asRecord(entry);
      if (!record) {
        return "";
      }

      const content =
        readString(record, "message") ||
        readString(record, "content") ||
        readString(record, "transcript") ||
        "";
      if (!content) {
        return "";
      }

      const role = readString(record, "role");
      return role ? `${role}: ${content}` : content;
    })
    .filter(Boolean);

  return lines.length > 0 ? lines.join("\n") : null;
}

function resolveArtifactMessages(message: VapiServerMessage) {
  return Array.isArray(message.artifact?.messages)
    ? message.artifact.messages
    : [];
}

function resolveMessageRecordingUrl(message: VapiServerMessage) {
  return (
    resolveRecordingUrl(message.recordingUrl) ||
    resolveRecordingUrl(message.stereoRecordingUrl) ||
    resolveRecordingUrl(message.artifact?.recording)
  );
}

function resolveRecordingUrl(recording: unknown): string | null {
  if (typeof recording === "string") {
    return recording.trim() || null;
  }

  const record = asRecord(recording);
  if (!record) {
    return null;
  }

  const direct =
    readString(record, "url") ||
    readString(record, "recordingUrl") ||
    readString(record, "stereoUrl") ||
    readString(record, "stereoRecordingUrl") ||
    readString(record, "monoUrl") ||
    readString(record, "mp3Url") ||
    readString(record, "wavUrl");
  if (direct) {
    return direct;
  }

  for (const nestedKey of ["mono", "stereo", "recording"]) {
    const nestedUrl: string | null = resolveRecordingUrl(record[nestedKey]);
    if (nestedUrl) {
      return nestedUrl;
    }
  }

  return null;
}

function resolveEndedAt(message: VapiServerMessage) {
  const value = message.call?.endedAt || message.endedAt;
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function resolveCallDurationSeconds(message: VapiServerMessage) {
  const explicit =
    message.durationSeconds ??
    message.call?.durationSeconds ??
    (typeof message.durationMs === "number"
      ? message.durationMs / 1000
      : undefined) ??
    (typeof message.call?.durationMs === "number"
      ? message.call.durationMs / 1000
      : undefined);

  if (typeof explicit === "number" && Number.isFinite(explicit)) {
    return Math.max(0, Math.round(explicit));
  }

  const startedAt = message.call?.startedAt || message.startedAt;
  const endedAt = message.call?.endedAt || message.endedAt;
  if (!startedAt || !endedAt) {
    return null;
  }

  const startedTime = new Date(startedAt).getTime();
  const endedTime = new Date(endedAt).getTime();
  if (!Number.isFinite(startedTime) || !Number.isFinite(endedTime)) {
    return null;
  }

  return Math.max(0, Math.round((endedTime - startedTime) / 1000));
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
