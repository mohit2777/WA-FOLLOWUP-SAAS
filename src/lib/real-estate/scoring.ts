import type {
  RealEstateLeadProfile,
  RealEstateScoreBand,
} from "./types";

function hasText(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasKnownBudget(profile: RealEstateLeadProfile) {
  return profile.budgetMin !== undefined || profile.budgetMax !== undefined;
}

function hasKnownLocation(profile: RealEstateLeadProfile) {
  return Boolean(profile.preferredLocations?.length);
}

function hasKnownPropertyNeed(profile: RealEstateLeadProfile) {
  return hasText(profile.propertyType) || hasText(profile.configuration);
}

function hasNearTermTimeline(profile: RealEstateLeadProfile) {
  return profile.timeline === "IMMEDIATE" || profile.timeline === "THIS_MONTH";
}

function hasSiteVisitOrCallInterest(profile: RealEstateLeadProfile) {
  return (
    profile.siteVisitInterest === "YES" ||
    hasText(profile.preferredCallbackTime)
  );
}

function hasReadyFinancing(profile: RealEstateLeadProfile) {
  const financing = profile.financing?.trim().toUpperCase();
  return financing === "CASH" || financing === "LOAN_PRE_APPROVED";
}

function scoreBand(score: number): RealEstateScoreBand {
  if (score >= 80) return "HOT";
  if (score >= 60) return "QUALIFIED";
  if (score >= 40) return "NURTURE";
  return "LOW";
}

function clampScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function calculateRealEstateLeadScore(input: {
  profile: RealEstateLeadProfile;
  askedPriceOrAssetQuestion?: boolean;
  daysSinceLastInteraction?: number;
  explicitlyNotInterested?: boolean;
}): { score: number; reasons: string[]; band: RealEstateScoreBand } {
  if (input.explicitlyNotInterested) {
    return {
      score: 0,
      reasons: ["Lead explicitly said they are not interested."],
      band: "LOW",
    };
  }

  let score = 0;
  const reasons: string[] = [];
  const { profile } = input;

  if (hasKnownBudget(profile)) {
    score += 20;
    reasons.push("Budget is captured.");
  }

  if (hasKnownLocation(profile)) {
    score += 15;
    reasons.push("Preferred location is captured.");
  }

  if (hasKnownPropertyNeed(profile)) {
    score += 15;
    reasons.push("Property type or configuration is captured.");
  }

  if (hasNearTermTimeline(profile)) {
    score += 20;
    reasons.push("Timeline is within 30 days.");
  }

  if (hasSiteVisitOrCallInterest(profile)) {
    score += 20;
    reasons.push("Lead showed call or site-visit intent.");
  }

  if (hasReadyFinancing(profile)) {
    score += 10;
    reasons.push("Financing appears ready.");
  }

  if (input.askedPriceOrAssetQuestion) {
    score += 10;
    reasons.push("Lead asked about price, payment, project details, or assets.");
  }

  if (profile.timeline === "BROWSING") {
    score -= 20;
    reasons.push("Lead is only browsing.");
  }

  if ((input.daysSinceLastInteraction || 0) >= 2) {
    score -= 15;
    reasons.push("Lead has been unresponsive for 48+ hours.");
  }

  const normalizedScore = clampScore(score);

  return {
    score: normalizedScore,
    reasons,
    band: scoreBand(normalizedScore),
  };
}
