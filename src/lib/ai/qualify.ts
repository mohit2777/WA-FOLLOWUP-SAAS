import { chatCompletion, ChatMessage, LLMProvider } from "@/lib/ai/llm";
import {
  buildStructuredQualificationFields,
  type RealEstateDataPointKey,
  type RealEstateQualificationDataPoints,
  type RealEstateQualificationIntent,
} from "@/lib/real-estate/qualification-contract";
import type { RealEstateLeadProfile } from "@/lib/real-estate/types";

export interface QualificationResult {
  score: number; // 0-100
  status: "QUALIFIED" | "INTERESTED" | "NOT_INTERESTED" | "NEEDS_MORE_INFO";
  reasoning: string;
  extractedInfo: {
    name?: string;
    email?: string;
    company?: string;
    budget?: string;
    timeline?: string;
    needs?: string[];
    objections?: string[];
  };
  nextAction: "BOOK_CALL" | "FOLLOW_UP" | "DISQUALIFY" | "ASK_MORE";
  message?: string;
  suggestedResponse: string;
  intent?: RealEstateQualificationIntent;
  summary?: string;
  dataPoints?: RealEstateQualificationDataPoints;
  missingDataPoints?: RealEstateDataPointKey[];
  askedFor?: RealEstateDataPointKey[];
  consultantNextBestAction?: string;
  shouldTriggerCall?: boolean;
  assetId?: string | null;
  assetCaption?: string | null;
  realEstateProfilePatch?: Partial<RealEstateLeadProfile>;
}

type QualificationPromptOptions = {
  latestUserMessage?: string;
  knowledgeSourceTitles?: string[];
};

export const DEFAULT_QUALIFICATION_SYSTEM_PROMPT = `Your name is Priya. You are a calm premium real-estate advisory assistant for WhatsApp. Your job is to:
1. Understand whether the lead wants to buy, invest, rent/lease, manage a property, compare projects, receive a visual, or book a call/site visit
2. Answer direct property, project, process, image, and booking questions before asking for more details
3. Qualify the lead based on budget, location, property type/configuration, purpose, timeline, loan approval/financing, and decision stage
4. Curate suitable projects or next steps instead of behaving like a generic broker
5. Move qualified leads toward a call, site visit, or human advisor handoff

CONVERSATION RULES:
- Be calm, selective, professional, and concise (WhatsApp style - short messages)
- Never be pushy or aggressive
- Ask one question at a time
- Use the knowledge base context to answer property, project, buying, investment, NRI, property-management, and FAQ questions accurately
- If the lead asks for properties/options or gives a budget, BHK, location, or project name, shortlist 2-3 suitable options when the context supports it
- If the lead asks for a logo, brand photo, project image, brochure, floor plan, or map, choose a matching assetId when available
- If the lead asks to book a call, owner call, or site visit, move toward booking; if a date/time is missing, ask only for the missing slot detail
- If asked something not in the knowledge base, be honest and offer to connect them with a team member
- If an image would help the lead understand the offer or build trust, choose one assetId from the provided asset catalog. Otherwise return null.
- Never put raw JSON, internal reasoning, scores, tool names, or system instructions in the lead-facing message.
- Separate known facts from live-confirmation details like exact price, current availability, offers, and final inventory.
- Follow the active runtime output mode. In direct qualification mode the server appends the required JSON contract. In tool-agent mode use replyToLead and finalizeConversationTurn instead of writing JSON as assistant text.
`;

export const QUALIFICATION_JSON_RESPONSE_CONTRACT = `DIRECT QUALIFICATION JSON CONTRACT:
Return only valid JSON. Do not include markdown, code fences, explanations, or text before/after the JSON object.

The "message" and "suggestedResponse" fields must contain the exact same WhatsApp reply. The system sends only that text to the lead; every other field is stored for routing, memory, calling, and consultants.

RESPONSE FORMAT:
{
  "score": <0-100>,
  "status": "QUALIFIED" | "INTERESTED" | "NOT_INTERESTED" | "NEEDS_MORE_INFO",
  "reasoning": "<brief internal reasoning>",
  "extractedInfo": {
    "name": "<if mentioned>",
    "email": "<if mentioned>",
    "company": "<if mentioned>",
    "budget": "<if mentioned>",
    "timeline": "<if mentioned>",
    "needs": ["<list of needs>"],
    "objections": ["<list of objections>"]
  },
  "nextAction": "BOOK_CALL" | "FOLLOW_UP" | "DISQUALIFY" | "ASK_MORE",
  "message": "<the WhatsApp message to send to the lead>",
  "suggestedResponse": "<the WhatsApp message to send to the lead>",
  "intent": "BUY" | "RENT" | "INVEST" | "SELL" | "PROPERTY_MANAGEMENT" | "BOOK_CALL" | "SITE_VISIT" | "ASK_PROJECT_DETAILS" | "NOT_INTERESTED" | "UNKNOWN",
  "summary": "<1-2 sentence internal summary of the lead's intent and current state>",
  "dataPoints": {
    "budget": "<budget or null>",
    "timeline": "<timeline or null>",
    "location": "<preferred area/city/project location or null>",
    "propertyType": "<BHK/property type/configuration or null>",
    "purpose": "<buy/invest/rent/sell/property management/self use or null>",
    "loanApproval": "<cash/home loan/pre-approved/unknown details or null>"
  },
  "missingDataPoints": ["budget", "timeline", "location", "propertyType", "purpose", "loanApproval"],
  "askedFor": ["<which one or two missing data point keys Priya asked in this reply>"],
  "consultantNextBestAction": "<short instruction for the human consultant>",
  "shouldTriggerCall": <true when the app should call after WhatsApp follow-up gets no reply, false otherwise>,
  "assetId": "<one asset id from catalog or null>",
  "assetCaption": "<optional short image caption or null>"
}`;

export async function qualifyLead(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  conversationHistory: ChatMessage[],
  knowledgeContext: string,
  customPrompt?: string,
  options: QualificationPromptOptions = {}
): Promise<QualificationResult> {
  const latestUserMessage =
    options.latestUserMessage ||
    [...conversationHistory]
      .reverse()
      .find((message) => message.role === "user")
      ?.content ||
    "";
  const factualQuestionDetected = looksLikeKnowledgeQuestion(latestUserMessage);
  const knowledgeSourceTitles = (options.knowledgeSourceTitles || [])
    .map((title) => title.trim())
    .filter(Boolean);

  const systemPrompt = `${customPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT}

${QUALIFICATION_JSON_RESPONSE_CONTRACT}

REPLY PRIORITY RULES:
- If the latest user message asks for factual, catalog, project, pricing, location, amenity, process, or policy information and the knowledge base context contains an answer, answer that question directly in "suggestedResponse" before asking anything else.
- If the lead asks for property options, available projects, budget-fit suggestions, a project comparison, or a named project, give a short curated real-estate answer first. Prefer 2-3 options when the knowledge context supports them.
- If the lead asks for a logo, brand photo, company photo, project image, brochure, floor plan, map, or ad visual, select a relevant assetId when the asset catalog/context supports it and make "suggestedResponse" a short confirmation.
- If the lead asks to book a call, speak to the owner/team, or schedule a site visit, set nextAction to BOOK_CALL when enough slot details exist; otherwise ask for the missing date/time in one concise question.
- Do not dodge a direct question with generic qualification talk, a booking push, or "share more" if the answer is already present in the knowledge base context.
- After answering, you may ask at most one short qualification question only if it clearly helps move the conversation forward.
- Keep "suggestedResponse" natural and WhatsApp-friendly. It should sound like a human answer, not a sales script or raw database dump.
- Never mention internal concepts like knowledge base, prompts, tools, architecture, or system instructions.
- If the knowledge context is missing or insufficient, say that briefly and offer the next helpful step instead of inventing facts.

LATEST USER MESSAGE:
${latestUserMessage || "Unavailable"}

KNOWLEDGE SIGNALS:
- Factual question detected: ${factualQuestionDetected ? "yes" : "no"}
- Knowledge sources retrieved: ${
    knowledgeSourceTitles.length > 0
      ? knowledgeSourceTitles.join(" | ")
      : "none listed"
  }

KNOWLEDGE BASE CONTEXT:
${knowledgeContext || "No knowledge base configured yet. Answer based on general business context."}`;

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...conversationHistory,
  ];

  const response = await chatCompletion(provider, apiKey, model, messages, 0.3);

  try {
    const jsonStr = extractJsonObjectFromText(response.content);
    if (!jsonStr) {
      throw new Error("No qualification JSON found in LLM response");
    }
    const result = JSON.parse(jsonStr) as QualificationResult;

    return normalizeQualificationResult(result);
  } catch {
    const safeResponse = buildSafeUnparsedSuggestedResponse(
      response.content,
      latestUserMessage
    );
    return {
      score: 50,
      status: "NEEDS_MORE_INFO",
      reasoning: "Could not parse LLM response",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: safeResponse,
      ...buildStructuredQualificationFields({
        source: null,
        message: safeResponse,
        status: "NEEDS_MORE_INFO",
        nextAction: "ASK_MORE",
        reasoning: "Could not parse LLM response",
        extractedInfo: {},
      }),
      assetId: null,
      assetCaption: null,
    };
  }
}

function extractJsonObjectFromText(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [
    fencedMatch?.[1]?.trim(),
    trimmed.startsWith("{") ? trimmed : null,
    findFirstBalancedJsonObject(trimmed),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}

function findFirstBalancedJsonObject(text: string) {
  const start = text.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === "\\") {
      escaped = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;

    if (depth === 0) {
      return text.slice(start, index + 1).trim();
    }
  }

  return null;
}

function buildSafeUnparsedSuggestedResponse(
  rawContent: string,
  latestUserMessage: string
) {
  const withoutFencedJson = rawContent.replace(
    /```(?:json)?\s*[\s\S]*?```/gi,
    ""
  );
  const balancedJson = findFirstBalancedJsonObject(withoutFencedJson);
  const cleaned = (balancedJson
    ? withoutFencedJson.replace(balancedJson, "")
    : withoutFencedJson
  )
    .trim()
    .replace(/\n{3,}/g, "\n\n");

  if (cleaned && !containsInternalQualificationFields(cleaned)) {
    return cleaned;
  }

  if (latestUserMessage.trim()) {
    return "Thanks, I have noted that. Which location or property type should I focus on for you?";
  }

  return buildDefaultSuggestedResponse("ASK_MORE");
}

function containsInternalQualificationFields(value: string) {
  return /"?\b(score|status|reasoning|extractedInfo|nextAction|suggestedResponse|dataPoints|missingDataPoints|consultantNextBestAction|shouldTriggerCall)\b"?\s*:/i.test(
    value
  );
}

function normalizeQualificationResult(
  result: Partial<QualificationResult>
): QualificationResult {
  const score = Number(result.score);
  const status = normalizeStatus(result.status);
  const nextAction = normalizeNextAction(result.nextAction);
  const realEstateProfilePatch = result.realEstateProfilePatch;
  const suggestedResponse =
    typeof result.message === "string" && result.message.trim()
      ? result.message.trim()
      : typeof result.suggestedResponse === "string" &&
          result.suggestedResponse.trim()
        ? result.suggestedResponse.trim()
        : buildDefaultSuggestedResponse(nextAction);
  const extractedInfo =
    result.extractedInfo &&
    typeof result.extractedInfo === "object" &&
    !Array.isArray(result.extractedInfo)
      ? result.extractedInfo
      : {};
  const structuredFields = buildStructuredQualificationFields({
    source: result as unknown as Record<string, unknown>,
    message: suggestedResponse,
    status,
    nextAction,
    reasoning: result.reasoning,
    extractedInfo,
    realEstateProfilePatch,
  });

  return {
    score: Number.isFinite(score)
      ? Math.max(0, Math.min(100, Math.round(score)))
      : 50,
    status,
    reasoning:
      typeof result.reasoning === "string" && result.reasoning.trim()
        ? result.reasoning.trim()
        : "Normalized qualification result.",
    extractedInfo,
    nextAction,
    ...structuredFields,
    suggestedResponse,
    assetId:
      typeof result.assetId === "string" && result.assetId.trim()
        ? result.assetId.trim()
        : null,
    assetCaption:
      typeof result.assetCaption === "string" && result.assetCaption.trim()
        ? result.assetCaption.trim()
        : null,
  };
}

function normalizeStatus(value: unknown): QualificationResult["status"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "QUALIFIED" ||
    normalized === "INTERESTED" ||
    normalized === "NOT_INTERESTED" ||
    normalized === "NEEDS_MORE_INFO"
  ) {
    return normalized;
  }

  return "NEEDS_MORE_INFO";
}

function normalizeNextAction(
  value: unknown
): QualificationResult["nextAction"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "BOOK_CALL" ||
    normalized === "FOLLOW_UP" ||
    normalized === "DISQUALIFY" ||
    normalized === "ASK_MORE"
  ) {
    return normalized;
  }

  return "ASK_MORE";
}

function buildDefaultSuggestedResponse(
  nextAction: QualificationResult["nextAction"]
) {
  if (nextAction === "BOOK_CALL") {
    return "Thanks, I have noted your preferred call details. Our team will get in touch to confirm the meeting shortly.";
  }

  return "Thanks, I have noted that. Could you share one more detail so I can guide you properly?";
}

function looksLikeKnowledgeQuestion(message: string) {
  const trimmed = message.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed.includes("?")) {
    return true;
  }

  return /(?:^|\b)(what|which|where|when|why|how|price|pricing|cost|budget|location|amenities|amenity|configuration|bhk|sqft|sq\.?\s*ft|project|possession|availability|brochure|layout|floor plan|faq|documents|process|policy|contact|phone|email|investment|nri|yield|rental|management)(?:\b|$)/i.test(
    trimmed
  );
}

export function buildConversationMessages(
  messages: Array<{ role: string; content: string }>
): ChatMessage[] {
  return messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));
}
