export const REAL_ESTATE_PROFILE_METADATA_KEY = "realEstateProfile" as const;
export const LEAD_SOURCE_METADATA_KEY = "leadSource" as const;

export const REAL_ESTATE_LEAD_TYPES = [
  "BUYER",
  "INVESTOR",
  "TENANT",
  "SELLER",
  "LANDLORD",
  "UNKNOWN",
] as const;

export const REAL_ESTATE_PURPOSES = [
  "SELF_USE",
  "INVESTMENT",
  "RENTAL",
  "SELL",
  "LEASE",
  "PROPERTY_MANAGEMENT",
  "UNKNOWN",
] as const;

export const REAL_ESTATE_TIMELINES = [
  "IMMEDIATE",
  "THIS_MONTH",
  "ONE_TO_THREE_MONTHS",
  "THREE_TO_SIX_MONTHS",
  "SIX_PLUS_MONTHS",
  "BROWSING",
  "UNKNOWN",
] as const;

export const REAL_ESTATE_SITE_VISIT_INTEREST = [
  "YES",
  "NO",
  "MAYBE",
  "UNKNOWN",
] as const;

export type RealEstateLeadType = (typeof REAL_ESTATE_LEAD_TYPES)[number];
export type RealEstatePurpose = (typeof REAL_ESTATE_PURPOSES)[number];
export type RealEstateTimeline = (typeof REAL_ESTATE_TIMELINES)[number];
export type RealEstateSiteVisitInterest =
  (typeof REAL_ESTATE_SITE_VISIT_INTEREST)[number];

export type RealEstateLeadProfile = {
  leadType?: RealEstateLeadType;
  purpose?: RealEstatePurpose;
  propertyType?: string;
  configuration?: string;
  budgetMin?: number;
  budgetMax?: number;
  budgetCurrency?: string;
  preferredLocations?: string[];
  projectInterest?: string[];
  timeline?: RealEstateTimeline;
  financing?: string;
  decisionMaker?: string;
  siteVisitInterest?: RealEstateSiteVisitInterest;
  preferredCallbackTime?: string;
  preferredLanguage?: string;
  objections?: string[];
  urgencyScore?: number;
  fitScore?: number;
  nextBestAction?: string;
  assignedAgentId?: string;
  sourceCampaign?: string;
  lastQualificationUpdatedAt?: string;
};

export type RealEstateLeadSource = {
  provider?: "facebook" | "website" | "whatsapp" | "portal" | "manual" | "api";
  campaign?: string;
  adId?: string;
  formId?: string;
  rawPayloadId?: string;
};

export type RealEstateScoreBand = "HOT" | "QUALIFIED" | "NURTURE" | "LOW";
export type RealEstateActionPriority = "HIGH" | "MEDIUM" | "LOW";
