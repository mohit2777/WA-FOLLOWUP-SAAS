import type { WorkspaceBusinessProfile } from "@/lib/workspace-profile";

export function buildWorkspacePromptTemplateValues(input: {
  workspaceName: string;
  businessProfile: WorkspaceBusinessProfile;
}) {
  const timezone = input.businessProfile.timezone || "UTC";
  const now = new Date();

  return {
    workspace_name: input.workspaceName,
    business_description: input.businessProfile.description || "",
    business_type: input.businessProfile.businessType || "",
    target_audience: input.businessProfile.targetAudience || "",
    offer_summary: input.businessProfile.offerSummary || "",
    value_proposition: input.businessProfile.valueProposition || "",
    tone_guidelines: input.businessProfile.toneGuidelines || "",
    booking_instructions: input.businessProfile.bookingInstructions || "",
    escalation_instructions:
      input.businessProfile.escalationInstructions || "",
    prohibited_claims:
      input.businessProfile.prohibitedClaims.join(" | ") || "",
    supported_languages:
      input.businessProfile.supportedLanguages.join(", ") || "",
    workspace_timezone: timezone,
    current_date: formatDate(now, timezone),
    current_datetime: formatDateTime(now, timezone),
  };
}

export function renderPromptTemplate(
  template: string,
  values: Record<string, string>
) {
  return template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (match, key) => {
    const value = values[key];
    return value !== undefined ? value : match;
  });
}

function formatDateTime(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
