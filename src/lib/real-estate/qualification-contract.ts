import type { RealEstateLeadProfile, RealEstateTimeline } from "./types";

export const REAL_ESTATE_QUALIFICATION_METADATA_KEY =
  "realEstateQualification" as const;

export const REAL_ESTATE_DATA_POINT_KEYS = [
  "budget",
  "timeline",
  "location",
  "propertyType",
  "purpose",
  "loanApproval",
] as const;

export const REAL_ESTATE_INTENTS = [
  "BUY",
  "RENT",
  "INVEST",
  "SELL",
  "PROPERTY_MANAGEMENT",
  "BOOK_CALL",
  "SITE_VISIT",
  "ASK_PROJECT_DETAILS",
  "NOT_INTERESTED",
  "UNKNOWN",
] as const;

export type RealEstateDataPointKey =
  (typeof REAL_ESTATE_DATA_POINT_KEYS)[number];

export type RealEstateQualificationIntent =
  (typeof REAL_ESTATE_INTENTS)[number];

export type RealEstateQualificationDataPoints = Record<
  RealEstateDataPointKey,
  string | null
>;

export type StructuredQualificationFields = {
  message: string;
  intent: RealEstateQualificationIntent;
  summary: string;
  dataPoints: RealEstateQualificationDataPoints;
  missingDataPoints: RealEstateDataPointKey[];
  askedFor: RealEstateDataPointKey[];
  consultantNextBestAction: string;
  shouldTriggerCall: boolean;
};

type StructuredQualificationInput = {
  source?: Record<string, unknown> | null;
  message: string;
  status: string;
  nextAction: string;
  reasoning?: string | null;
  extractedInfo?: {
    budget?: string;
    timeline?: string;
    needs?: string[];
    objections?: string[];
  };
  realEstateProfilePatch?: RealEstateLeadProfile;
};

export function buildStructuredQualificationFields(
  input: StructuredQualificationInput
): StructuredQualificationFields {
  const dataPoints = normalizeRealEstateDataPoints(input.source?.dataPoints, {
    ...dataPointsFromExtractedInfo(input.extractedInfo),
    ...buildRealEstateDataPointsFromProfile(input.realEstateProfilePatch || {}),
  });
  const missingDataPoints = normalizeDataPointKeys(
    input.source?.missingDataPoints,
    getMissingRealEstateDataPoints(dataPoints)
  );
  const askedFor = normalizeDataPointKeys(input.source?.askedFor, []);
  const intent = normalizeRealEstateIntent(
    input.source?.intent,
    input.status,
    input.nextAction,
    input.extractedInfo
  );
  const consultantNextBestAction =
    readCleanString(input.source?.consultantNextBestAction) ||
    buildDefaultConsultantNextBestAction({
      status: input.status,
      nextAction: input.nextAction,
      missingDataPoints,
    });

  return {
    message: input.message,
    intent,
    summary:
      readCleanString(input.source?.summary) ||
      buildDefaultSummary(input.reasoning, dataPoints, missingDataPoints),
    dataPoints,
    missingDataPoints,
    askedFor,
    consultantNextBestAction,
    shouldTriggerCall:
      typeof input.source?.shouldTriggerCall === "boolean"
        ? input.source.shouldTriggerCall
        : shouldTriggerCallAfterNoReply({
            status: input.status,
            nextAction: input.nextAction,
            missingDataPoints,
          }),
  };
}

export function normalizeRealEstateDataPoints(
  value: unknown,
  defaults: Partial<RealEstateQualificationDataPoints> = {}
): RealEstateQualificationDataPoints {
  const record = isRecord(value) ? value : {};
  return REAL_ESTATE_DATA_POINT_KEYS.reduce((acc, key) => {
    acc[key] = readCleanString(record[key]) || defaults[key] || null;
    return acc;
  }, {} as RealEstateQualificationDataPoints);
}

export function buildRealEstateDataPointsFromProfile(
  profile: RealEstateLeadProfile
): RealEstateQualificationDataPoints {
  return normalizeRealEstateDataPoints(null, {
    budget: formatBudgetDataPoint(profile),
    timeline: profile.timeline || null,
    location: profile.preferredLocations?.length
      ? profile.preferredLocations.join(", ")
      : null,
    propertyType:
      [profile.configuration, profile.propertyType].filter(Boolean).join(" / ") ||
      null,
    purpose: profile.purpose || profile.leadType || null,
    loanApproval: profile.financing || null,
  });
}

export function getMissingRealEstateDataPoints(
  dataPoints: RealEstateQualificationDataPoints
): RealEstateDataPointKey[] {
  return REAL_ESTATE_DATA_POINT_KEYS.filter((key) => !dataPoints[key]);
}

export function normalizeRealEstateIntent(
  value: unknown,
  status = "",
  nextAction = "",
  extractedInfo?: { needs?: string[] }
): RealEstateQualificationIntent {
  const normalized = readCleanString(value)?.toUpperCase();
  if (
    normalized &&
    (REAL_ESTATE_INTENTS as readonly string[]).includes(normalized)
  ) {
    return normalized as RealEstateQualificationIntent;
  }

  const signal = [
    status,
    nextAction,
    ...(extractedInfo?.needs || []),
  ]
    .join(" ")
    .toLowerCase();

  if (status === "NOT_INTERESTED" || signal.includes("not interested")) {
    return "NOT_INTERESTED";
  }
  if (nextAction === "BOOK_CALL" || signal.includes("call")) {
    return "BOOK_CALL";
  }
  if (signal.includes("site visit") || signal.includes("visit")) {
    return "SITE_VISIT";
  }
  if (signal.includes("management")) {
    return "PROPERTY_MANAGEMENT";
  }
  if (signal.includes("rent") || signal.includes("lease")) {
    return "RENT";
  }
  if (signal.includes("invest")) {
    return "INVEST";
  }
  if (signal.includes("sell")) {
    return "SELL";
  }
  if (signal.includes("project") || signal.includes("price")) {
    return "ASK_PROJECT_DETAILS";
  }
  if (signal.includes("buy") || signal.includes("property")) {
    return "BUY";
  }
  return "UNKNOWN";
}

export function profilePatchFromStructuredDataPoints(
  dataPoints: RealEstateQualificationDataPoints
): Partial<RealEstateLeadProfile> {
  const patch: Partial<RealEstateLeadProfile> = {};
  const parsedBudget = parseBudgetDataPoint(dataPoints.budget);
  if (parsedBudget.budgetMin !== undefined) {
    patch.budgetMin = parsedBudget.budgetMin;
  }
  if (parsedBudget.budgetMax !== undefined) {
    patch.budgetMax = parsedBudget.budgetMax;
  }
  if (parsedBudget.budgetCurrency) {
    patch.budgetCurrency = parsedBudget.budgetCurrency;
  }

  const timeline = normalizeTimeline(dataPoints.timeline);
  if (timeline) {
    patch.timeline = timeline;
  }

  const locations = splitListDataPoint(dataPoints.location);
  if (locations.length > 0) {
    patch.preferredLocations = locations;
  }

  const propertyType = readCleanString(dataPoints.propertyType);
  if (propertyType) {
    if (/\b\d+\s*bhk\b/i.test(propertyType)) {
      patch.configuration = propertyType;
    } else {
      patch.propertyType = propertyType;
    }
  }

  const purpose = readCleanString(dataPoints.purpose)?.toLowerCase();
  if (purpose) {
    if (purpose.includes("invest")) {
      patch.leadType = "INVESTOR";
      patch.purpose = "INVESTMENT";
    } else if (purpose.includes("rent") || purpose.includes("lease")) {
      patch.leadType = "TENANT";
      patch.purpose = purpose.includes("lease") ? "LEASE" : "RENTAL";
    } else if (purpose.includes("sell")) {
      patch.leadType = "SELLER";
      patch.purpose = "SELL";
    } else if (purpose.includes("management")) {
      patch.leadType = "LANDLORD";
      patch.purpose = "PROPERTY_MANAGEMENT";
    } else if (purpose.includes("buy") || purpose.includes("self")) {
      patch.leadType = "BUYER";
      patch.purpose = "SELF_USE";
    }
  }

  const loanApproval = readCleanString(dataPoints.loanApproval);
  if (loanApproval) {
    patch.financing = normalizeFinancingValue(loanApproval);
  }

  return patch;
}

function dataPointsFromExtractedInfo(
  extractedInfo: StructuredQualificationInput["extractedInfo"]
): Partial<RealEstateQualificationDataPoints> {
  return {
    budget: extractedInfo?.budget || null,
    timeline: extractedInfo?.timeline || null,
  };
}

function normalizeDataPointKeys(
  value: unknown,
  fallback: RealEstateDataPointKey[]
) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const allowed = new Set<string>(REAL_ESTATE_DATA_POINT_KEYS);
  const normalized = value
    .map((entry) => String(entry).trim())
    .filter((entry): entry is RealEstateDataPointKey => allowed.has(entry));

  return normalized.length > 0 ? Array.from(new Set(normalized)) : fallback;
}

function shouldTriggerCallAfterNoReply(input: {
  status: string;
  nextAction: string;
  missingDataPoints: RealEstateDataPointKey[];
}) {
  if (input.status === "NOT_INTERESTED" || input.nextAction === "DISQUALIFY") {
    return false;
  }
  return input.nextAction === "BOOK_CALL" || input.missingDataPoints.length > 0;
}

function buildDefaultConsultantNextBestAction(input: {
  status: string;
  nextAction: string;
  missingDataPoints: RealEstateDataPointKey[];
}) {
  if (input.status === "NOT_INTERESTED" || input.nextAction === "DISQUALIFY") {
    return "Do not call. Keep the record updated unless the lead re-engages.";
  }
  if (input.nextAction === "BOOK_CALL") {
    return "Call the lead and confirm the preferred call or site-visit slot.";
  }
  if (input.missingDataPoints.length > 0) {
    return `Collect missing fields: ${input.missingDataPoints.join(", ")}.`;
  }
  return "Review the summary and continue with a light WhatsApp follow-up.";
}

function buildDefaultSummary(
  reasoning: string | null | undefined,
  dataPoints: RealEstateQualificationDataPoints,
  missingDataPoints: RealEstateDataPointKey[]
) {
  const known = REAL_ESTATE_DATA_POINT_KEYS.filter((key) => dataPoints[key]);
  const base = readCleanString(reasoning) || "Lead turn processed.";
  return `${base} Known: ${known.join(", ") || "none"}. Missing: ${
    missingDataPoints.join(", ") || "none"
  }.`;
}

function formatBudgetDataPoint(profile: RealEstateLeadProfile) {
  if (profile.budgetMin === undefined && profile.budgetMax === undefined) {
    return null;
  }
  const currency = profile.budgetCurrency || "INR";
  if (profile.budgetMin !== undefined && profile.budgetMax !== undefined) {
    return `${currency} ${profile.budgetMin}-${profile.budgetMax}`;
  }
  if (profile.budgetMin !== undefined) {
    return `${currency} ${profile.budgetMin}+`;
  }
  return `${currency} up to ${profile.budgetMax}`;
}

function parseBudgetDataPoint(value: string | null) {
  const text = readCleanString(value);
  if (!text) {
    return {};
  }

  const multiplier = detectBudgetMultiplier(text);
  const numbers = Array.from(text.replace(/,/g, "").matchAll(/\d+(?:\.\d+)?/g))
    .map((match) => Number(match[0]))
    .filter((number) => Number.isFinite(number) && number > 0)
    .map((number) => Math.round(number * multiplier));

  if (numbers.length === 0) {
    return {};
  }

  const budgetCurrency = /\b(usd|dollar|\$)\b/i.test(text) ? "USD" : "INR";
  if (numbers.length === 1) {
    return { budgetMax: numbers[0], budgetCurrency };
  }

  return {
    budgetMin: Math.min(numbers[0], numbers[1]),
    budgetMax: Math.max(numbers[0], numbers[1]),
    budgetCurrency,
  };
}

function detectBudgetMultiplier(text: string) {
  if (/\b(cr|crore|crores)\b/i.test(text)) {
    return 10_000_000;
  }
  if (/\b(l|lac|lakh|lakhs)\b/i.test(text)) {
    return 100_000;
  }
  return 1;
}

function normalizeTimeline(value: string | null): RealEstateTimeline | null {
  const text = readCleanString(value)?.toLowerCase();
  if (!text) {
    return null;
  }
  if (/immediate|now|asap|urgent/.test(text)) return "IMMEDIATE";
  if (/this\s*month|30\s*days/.test(text)) return "THIS_MONTH";
  if (/1\s*-?\s*3|one\s*to\s*three|quarter/.test(text)) {
    return "ONE_TO_THREE_MONTHS";
  }
  if (/3\s*-?\s*6|three\s*to\s*six/.test(text)) {
    return "THREE_TO_SIX_MONTHS";
  }
  if (/6\+|six\s*plus|later|next\s*year/.test(text)) {
    return "SIX_PLUS_MONTHS";
  }
  if (/browsing|exploring|just\s*looking/.test(text)) return "BROWSING";
  return null;
}

function splitListDataPoint(value: string | null) {
  return Array.from(
    new Set(
      String(value || "")
        .split(/[,|/]/)
        .map((entry) => entry.trim())
        .filter(Boolean)
    )
  );
}

function normalizeFinancingValue(value: string) {
  const text = value.toLowerCase();
  if (text.includes("cash") || text.includes("self funded")) {
    return "CASH";
  }
  if (text.includes("pre") && text.includes("approved")) {
    return "LOAN_PRE_APPROVED";
  }
  if (text.includes("loan")) {
    return "HOME_LOAN_REQUIRED";
  }
  return value;
}

function readCleanString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
