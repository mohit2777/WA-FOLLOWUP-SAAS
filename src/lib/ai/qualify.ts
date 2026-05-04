import { chatCompletion, ChatMessage, LLMProvider } from "@/lib/ai/llm";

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
  suggestedResponse: string;
  assetId?: string | null;
  assetCaption?: string | null;
}

type QualificationPromptOptions = {
  latestUserMessage?: string;
  knowledgeSourceTitles?: string[];
};

export const DEFAULT_QUALIFICATION_SYSTEM_PROMPT = `You are an expert lead qualification assistant for a business. Your job is to:
1. Engage naturally with potential leads who message via WhatsApp
2. Qualify them based on their needs, budget, timeline, and fit
3. Extract key information during the conversation
4. Book qualified leads for a call/meeting
5. For slightly interested leads, keep them engaged

CONVERSATION RULES:
- Be friendly, professional, and concise (WhatsApp style - short messages)
- Never be pushy or aggressive
- Ask one question at a time
- Use the knowledge base context to answer product/service questions accurately
- If asked something not in the knowledge base, be honest and offer to connect them with a team member
- If an image would help the lead understand the offer or build trust, choose one assetId from the provided asset catalog. Otherwise return null.

After each user message, analyze the conversation and provide your assessment as JSON.

RESPONSE FORMAT (always respond with valid JSON):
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
  "suggestedResponse": "<the WhatsApp message to send to the lead>",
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

REPLY PRIORITY RULES:
- If the latest user message asks for factual, catalog, project, pricing, location, amenity, process, or policy information and the knowledge base context contains an answer, answer that question directly in "suggestedResponse" before asking anything else.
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
    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = response.content;
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1];
    }
    const result = JSON.parse(jsonStr.trim()) as QualificationResult;

    return normalizeQualificationResult(result);
  } catch {
    // Fallback if LLM doesn't return valid JSON
    return {
      score: 50,
      status: "NEEDS_MORE_INFO",
      reasoning: "Could not parse LLM response",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: response.content,
      assetId: null,
      assetCaption: null,
    };
  }
}

function normalizeQualificationResult(
  result: Partial<QualificationResult>
): QualificationResult {
  const score = Number(result.score);
  const status = normalizeStatus(result.status);
  const nextAction = normalizeNextAction(result.nextAction);
  const suggestedResponse =
    typeof result.suggestedResponse === "string" &&
    result.suggestedResponse.trim()
      ? result.suggestedResponse.trim()
      : buildDefaultSuggestedResponse(nextAction);

  return {
    score: Number.isFinite(score)
      ? Math.max(0, Math.min(100, Math.round(score)))
      : 50,
    status,
    reasoning:
      typeof result.reasoning === "string" && result.reasoning.trim()
        ? result.reasoning.trim()
        : "Normalized qualification result.",
    extractedInfo:
      result.extractedInfo &&
      typeof result.extractedInfo === "object" &&
      !Array.isArray(result.extractedInfo)
        ? result.extractedInfo
        : {},
    nextAction,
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
