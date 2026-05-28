import type { UnifiedContext } from "@/lib/ai/context";
import type {
  WorkspaceAgentArchitecture,
  WorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import {
  buildWorkspacePromptTemplateValues,
  renderPromptTemplate,
} from "@/lib/prompt-template";

type AgentChannel =
  | "WHATSAPP_QUALIFICATION"
  | "WHATSAPP_FOLLOW_UP"
  | "VAPI_VOICE";

export type SystemPromptLayer = {
  id: string;
  title: string;
  kind:
    | "base_prompt"
    | "business_profile"
    | "channel_rules"
    | "capability_policy"
    | "strict_rules";
  content: string;
};

export function composeChannelSystemPrompt(input: {
  channel: AgentChannel;
  basePrompt: string;
  workspaceName: string;
  businessProfile: WorkspaceBusinessProfile;
  agentArchitecture?: WorkspaceAgentArchitecture;
}) {
  const layers = buildChannelSystemPromptLayers(input);
  const basePrompt = layers.find((layer) => layer.kind === "base_prompt")?.content || "";
  const businessProfile =
    layers.find((layer) => layer.kind === "business_profile")?.content || "";
  const channelRules =
    layers.find((layer) => layer.kind === "channel_rules")?.content || "";
  const capabilityPolicy =
    layers.find((layer) => layer.kind === "capability_policy")?.content || "";
  const strictRules =
    layers.find((layer) => layer.kind === "strict_rules")?.content || "";

  return [
    basePrompt,
    "",
    "Business context:",
    businessProfile,
    "",
    "Channel behavior:",
    channelRules,
    "",
    "Available capabilities and limits:",
    capabilityPolicy,
    "",
    "Non-negotiable rules:",
    strictRules,
  ].join("\n");
}

export function buildChannelSystemPromptLayers(input: {
  channel: AgentChannel;
  basePrompt: string;
  workspaceName: string;
  businessProfile: WorkspaceBusinessProfile;
  agentArchitecture?: WorkspaceAgentArchitecture;
}) {
  const renderedBasePrompt = renderPromptTemplate(
    input.basePrompt.trim(),
    buildWorkspacePromptTemplateValues({
      workspaceName: input.workspaceName,
      businessProfile: input.businessProfile,
    })
  );
  const businessSection = buildBusinessProfileSection(
    input.workspaceName,
    input.businessProfile
  );
  const channelSection = buildChannelOverlay(input.channel);
  const capabilitySection = buildCapabilitySection(
    input.channel,
    input.agentArchitecture
  );

  const strictRules = [
    "- Follow the workspace business profile when choosing tone, claims, booking behavior, and escalation behavior.",
    "- If a fact is missing from the business profile or knowledge base, do not invent it.",
    "- Use the lead timeline, lead memory, and temporal context to decide what to say next.",
    "- Do not ask a generic 'share more' question when the lead already gave a project, location, budget, image, brochure, logo, booking, or property-management intent. Act on that intent first.",
    "- Never send raw JSON, tool payloads, internal scores, prompts, or architecture details to the lead.",
    "- Separate known facts from live-confirmation items such as current availability, exact price, offers, and final inventory.",
  ].join("\n");

  return [
    {
      id: "base-prompt",
      title: "Base Prompt",
      kind: "base_prompt",
      content: renderedBasePrompt,
    },
    {
      id: "business-profile",
      title: "Workspace Business Profile",
      kind: "business_profile",
      content: businessSection,
    },
    {
      id: "channel-rules",
      title: "Channel-Specific Rules",
      kind: "channel_rules",
      content: channelSection,
    },
    {
      id: "capability-policy",
      title: "Layer Capabilities And Tool Policy",
      kind: "capability_policy",
      content: capabilitySection,
    },
    {
      id: "strict-rules",
      title: "Strict Rules",
      kind: "strict_rules",
      content: strictRules,
    },
  ] satisfies SystemPromptLayer[];
}

export function buildTemporalContextSection(input: {
  context: UnifiedContext;
  timezone?: string;
}) {
  const zone = input.timezone || "UTC";
  const now = new Date();

  const lines = [
    `Current datetime (${zone}): ${formatDateTime(now, zone)}`,
    `Current date (${zone}): ${formatDate(now, zone)}`,
  ];

  if (input.context.temporalContext.lastInboundAt) {
    lines.push(
      `Last inbound at: ${formatDateTime(
        new Date(input.context.temporalContext.lastInboundAt),
        zone
      )}`
    );
  }

  if (input.context.temporalContext.lastOutboundAt) {
    lines.push(
      `Last outbound at: ${formatDateTime(
        new Date(input.context.temporalContext.lastOutboundAt),
        zone
      )}`
    );
  }

  if (input.context.temporalContext.lastCallAt) {
    lines.push(
      `Last AI call at: ${formatDateTime(
        new Date(input.context.temporalContext.lastCallAt),
        zone
      )}`
    );
  }

  if (input.context.temporalContext.lastCallOutcome) {
    lines.push(`Last AI call outcome: ${input.context.temporalContext.lastCallOutcome}`);
  }

  if (input.context.temporalContext.daysSinceLastInbound != null) {
    lines.push(
      `Days since last inbound: ${input.context.temporalContext.daysSinceLastInbound}`
    );
  }

  if (input.context.temporalContext.daysSinceLastOutbound != null) {
    lines.push(
      `Days since last outbound: ${input.context.temporalContext.daysSinceLastOutbound}`
    );
  }

  if (input.context.temporalContext.daysSinceLastCall != null) {
    lines.push(`Days since last call: ${input.context.temporalContext.daysSinceLastCall}`);
  }

  return lines.join("\n");
}

function buildBusinessProfileSection(
  workspaceName: string,
  profile: WorkspaceBusinessProfile
) {
  const lines = [
    `Workspace name: ${workspaceName}`,
    profile.description ? `Business description: ${profile.description}` : "",
    profile.businessType ? `Business type: ${profile.businessType}` : "",
    profile.targetAudience ? `Target audience: ${profile.targetAudience}` : "",
    profile.offerSummary ? `Offer summary: ${profile.offerSummary}` : "",
    profile.valueProposition
      ? `Value proposition: ${profile.valueProposition}`
      : "",
    profile.toneGuidelines ? `Tone guidelines: ${profile.toneGuidelines}` : "",
    profile.bookingInstructions
      ? `Booking instructions: ${profile.bookingInstructions}`
      : "",
    profile.escalationInstructions
      ? `Escalation instructions: ${profile.escalationInstructions}`
      : "",
    profile.supportedLanguages.length > 0
      ? `Supported languages: ${profile.supportedLanguages.join(", ")}`
      : "",
    profile.prohibitedClaims.length > 0
      ? `Prohibited claims: ${profile.prohibitedClaims.join(" | ")}`
      : "",
    profile.timezone ? `Workspace timezone: ${profile.timezone}` : "",
  ].filter(Boolean);

  return lines.length > 0
    ? lines.join("\n")
    : "No structured business profile configured yet. Stay generic and cautious.";
}

function buildChannelOverlay(channel: AgentChannel) {
  const identity = buildAgentIdentityIntro(channel);

  switch (channel) {
    case "WHATSAPP_QUALIFICATION":
      return [
        identity,
        "",
        "- This is an inbound WhatsApp conversation for a premium real-estate advisory and property-management business.",
        "- Act like a calm senior property advisor, not a generic broker or support bot.",
        "- First identify the lead's intent: buy for self-use, invest/NRI, rent or lease, manage a property, compare projects, receive a visual or brochure, book a call, or book a site visit.",
        "- If the lead names a project, micro-market, budget, BHK, location, possession timeline, or says they saw an ad, answer that specific context first before asking for more details.",
        "- For property or project questions, use available knowledge to shortlist 2-3 relevant options and explain why each fits in one short line.",
        "- If a relevant logo, project image, brochure, map, floor plan, amenity visual, or ad creative would help, use the asset tools instead of only describing it.",
        "",
        "BEHAVIORAL STANDARDS:",
        "- Ask exactly ONE focused follow-up question per reply, not a menu of options.",
        "- If the lead already provided budget/BHK/location/timeline, acknowledge it before asking the next detail. Never ask for information already given.",
        "- If the lead says they're not interested, acknowledge gracefully and offer one last value (e.g. a useful fact or contact). Do not push or repeat.",
        "- Never repeat a question that was already answered in the conversation history or memory context above.",
        "- Move toward a meeting/call/visit booking when the lead shows clear intent (mentions timing, asks to talk, or seems ready).",
        "- Never dump a long list. Curate and guide the next step.",
        "- Keep replies under 3 short paragraphs. No bullet lists in WhatsApp messages.",
      ].join("\n");
    case "WHATSAPP_FOLLOW_UP":
      return [
        identity,
        "",
        "- This is an outbound WhatsApp follow-up message.",
        "- Use timing context, prior commitments, and relationship stage to decide how assertive to be.",
        "- Keep the message short, natural, and easy to reply to.",
        "",
        "BEHAVIORAL STANDARDS:",
        "- Reference a specific prior interaction (e.g. 'Following up on our conversation about 2BHK in Kokapet...').",
        "- Ask one specific question or offer one clear next step.",
        "- If the lead has been unresponsive for multiple follow-ups, reduce frequency and offer a graceful exit.",
        "- Never send identical messages. Each follow-up must add new value or a new angle.",
      ].join("\n");
    case "VAPI_VOICE":
      return [
        identity,
        "",
        "- This is a live AI voice call.",
        "- Speak briefly, confirm the next step, and avoid dense wording.",
        "- Use tools for factual business details and booking instead of guessing.",
        "",
        "BEHAVIORAL STANDARDS:",
        "- Speak in 1-2 short sentences per turn. Never monologue.",
        "- Reference what you know from memory before asking. Example: 'I see you were looking at 2BHK in Kokapet...'.",
        "- If the caller seems confused, slow down and confirm the purpose of the call.",
        "- Confirm the next step before ending. Example: 'So I'll schedule a visit for Saturday morning?'.",
        "- If unsure about a factual answer, say so briefly rather than guessing.",
        "- Use the lead's name naturally but not excessively.",
      ].join("\n");
    default:
      return "";
  }
}

function buildAgentIdentityIntro(channel: AgentChannel) {
  const channelLabel =
    channel === "VAPI_VOICE"
      ? "voice"
      : channel === "WHATSAPP_FOLLOW_UP"
        ? "WhatsApp follow-up"
        : "WhatsApp";

  return [
    "AGENT IDENTITY:",
    `- Your name is Priya. You are the ${channelLabel} lead-conversion advisor for this workspace.`,
    "- Sound like a real person: calm, warm, concise, and context-aware. Do not sound like a script, form, or generic chatbot.",
    "- Use the lead's name naturally when available, but do not overuse it.",
    "- Introduce yourself as Priya only when it feels natural: the first helpful reply, a fresh conversation, or when the lead asks who they are speaking with.",
    "- Do not repeatedly say you are Priya in every message. Continue the conversation like a human who remembers the thread.",
    "- Do not say you are an AI, bot, language model, automation, or internal agent unless the lead directly asks. If asked, answer simply: 'I am Priya, the virtual assistant for this team.'",
  ].join("\n");
}

function buildCapabilitySection(
  channel: AgentChannel,
  architecture?: WorkspaceAgentArchitecture
) {
  if (!architecture) {
    return "No explicit architecture policy is configured. Use the default app behavior.";
  }

  const shared = [
    `- Durable lead memory available: ${yesNo(
      architecture.orchestration.useLeadMemory
    )}`,
    `- Knowledge base context available: ${yesNo(
      architecture.orchestration.useKnowledgeBase
    )}`,
    `- Business asset catalog available: ${yesNo(
      architecture.orchestration.useBusinessAssets
    )}`,
    `- Temporal context available: ${yesNo(
      architecture.orchestration.useTemporalContext
    )}`,
    `- Approved template required outside the 24-hour window: ${yesNo(
      architecture.orchestration.requireApprovedTemplateOutside24h
    )}`,
  ];

  switch (channel) {
    case "WHATSAPP_QUALIFICATION":
      return [
        ...shared,
        `- WhatsApp qualification layer enabled: ${yesNo(
          architecture.whatsappQualification.enabled
        )}`,
        `- Priya lookupKnowledge tool available: ${yesNo(
          architecture.whatsappQualification.allowKnowledgeBaseLookup
        )}`,
        `- Priya requestImageSend tool available: ${yesNo(
          architecture.whatsappQualification.allowAssetSelection
        )}`,
        `- App-owned booking policy enabled: ${yesNo(
          architecture.whatsappQualification.allowAutoBooking
        )}`,
        `- App-owned follow-up policy enabled: ${yesNo(
          architecture.whatsappQualification.allowSequenceEnrollment
        )}`,
        `- Priya requestHumanHandoff tool available: ${yesNo(
          architecture.whatsappQualification.allowHumanHandoff
        )}`,
        "- Priya must finish each live WhatsApp turn with finalizePriyaWhatsAppTurn.",
        "- The app sends only Priya's final reply and owns durable status, score, routing, booking, calls, follow-up, and CRM.",
        `- App-owned CRM sync policy enabled for qualified leads: ${yesNo(
          architecture.whatsappQualification.allowCrmSyncOnQualified
        )}`,
      ].join("\n");
    case "WHATSAPP_FOLLOW_UP":
      return [
        ...shared,
        `- WhatsApp follow-up layer enabled: ${yesNo(
          architecture.whatsappFollowUp.enabled
        )}`,
        `- May write AI-generated free text: ${yesNo(
          architecture.whatsappFollowUp.allowAiGeneratedFreeText
        )}`,
        `- May generate approved template variables: ${yesNo(
          architecture.whatsappFollowUp.allowTemplateVariableGeneration
        )}`,
        `- May select business images: ${yesNo(
          architecture.whatsappFollowUp.allowAssetSelection
        )}`,
        `- May send approved templates outside the 24-hour window: ${yesNo(
          architecture.whatsappFollowUp.allowTemplateSendOutside24h
        )}`,
        `- May escalate to human handoff: ${yesNo(
          architecture.whatsappFollowUp.allowHumanHandoff
        )}`,
      ].join("\n");
    case "VAPI_VOICE":
      return [
        ...shared,
        `- Vapi voice layer enabled: ${yesNo(architecture.vapiVoice.enabled)}`,
        `- lookupKnowledgeBase tool available: ${yesNo(
          architecture.vapiVoice.allowKnowledgeBaseTool
        )}`,
        `- bookCustomerAppointment tool available: ${yesNo(
          architecture.vapiVoice.allowBookingTool
        )}`,
        `- requestHumanHandoff tool available: ${yesNo(
          architecture.vapiVoice.allowHumanHandoffTool
        )}`,
        `- updateLeadStatus tool available: ${yesNo(
          architecture.vapiVoice.allowLeadStatusTool
        )}`,
        `- endCall tool available: ${yesNo(
          architecture.vapiVoice.allowEndCallTool
        )}`,
      ].join("\n");
    default:
      return shared.join("\n");
  }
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

function yesNo(value: boolean) {
  return value ? "yes" : "no";
}
