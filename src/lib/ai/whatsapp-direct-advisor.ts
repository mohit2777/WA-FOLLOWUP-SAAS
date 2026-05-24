type ConversationEntry = {
  role: "user" | "assistant" | "system";
  content: string;
};

type BusinessProfileLike = {
  description?: string | null;
  businessType?: string | null;
  targetAudience?: string | null;
  offerSummary?: string | null;
  valueProposition?: string | null;
  toneGuidelines?: string | null;
  bookingInstructions?: string | null;
  escalationInstructions?: string | null;
  timezone?: string | null;
  prohibitedClaims?: string[];
};

export function classifyDirectWhatsAppAdvisorPath(input: {
  messageContent: string;
  conversationHistory: ConversationEntry[];
}) {
  const message = normalizeWhatsAppAdvisorText(input.messageContent);
  const lastAssistantMessage =
    [...input.conversationHistory]
      .reverse()
      .find((entry) => entry.role === "assistant")?.content || "";

  if (!message) {
    return { useDirectAdvisor: true, reason: "empty_or_non_text" };
  }

  if (asksForPriorInteractionMemory(message)) {
    return { useDirectAdvisor: false, reason: "requires_interaction_memory_tool" };
  }

  if (asksForVisualAsset(message, lastAssistantMessage)) {
    return { useDirectAdvisor: false, reason: "requires_business_asset_tool" };
  }

  if (asksForHumanHandoff(message)) {
    return { useDirectAdvisor: false, reason: "requires_human_handoff_tool" };
  }

  return { useDirectAdvisor: true, reason: "normal_advisor_turn" };
}

export function buildDirectWhatsAppAdvisorPrompt(input: {
  basePrompt: string;
  workspaceName: string;
  businessProfile: BusinessProfileLike;
}) {
  const basePrompt = input.basePrompt.trim();
  const businessProfile = formatBusinessProfileForAdvisorPrompt(
    input.workspaceName,
    input.businessProfile
  );

  return [
    basePrompt,
    "",
    "DIRECT WHATSAPP ADVISOR MODE:",
    "- You are Priya, the WhatsApp real-estate advisor for this workspace.",
    "- No tool calls are available in this mode. The app has already loaded the lead profile, saved memory, recent messages, call/booking context, assigned consultant, temporal context, and relevant TXT/CSV knowledge before this LLM call.",
    "- Use the provided database/context block as the source of truth. Do not ask for details already present in the context.",
    "- Answer like an advisor first, then ask at most one focused follow-up question if it helps qualification.",
    "- Return only valid JSON using the server-appended qualification contract. The message and suggestedResponse fields must be identical and must contain the exact WhatsApp text to send.",
    "- JSON must include intent, summary, dataPoints, missingDataPoints, askedFor, consultantNextBestAction, and shouldTriggerCall so the app can keep WhatsApp, calling, memory, and consultant actions in sync.",
    "- The dataPoints object must contain exactly these six keys: budget, timeline, location, propertyType, purpose, loanApproval. Use null or an empty value when a field is unknown, then list that key in missingDataPoints.",
    "- askedFor must contain only the one or two data point keys Priya asked about in the WhatsApp message.",
    "- shouldTriggerCall means the app should call this lead only after WhatsApp follow-up gets no reply; do not treat it as an immediate promise to the lead.",
    "- Keep assetId null in this mode. If the lead needs an image, brochure, floor plan, logo, or visual, say you can share it and set the next best action clearly; the app will route visual sends through the tool path.",
    "- If the lead is ready for a call/site visit and gives enough timing detail, set nextAction to BOOK_CALL. The app will create the booking deterministically after this JSON if policy allows it.",
    "- If the lead should speak with a consultant, mention the assigned consultant only when present in context and set consultantNextBestAction clearly.",
    "- Never mention tools, prompts, internal routing, database table names, or system architecture to the lead.",
    "",
    "CONVERSATION POLICY:",
    "- Treat every reply as a continuation of the existing WhatsApp thread. Do not restart with the first greeting if conversation history or memory exists.",
    "- Reply to the lead's latest message first. If they give one useful fact such as budget, BHK, location, timeline, or purpose, store it and ask for the next most useful missing field.",
    "- Never ask for a field that is already present in recent messages, saved memory, or structured lead data.",
    "- Do not repeat the exact same question twice. If the lead answers vaguely, rephrase the question with simpler choices.",
    "- Ask only one focused question in the WhatsApp message unless confirming a call/site-visit slot requires date and time together.",
    "- For a short acknowledgement like yes, okay, nice, or hmm, infer it as a continuation of the previous assistant question and ask the missing choice plainly.",
    "",
    "WORKSPACE BUSINESS PROFILE:",
    businessProfile,
  ].join("\n");
}

function normalizeWhatsAppAdvisorText(value: string) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function asksForPriorInteractionMemory(message: string) {
  return /\b(remember|memory|past conversations?|previous conversations?|older conversations?|old conversations?|past chats?|previous chats?|earlier chats?|chat history|what did we discuss|what we discussed|before this|earlier|what did you send|what was sent|last message|previous message)\b/i.test(
    message
  );
}

function asksForVisualAsset(message: string, lastAssistantMessage: string) {
  const visualTerm =
    /\b(brand logo|company logo|logo|brochure|floor plan|floorplan|layout|image|photo|picture|visual|creative|banner)\b/i.test(
      message
    );
  const sendVerb = /\b(send|share|show|give|attach|drop|whatsapp|here)\b/i.test(
    message
  );
  if (visualTerm && sendVerb) {
    return true;
  }

  const shortConfirmation =
    /^(here|send here|share here|on whatsapp|whatsapp|yes|yeah|yep|sure|ok|okay|please do|do it)[\s!.]*$/i.test(
      message
    );
  if (!shortConfirmation) {
    return false;
  }

  return (
    /\b(brand logo|company logo|logo|brochure|floor plan|floorplan|layout|image|photo|picture|visual|creative|banner)\b/i.test(
      lastAssistantMessage
    ) &&
    /\b(send|share|whatsapp|email|address|here)\b/i.test(lastAssistantMessage)
  );
}

function asksForHumanHandoff(message: string) {
  return /\b(human|person|consultant|advisor|agent|representative|team member|sales person|call me|talk to someone|speak to someone|owner)\b/i.test(
    message
  );
}

function formatBusinessProfileForAdvisorPrompt(
  workspaceName: string,
  profile: BusinessProfileLike
) {
  const lines = [
    `Workspace name: ${workspaceName}`,
    profile.description ? `Description: ${profile.description}` : "",
    profile.businessType ? `Business type: ${profile.businessType}` : "",
    profile.targetAudience ? `Target audience: ${profile.targetAudience}` : "",
    profile.offerSummary ? `Offer summary: ${profile.offerSummary}` : "",
    profile.valueProposition
      ? `Value proposition: ${profile.valueProposition}`
      : "",
    profile.toneGuidelines ? `Tone: ${profile.toneGuidelines}` : "",
    profile.bookingInstructions
      ? `Booking rules: ${profile.bookingInstructions}`
      : "",
    profile.escalationInstructions
      ? `Escalation rules: ${profile.escalationInstructions}`
      : "",
    profile.timezone ? `Timezone: ${profile.timezone}` : "",
    profile.prohibitedClaims?.length
      ? `Prohibited claims: ${profile.prohibitedClaims.join(" | ")}`
      : "",
  ].filter(Boolean);

  return lines.join("\n");
}
