import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import {
  applyVoiceCallOutcome,
  type VoiceCallStatusObservation,
  type VoiceCallOutcome,
} from "@/lib/services/ai-call-outcome-policy";

const logger = createLogger({ component: "bolnaEvents" });

export type BolnaServerMessage = Record<string, unknown>;

const FINAL_BOLNA_STATUSES = new Set([
  "completed",
  "call-disconnected",
  "disconnected",
  "failed",
  "busy",
  "no-answer",
  "no_answer",
  "cancelled",
  "canceled",
  "stopped",
  "error",
]);

export async function processBolnaServerMessage(message: BolnaServerMessage) {
  const providerCallId = readBolnaCallId(message);
  const rawStatus = readString(message, [
    "status",
    "call_status",
    "callStatus",
    "execution_status",
  ]);
  const timer = logger.startTimer("processBolnaServerMessage", {
    providerCallId: providerCallId || null,
    status: rawStatus || null,
  });

  if (!providerCallId) {
    timer.success({ ignored: true, reason: "missing_call_id" });
    return { status: "ignored" as const };
  }

  const callLog = await prisma.callLog.findFirst({
    where: { providerCallId },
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

  const currentMetadata = asRecord(callLog.metadata);
  const mappedStatus = mapBolnaStatus(rawStatus);
  const normalizedStatus = normalizeStatus(rawStatus);
  const isFinal = FINAL_BOLNA_STATUSES.has(normalizedStatus);
  const transcript = readTranscript(message);
  const summary = readString(message, ["summary", "call_summary"]) || undefined;
  const recordingUrl = readRecordingUrl(message);
  const duration = readDurationSeconds(message);
  const endedAt = isFinal ? readDate(message, ["ended_at", "endedAt", "updated_at", "updatedAt"]) || new Date() : undefined;
  const extractedData = readRecord(message, ["extracted_data", "extractedData", "analysis"]);
  const outcome = deriveBolnaOutcome(extractedData, rawStatus);

  if (!isFinal) {
    await prisma.callLog.update({
      where: { id: callLog.id },
      data: {
        status: mappedStatus as any,
        summary: summary || undefined,
        transcript: transcript || undefined,
        recordingUrl: recordingUrl || undefined,
        duration: duration ?? undefined,
        metadata: {
          ...currentMetadata,
          latestBolnaStatus: rawStatus || null,
          bolnaPayload: message,
          extractedData,
          recordingUrl: recordingUrl || currentMetadata.recordingUrl || null,
        } as any,
      },
    });
    timer.success({ status: "ok", final: false });
    return { status: "ok" as const };
  }

  const result = await applyVoiceCallOutcome({
    workspaceId: callLog.lead.workspaceId,
    leadId: callLog.lead.id,
    callLogId: callLog.id,
    provider: "BOLNA",
    providerCallId,
    source: "BOLNA_WEBHOOK",
    statusObservation: mappedStatus,
    outcomeObservation: outcome,
    summary: summary || null,
    transcript,
    recordingUrl,
    durationSeconds: duration,
    endedAt: endedAt || new Date(),
    bookingRequested: outcome === "BOOKED",
    bookingRequest:
      outcome === "BOOKED"
        ? buildBolnaBookingRequest(extractedData, summary)
        : null,
    sourceEvents: [
      {
        status: rawStatus || null,
        normalizedStatus,
      },
    ],
    providerPayload: message,
    metadataPatch: {
      latestBolnaStatus: rawStatus || null,
      bolnaPayload: message,
      extractedData,
      recordingUrl: recordingUrl || currentMetadata.recordingUrl || null,
    },
    refreshMode: "light",
    routingReason: "bolna_final_status",
  });

  timer.success({ status: "ok", final: true, outcome, appDecision: result.appDecision });
  return { status: "ok" as const };
}

export function readBolnaCallId(message: BolnaServerMessage) {
  return (
    readString(message, [
      "id",
      "execution_id",
      "executionId",
      "call_id",
      "callId",
      "conversation_id",
    ]) || null
  );
}

function mapBolnaStatus(status?: string): VoiceCallStatusObservation {
  const normalized = normalizeStatus(status);
  if (normalized === "queued" || normalized === "scheduled" || normalized === "initiated") {
    return "INITIATED";
  }
  if (normalized === "ringing") {
    return "RINGING";
  }
  if (normalized === "in-progress" || normalized === "in_progress" || normalized === "active") {
    return "IN_PROGRESS";
  }
  if (normalized === "no-answer" || normalized === "no_answer" || normalized === "busy") {
    return "NO_ANSWER";
  }
  if (normalized === "failed" || normalized === "error" || normalized === "cancelled" || normalized === "canceled") {
    return "FAILED";
  }
  if (normalized === "completed" || normalized === "call-disconnected" || normalized === "disconnected" || normalized === "stopped") {
    return "COMPLETED";
  }
  return "IN_PROGRESS";
}

function deriveBolnaOutcome(
  extractedData: Record<string, unknown>,
  status?: string
): VoiceCallOutcome {
  const rawOutcome =
    readString(extractedData, ["outcome", "callOutcome", "lead_outcome"]) ||
    readString(extractedData, ["disposition", "lead_status"]);
  const normalizedOutcome = rawOutcome.toUpperCase().replace(/[\s-]+/g, "_");

  if (
    [
      "BOOKED",
      "INTERESTED",
      "NOT_INTERESTED",
      "CALLBACK_REQUESTED",
      "VOICEMAIL",
      "NO_ANSWER",
    ].includes(normalizedOutcome)
  ) {
    return normalizedOutcome as VoiceCallOutcome;
  }

  if (readBoolean(extractedData, ["bookingScheduled", "booked", "meeting_booked"])) {
    return "BOOKED";
  }
  if (readBoolean(extractedData, ["callbackRequested", "callback_requested"])) {
    return "CALLBACK_REQUESTED";
  }
  if (readBoolean(extractedData, ["notInterested", "not_interested"])) {
    return "NOT_INTERESTED";
  }
  if (readBoolean(extractedData, ["interested", "user_interested"])) {
    return "INTERESTED";
  }

  const normalizedStatus = normalizeStatus(status);
  if (normalizedStatus === "no-answer" || normalizedStatus === "no_answer" || normalizedStatus === "busy") {
    return "NO_ANSWER";
  }

  return "UNRESOLVED";
}

function buildBolnaBookingRequest(
  extractedData: Record<string, unknown>,
  summary?: string
) {
  return {
    attendeeName:
      readString(extractedData, ["attendeeName", "attendee_name", "name"]) ||
      undefined,
    attendeeEmail:
      readString(extractedData, ["attendeeEmail", "attendee_email", "email"]) ||
      undefined,
    preferredDate:
      readString(extractedData, [
        "preferredDate",
        "preferred_date",
        "bookingDate",
        "booking_date",
      ]) || undefined,
    preferredTimeWindow:
      readString(extractedData, [
        "preferredTimeWindow",
        "preferred_time_window",
        "timeWindow",
        "time_window",
      ]) || undefined,
    preferredTime:
      readString(extractedData, [
        "preferredTime",
        "preferred_time",
        "bookingTime",
        "booking_time",
      ]) || undefined,
    notes: summary || undefined,
  };
}

function readTranscript(message: Record<string, unknown>) {
  const direct = readString(message, ["transcript", "transcription"]);
  if (direct) {
    return direct;
  }

  const turns = readUnknown(message, ["conversation", "messages", "transcript_messages"]);
  if (!Array.isArray(turns)) {
    return undefined;
  }

  return turns
    .map((turn) => {
      const record = asRecord(turn);
      const role = readString(record, ["role", "speaker"]) || "speaker";
      const content = readString(record, ["content", "text", "message"]);
      return content ? `${role}: ${content}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

function readRecordingUrl(message: Record<string, unknown>) {
  const direct = readString(message, [
    "recording_url",
    "recordingUrl",
    "recording",
  ]);
  if (direct) {
    return direct;
  }

  const telephony = readRecord(message, ["telephony_data", "telephonyData"]);
  return readString(telephony, ["recording_url", "recordingUrl", "recording"]);
}

function readDurationSeconds(message: Record<string, unknown>) {
  const value = readUnknown(message, [
    "conversation_duration",
    "duration",
    "durationSeconds",
  ]);
  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    return Math.max(0, Math.round(numeric));
  }

  const telephony = readRecord(message, ["telephony_data", "telephonyData"]);
  const telephonyDuration = Number(readUnknown(telephony, ["duration", "durationSeconds"]));
  return Number.isFinite(telephonyDuration)
    ? Math.max(0, Math.round(telephonyDuration))
    : undefined;
}

function readDate(message: Record<string, unknown>, keys: string[]) {
  const value = readString(message, keys);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readRecord(message: Record<string, unknown>, keys: string[]) {
  const value = readUnknown(message, keys);
  return asRecord(value);
}

function readString(message: Record<string, unknown>, keys: string[]) {
  const value = readUnknown(message, keys);
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return "";
}

function readBoolean(message: Record<string, unknown>, keys: string[]) {
  const value = readUnknown(message, keys);
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }
  return false;
}

function readUnknown(message: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    if (key in message) {
      return message[key];
    }
  }
  return undefined;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function normalizeStatus(status?: string) {
  return String(status || "").trim().toLowerCase();
}
