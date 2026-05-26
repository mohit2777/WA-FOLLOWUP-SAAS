import type { QualificationResult } from "@/lib/ai/qualify";
import {
  buildStructuredQualificationFields,
  type RealEstateDataPointKey,
} from "@/lib/real-estate/qualification-contract";

export const PRIYA_STATUS_SIGNALS = [
  "NEW",
  "QUALIFYING",
  "INTERESTED",
  "QUALIFIED",
  "NOT_INTERESTED",
  "HANDOFF_NEEDED",
  "UNKNOWN",
] as const;

export const PRIYA_TOOL_REQUEST_TYPES = [
  "LOOKUP_LEAD_CONTEXT",
  "LOOKUP_KNOWLEDGE",
  "SEND_IMAGE",
  "HUMAN_HANDOFF",
  "NONE",
] as const;

export type PriyaStatusSignal = (typeof PRIYA_STATUS_SIGNALS)[number];
export type PriyaToolRequestType = (typeof PRIYA_TOOL_REQUEST_TYPES)[number];

export type PriyaCollectedData = {
  budget: string | null;
  timeline: string | null;
  location: string | null;
  propertyType: string | null;
  purpose: string | null;
  loanApproval: string | null;
  otherPreferences: string[];
};

export type PriyaToolRequest = {
  type: PriyaToolRequestType;
  query: string | null;
  imageUrl: string | null;
  assetId: string | null;
  caption: string | null;
  reason: string | null;
};

export type PriyaWhatsAppAgentOutput = {
  reply: string;
  collectedData: PriyaCollectedData;
  leadSummary: string;
  scoreSignal: number | null;
  statusSignal: PriyaStatusSignal;
  handoffRequested: boolean;
  confidence: number;
  toolRequests: PriyaToolRequest[];
};

export const PRIYA_WHATSAPP_JSON_RESPONSE_CONTRACT = `DIRECT PRIYA WHATSAPP JSON CONTRACT:
Return only valid JSON. Do not include markdown, code fences, explanations, or text before/after the JSON object.

The "reply" field is the exact WhatsApp text the app will send to the lead. Every other field is internal app input.

RESPONSE FORMAT:
{
  "reply": "<exact lead-facing WhatsApp message>",
  "collectedData": {
    "budget": "<budget or null>",
    "timeline": "<timeline or null>",
    "location": "<preferred area/city/project location or null>",
    "propertyType": "<BHK/property type/configuration or null>",
    "purpose": "<buy/invest/rent/sell/property management/self use or null>",
    "loanApproval": "<cash/home loan/pre-approved/unknown details or null>",
    "otherPreferences": ["<short preference strings>"]
  },
  "leadSummary": "<short current summary of what the lead wants>",
  "scoreSignal": <0-100 advisory interest signal or null>,
  "statusSignal": "NEW" | "QUALIFYING" | "INTERESTED" | "QUALIFIED" | "NOT_INTERESTED" | "HANDOFF_NEEDED" | "UNKNOWN",
  "handoffRequested": <true only when human help is explicitly needed>,
  "confidence": <0.0-1.0>,
  "toolRequests": [
    {
      "type": "LOOKUP_LEAD_CONTEXT" | "LOOKUP_KNOWLEDGE" | "SEND_IMAGE" | "HUMAN_HANDOFF",
      "query": "<optional lookup/search query or null>",
      "assetId": "<optional known workspace asset id or null>",
      "imageUrl": "<optional image url or null>",
      "caption": "<optional image caption or null>",
      "reason": "<short reason or null>"
    }
  ]
}

OWNERSHIP RULES:
- Priya owns the reply wording and what she understood from the lead.
- Priya does not schedule AI calls.
- Priya does not enroll follow-up sequences.
- Priya does not directly update durable lead status.
- Priya does not directly update durable lead score.
- Priya does not finalize bookings.
- Priya does not assign consultants.
- Priya does not trigger CRM sync.
- scoreSignal and statusSignal are advisory only. The app computes durable score and status.
- Use toolRequests only to ask the app for narrow verified actions.`;

const DATA_POINT_KEYS: Array<keyof PriyaCollectedData> = [
  "budget",
  "timeline",
  "location",
  "propertyType",
  "purpose",
  "loanApproval",
];

export function normalizePriyaWhatsAppAgentOutput(
  value: unknown,
  fallbackReply = "Thanks, I have noted that. Could you share one more detail so I can guide you properly?"
): PriyaWhatsAppAgentOutput {
  const record = asRecord(value);
  const reply =
    readString(record.reply) ||
    readString(record.message) ||
    readString(record.suggestedResponse) ||
    fallbackReply;
  const collectedData = normalizeCollectedData(record.collectedData);

  return {
    reply,
    collectedData,
    leadSummary:
      readString(record.leadSummary) ||
      readString(record.summary) ||
      buildFallbackLeadSummary(collectedData),
    scoreSignal: normalizeScoreSignal(record.scoreSignal ?? record.score),
    statusSignal: normalizeStatusSignal(record.statusSignal ?? record.status),
    handoffRequested: Boolean(
      record.handoffRequested || record.humanHandoff || record.requiresHuman
    ),
    confidence: normalizeConfidence(record.confidence),
    toolRequests: normalizeToolRequests(record.toolRequests ?? record.toolRequest),
  };
}

export function looksLikePriyaWhatsAppAgentOutput(value: unknown) {
  const record = asRecord(value);
  return Boolean(
    readString(record.reply) ||
      record.collectedData ||
      record.leadSummary ||
      record.scoreSignal !== undefined ||
      record.statusSignal !== undefined ||
      record.toolRequests ||
      record.toolRequest
  );
}

export function priyaOutputToQualificationResult(
  priyaOutput: PriyaWhatsAppAgentOutput
): QualificationResult {
  const legacyStatus = mapPriyaStatusSignalToQualificationStatus(
    priyaOutput.statusSignal
  );
  const nextAction = mapPriyaOutputToNextAction(priyaOutput);
  const extractedInfo = {
    budget: priyaOutput.collectedData.budget || undefined,
    timeline: priyaOutput.collectedData.timeline || undefined,
    needs: buildNeedsFromCollectedData(priyaOutput.collectedData),
  };
  const dataPoints = {
    budget: priyaOutput.collectedData.budget,
    timeline: priyaOutput.collectedData.timeline,
    location: priyaOutput.collectedData.location,
    propertyType: priyaOutput.collectedData.propertyType,
    purpose: priyaOutput.collectedData.purpose,
    loanApproval: priyaOutput.collectedData.loanApproval,
  };
  const missingDataPoints = Object.entries(dataPoints)
    .filter(([, value]) => !value)
    .map(([key]) => key as RealEstateDataPointKey);
  const source = {
    intent:
      priyaOutput.statusSignal === "NOT_INTERESTED"
        ? "NOT_INTERESTED"
        : "UNKNOWN",
    summary: priyaOutput.leadSummary,
    dataPoints,
    missingDataPoints,
    askedFor: [] as RealEstateDataPointKey[],
    consultantNextBestAction: priyaOutput.handoffRequested
      ? "Human handoff requested by Priya signal."
      : "Continue app-owned qualification and routing.",
  };
  const structuredFields = buildStructuredQualificationFields({
    source,
    message: priyaOutput.reply,
    status: legacyStatus,
    nextAction,
    reasoning: "Normalized from the simplified Priya WhatsApp contract.",
    extractedInfo,
  });

  return {
    score: priyaOutput.scoreSignal ?? 50,
    status: legacyStatus,
    reasoning: "Normalized from the simplified Priya WhatsApp contract.",
    extractedInfo,
    nextAction,
    ...structuredFields,
    message: priyaOutput.reply,
    suggestedResponse: priyaOutput.reply,
    assetId: firstImageToolRequest(priyaOutput)?.assetId || null,
    assetCaption: firstImageToolRequest(priyaOutput)?.caption || null,
    priyaToolRequests: priyaOutput.toolRequests,
    priyaHandoffRequested: priyaOutput.handoffRequested,
    priyaConfidence: priyaOutput.confidence,
  };
}

export function mapPriyaStatusSignalToQualificationStatus(
  statusSignal: PriyaStatusSignal
): QualificationResult["status"] {
  switch (statusSignal) {
    case "QUALIFIED":
      return "QUALIFIED";
    case "INTERESTED":
      return "INTERESTED";
    case "NOT_INTERESTED":
      return "NOT_INTERESTED";
    default:
      return "NEEDS_MORE_INFO";
  }
}

function normalizeCollectedData(value: unknown): PriyaCollectedData {
  const record = asRecord(value);
  return {
    budget: readString(record.budget),
    timeline: readString(record.timeline),
    location: readString(record.location),
    propertyType: readString(record.propertyType),
    purpose: readString(record.purpose),
    loanApproval: readString(record.loanApproval),
    otherPreferences: Array.isArray(record.otherPreferences)
      ? record.otherPreferences.map(String).map((item) => item.trim()).filter(Boolean)
      : [],
  };
}

function normalizeToolRequests(value: unknown): PriyaToolRequest[] {
  const rawRequests = Array.isArray(value) ? value : value ? [value] : [];
  return rawRequests
    .map((item) => {
      const record = asRecord(item);
      const type = normalizeToolRequestType(record.type);
      return {
        type,
        query: readString(record.query),
        imageUrl: readString(record.imageUrl),
        assetId: readString(record.assetId),
        caption: readString(record.caption),
        reason: readString(record.reason),
      };
    })
    .filter((request) => request.type !== "NONE");
}

function normalizeToolRequestType(value: unknown): PriyaToolRequestType {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "LOOKUP_DATABASE") return "LOOKUP_LEAD_CONTEXT";
  if (normalized === "LOOKUP_LEAD_CONTEXT") return "LOOKUP_LEAD_CONTEXT";
  if (normalized === "LOOKUP_KNOWLEDGE") return "LOOKUP_KNOWLEDGE";
  if (normalized === "SEND_IMAGE") return "SEND_IMAGE";
  if (normalized === "HUMAN_HANDOFF") return "HUMAN_HANDOFF";
  return "NONE";
}

function normalizeStatusSignal(value: unknown): PriyaStatusSignal {
  const normalized = String(value || "").trim().toUpperCase();
  if ((PRIYA_STATUS_SIGNALS as readonly string[]).includes(normalized)) {
    return normalized as PriyaStatusSignal;
  }
  if (normalized === "NEEDS_MORE_INFO") return "QUALIFYING";
  return "UNKNOWN";
}

function normalizeScoreSignal(value: unknown) {
  const score = Number(value);
  if (!Number.isFinite(score)) return null;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeConfidence(value: unknown) {
  const confidence = Number(value);
  if (!Number.isFinite(confidence)) return 0;
  return Math.max(0, Math.min(1, confidence));
}

function mapPriyaOutputToNextAction(
  priyaOutput: PriyaWhatsAppAgentOutput
): QualificationResult["nextAction"] {
  if (priyaOutput.handoffRequested) return "FOLLOW_UP";
  if (priyaOutput.statusSignal === "NOT_INTERESTED") return "DISQUALIFY";
  if (
    priyaOutput.toolRequests.some((request) => request.type === "HUMAN_HANDOFF")
  ) {
    return "FOLLOW_UP";
  }
  return "ASK_MORE";
}

function buildNeedsFromCollectedData(data: PriyaCollectedData) {
  return DATA_POINT_KEYS.map((key) => data[key])
    .filter((value): value is string => Boolean(value))
    .concat(data.otherPreferences);
}

function firstImageToolRequest(output: PriyaWhatsAppAgentOutput) {
  return output.toolRequests.find((request) => request.type === "SEND_IMAGE");
}

function buildFallbackLeadSummary(data: PriyaCollectedData) {
  const known = DATA_POINT_KEYS.map((key) => data[key]).filter(Boolean);
  return known.length > 0
    ? `Lead shared: ${known.join(", ")}.`
    : "Lead is still being qualified.";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
