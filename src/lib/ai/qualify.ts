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
}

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
  "assetId": "<one asset id from catalog or null>"
}`;

export async function qualifyLead(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  conversationHistory: ChatMessage[],
  knowledgeContext: string,
  customPrompt?: string
): Promise<QualificationResult> {
  const systemPrompt = `${customPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT}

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

    // Clamp score
    result.score = Math.max(0, Math.min(100, result.score));

    return result;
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
    };
  }
}

export function buildConversationMessages(
  messages: Array<{ role: string; content: string }>
): ChatMessage[] {
  return messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));
}
