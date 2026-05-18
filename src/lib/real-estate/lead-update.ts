import type { QualificationResult } from "@/lib/ai/qualify";
import {
  getRealEstateProfile,
  mergeRealEstateProfile,
  normalizeRealEstateProfile,
} from "./profile";
import { calculateRealEstateLeadScore } from "./scoring";
import { askedRealEstatePriceOrAssetQuestion, hasRealEstateIntent } from "./signals";
import { recommendRealEstateNextAction } from "./next-action";
import type { RealEstateLeadProfile, RealEstateScoreBand } from "./types";

export type RealEstateLeadUpdate = {
  metadata: Record<string, unknown>;
  score: number;
  realEstateApplied: boolean;
  realEstateProfile: RealEstateLeadProfile;
  realEstateScoreBand: RealEstateScoreBand | null;
  realEstateScoreReasons: string[];
  realEstateNextAction: {
    action: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
    reason: string;
  } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasProfileFields(profile: RealEstateLeadProfile) {
  return Object.keys(profile).length > 0;
}

function mergeGenericExtractedInfo(
  metadata: unknown,
  extractedInfo: QualificationResult["extractedInfo"]
) {
  const base = isRecord(metadata) ? { ...metadata } : {};

  for (const [key, value] of Object.entries(extractedInfo || {})) {
    if (Array.isArray(value)) {
      const cleaned = value.map((entry) => String(entry).trim()).filter(Boolean);
      if (cleaned.length > 0) {
        base[key] = cleaned;
      }
    } else if (typeof value === "string" && value.trim()) {
      base[key] = value.trim();
    }
  }

  return base;
}

export function buildRealEstateLeadUpdate(input: {
  existingMetadata: unknown;
  qualification: QualificationResult;
  latestMessage: string;
  nowIso: string;
  hasFutureBooking?: boolean;
  lastCallOutcome?: string | null;
  automationStatus?: string | null;
}): RealEstateLeadUpdate {
  const metadataWithGenericInfo = mergeGenericExtractedInfo(
    input.existingMetadata,
    input.qualification.extractedInfo
  );
  const existingProfile = getRealEstateProfile(input.existingMetadata);
  const patch = normalizeRealEstateProfile(
    input.qualification.realEstateProfilePatch || {}
  );
  const shouldApplyRealEstate =
    hasProfileFields(existingProfile) ||
    hasProfileFields(patch) ||
    hasRealEstateIntent(input.latestMessage);

  if (!shouldApplyRealEstate) {
    return {
      metadata: metadataWithGenericInfo,
      score: input.qualification.score,
      realEstateApplied: false,
      realEstateProfile: existingProfile,
      realEstateScoreBand: null,
      realEstateScoreReasons: [],
      realEstateNextAction: null,
    };
  }

  const mergedProfile = normalizeRealEstateProfile({
    ...existingProfile,
    ...patch,
  });
  const scoreResult = calculateRealEstateLeadScore({
    profile: mergedProfile,
    askedPriceOrAssetQuestion:
      askedRealEstatePriceOrAssetQuestion(input.latestMessage) ||
      Boolean(input.qualification.assetId),
    explicitlyNotInterested: input.qualification.status === "NOT_INTERESTED",
  });
  const nextAction = recommendRealEstateNextAction({
    profile: mergedProfile,
    score: scoreResult.score,
    hasFutureBooking: input.hasFutureBooking,
    lastCallOutcome: input.lastCallOutcome,
    automationStatus: input.automationStatus,
  });
  const profileWithAction = normalizeRealEstateProfile({
    ...mergedProfile,
    nextBestAction: nextAction.action,
    lastQualificationUpdatedAt: input.nowIso,
  });

  return {
    metadata: mergeRealEstateProfile(metadataWithGenericInfo, profileWithAction),
    score: scoreResult.score,
    realEstateApplied: true,
    realEstateProfile: profileWithAction,
    realEstateScoreBand: scoreResult.band,
    realEstateScoreReasons: scoreResult.reasons,
    realEstateNextAction: nextAction,
  };
}
