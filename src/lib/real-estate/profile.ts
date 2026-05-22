import {
  REAL_ESTATE_LEAD_TYPES,
  REAL_ESTATE_PROFILE_METADATA_KEY,
  REAL_ESTATE_PURPOSES,
  REAL_ESTATE_SITE_VISIT_INTEREST,
  REAL_ESTATE_TIMELINES,
  type RealEstateLeadProfile,
  type RealEstateLeadType,
  type RealEstatePurpose,
  type RealEstateSiteVisitInterest,
  type RealEstateTimeline,
} from "./types";

const MINIMUM_QUALIFICATION_FIELDS = [
  "leadTypeOrPurpose",
  "budget",
  "preferredLocations",
  "propertyTypeOrConfiguration",
  "timeline",
  "financing",
] as const;

type MinimumQualificationField = (typeof MINIMUM_QUALIFICATION_FIELDS)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function cleanNumber(value: unknown) {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function cleanScore(value: unknown) {
  const parsed = cleanNumber(value);
  if (parsed === undefined) {
    return undefined;
  }

  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function cleanStringList(value: unknown) {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const cleaned = Array.from(
    new Set(
      value
        .map((entry) => cleanString(entry))
        .filter((entry): entry is string => Boolean(entry))
    )
  );

  return cleaned.length > 0 ? cleaned : undefined;
}

function cleanEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T
): T[number] | undefined {
  const normalized = cleanString(value)?.toUpperCase();
  if (!normalized) {
    return undefined;
  }

  return (allowed as readonly string[]).includes(normalized)
    ? (normalized as T[number])
    : undefined;
}

export function normalizeRealEstateProfile(
  input: unknown
): RealEstateLeadProfile {
  if (!isRecord(input)) {
    return {};
  }

  const profile: RealEstateLeadProfile = {};
  const leadType = cleanEnum(input.leadType, REAL_ESTATE_LEAD_TYPES);
  const purpose = cleanEnum(input.purpose, REAL_ESTATE_PURPOSES);
  const timeline = cleanEnum(input.timeline, REAL_ESTATE_TIMELINES);
  const siteVisitInterest = cleanEnum(
    input.siteVisitInterest,
    REAL_ESTATE_SITE_VISIT_INTEREST
  );

  if (leadType) profile.leadType = leadType as RealEstateLeadType;
  if (purpose) profile.purpose = purpose as RealEstatePurpose;
  if (timeline) profile.timeline = timeline as RealEstateTimeline;
  if (siteVisitInterest) {
    profile.siteVisitInterest =
      siteVisitInterest as RealEstateSiteVisitInterest;
  }

  const stringFields = [
    "propertyType",
    "configuration",
    "budgetCurrency",
    "financing",
    "decisionMaker",
    "preferredCallbackTime",
    "preferredLanguage",
    "nextBestAction",
    "assignedAgentId",
    "sourceCampaign",
    "lastQualificationUpdatedAt",
  ] as const;

  for (const field of stringFields) {
    const cleaned = cleanString(input[field]);
    if (cleaned) {
      profile[field] = cleaned;
    }
  }

  const budgetMin = cleanNumber(input.budgetMin);
  const budgetMax = cleanNumber(input.budgetMax);
  const urgencyScore = cleanScore(input.urgencyScore);
  const fitScore = cleanScore(input.fitScore);

  if (budgetMin !== undefined) profile.budgetMin = budgetMin;
  if (budgetMax !== undefined) profile.budgetMax = budgetMax;
  if (urgencyScore !== undefined) profile.urgencyScore = urgencyScore;
  if (fitScore !== undefined) profile.fitScore = fitScore;

  const preferredLocations = cleanStringList(input.preferredLocations);
  const projectInterest = cleanStringList(input.projectInterest);
  const objections = cleanStringList(input.objections);

  if (preferredLocations) profile.preferredLocations = preferredLocations;
  if (projectInterest) profile.projectInterest = projectInterest;
  if (objections) profile.objections = objections;

  return profile;
}

export function getRealEstateProfile(
  metadata: unknown
): RealEstateLeadProfile {
  if (!isRecord(metadata)) {
    return {};
  }

  return normalizeRealEstateProfile(
    metadata[REAL_ESTATE_PROFILE_METADATA_KEY]
  );
}

export function mergeRealEstateProfile(
  metadata: unknown,
  patch: Partial<RealEstateLeadProfile>
): Record<string, unknown> {
  const base = isRecord(metadata) ? { ...metadata } : {};
  const currentProfile = getRealEstateProfile(base);
  const nextProfile = normalizeRealEstateProfile({
    ...currentProfile,
    ...patch,
  });

  return {
    ...base,
    [REAL_ESTATE_PROFILE_METADATA_KEY]: nextProfile,
  };
}

export function getRealEstateMissingFields(
  profile: RealEstateLeadProfile
): MinimumQualificationField[] {
  const missing: MinimumQualificationField[] = [];

  if (!profile.leadType && !profile.purpose) {
    missing.push("leadTypeOrPurpose");
  }

  if (profile.budgetMin === undefined && profile.budgetMax === undefined) {
    missing.push("budget");
  }

  if (!profile.preferredLocations || profile.preferredLocations.length === 0) {
    missing.push("preferredLocations");
  }

  if (!profile.propertyType && !profile.configuration) {
    missing.push("propertyTypeOrConfiguration");
  }

  if (!profile.timeline) {
    missing.push("timeline");
  }

  if (!profile.financing) {
    missing.push("financing");
  }

  return missing;
}

export function hasMinimumRealEstateQualification(
  profile: RealEstateLeadProfile
) {
  return getRealEstateMissingFields(profile).length === 0;
}
