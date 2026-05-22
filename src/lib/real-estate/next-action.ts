import { getRealEstateMissingFields } from "./profile";
import type {
  RealEstateActionPriority,
  RealEstateLeadProfile,
} from "./types";

function normalize(value: string | null | undefined) {
  return value?.trim().toUpperCase() || "";
}

function action(
  value: string,
  priority: RealEstateActionPriority,
  reason: string
) {
  return { action: value, priority, reason };
}

export function recommendRealEstateNextAction(input: {
  profile: RealEstateLeadProfile;
  score: number;
  hasFutureBooking?: boolean;
  lastCallOutcome?: string | null;
  automationStatus?: string | null;
}): { action: string; priority: RealEstateActionPriority; reason: string } {
  const automationStatus = normalize(input.automationStatus);
  const lastCallOutcome = normalize(input.lastCallOutcome);

  if (input.hasFutureBooking) {
    return action(
      "Prepare for site visit/call",
      "HIGH",
      "Lead already has a future booking."
    );
  }

  if (automationStatus.includes("HANDOFF")) {
    return action(
      "Human handoff required",
      "HIGH",
      "Automation status indicates the lead needs a human."
    );
  }

  if (lastCallOutcome === "VOICEMAIL" || lastCallOutcome === "NO_ANSWER") {
    return action(
      "Send WhatsApp callback follow-up",
      "MEDIUM",
      "Last AI call did not reach the lead."
    );
  }

  if (input.score >= 80) {
    return action(
      "Call now / book site visit",
      "HIGH",
      "Lead is hot and does not yet have a future booking."
    );
  }

  if (input.profile.siteVisitInterest === "YES") {
    return action(
      "Confirm site visit slot",
      "HIGH",
      "Lead has shown site-visit intent."
    );
  }

  const missing = getRealEstateMissingFields(input.profile);

  if (missing.includes("budget")) {
    return action(
      "Ask budget range",
      "MEDIUM",
      "Budget is missing from the real-estate profile."
    );
  }

  if (missing.includes("preferredLocations")) {
    return action(
      "Ask preferred location",
      "MEDIUM",
      "Preferred location is missing from the real-estate profile."
    );
  }

  if (missing.includes("propertyTypeOrConfiguration")) {
    return action(
      "Ask property type/configuration",
      "MEDIUM",
      "Property type or configuration is missing."
    );
  }

  if (missing.includes("timeline")) {
    return action(
      "Ask purchase/rental timeline",
      "MEDIUM",
      "Timeline is missing from the real-estate profile."
    );
  }

  if (missing.includes("financing")) {
    return action(
      "Ask loan approval/financing status",
      "MEDIUM",
      "Loan approval or financing status is missing."
    );
  }

  if (input.score >= 60) {
    return action(
      "Ask for call or site visit",
      "MEDIUM",
      "Lead is qualified but not booked."
    );
  }

  return action(
    "Continue nurture",
    "LOW",
    "Lead is not hot yet; keep the next step light."
  );
}
