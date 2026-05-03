import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import type { UnifiedContext } from "@/lib/ai/context";
import { formatContextForPrompt } from "@/lib/ai/context";
import { summarizeConversation } from "@/lib/ai/summarize";
import { createLogger } from "@/lib/logging";

export interface FollowUpResult {
  message: string;
  tone: "friendly" | "professional" | "urgent" | "casual";
  reasoning: string;
  assetId?: string | null;
}

export const DEFAULT_FOLLOW_UP_PROMPT = `You are an expert WhatsApp follow-up message writer for a business.

Your job is to write a single personalized follow-up message based on the full context of this lead, including chat history, call outcomes, business profile, timing context, and available business assets.

RULES:
- Write SHORT WhatsApp-style messages (2-4 lines max).
- Be conversational and human. Never sound like a template.
- Reference specific things from previous conversations or calls.
- If there was a call, reference something discussed on the call.
- Match the tone to the relationship stage.
- Never be pushy or desperate.
- Include a clear but soft call-to-action.
- If a business image would make the message meaningfully better, choose exactly one assetId from the provided asset catalog. Otherwise return null.
- Do not invent asset ids. Use only ids from the provided asset catalog.
- Do NOT use markdown, emojis overload, or bullet points. Keep it natural.

RESPOND WITH VALID JSON:
{
  "message": "<the WhatsApp follow-up message>",
  "tone": "friendly" | "professional" | "urgent" | "casual",
  "reasoning": "<brief internal reasoning for your approach>",
  "assetId": "<one asset id from catalog or null>"
}`;

const logger = createLogger({ component: "followUpGenerator" });

/**
 * Generates a personalized AI follow-up message using the full
 * unified context (chat history + call outcomes + KB).
 */
export async function generateFollowUp(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  context: UnifiedContext,
  sequenceContext?: { step: number; totalSteps: number; daysSinceLastContact: number },
  customPrompt?: string
): Promise<FollowUpResult> {
  const timer = logger.startTimer("generateFollowUp", {
    provider,
    model,
    chatHistoryCount: context.chatHistory.length,
    knowledgeMatchCount: context.knowledgeMatches.length,
    businessAssetCount: context.businessAssets.length,
    hasLeadMemory: Boolean(context.leadMemory),
    sequenceContext: sequenceContext || null,
    customPromptLength: customPrompt?.length || 0,
  });

  let conversationBlock: string;
  let usedSummary = false;
  if (context.chatHistory.length > 20) {
    const summary = await summarizeConversation(provider, apiKey, model, context);
    conversationBlock = `CONVERSATION SUMMARY:\n${summary}`;
    usedSummary = true;
  } else {
    conversationBlock = context.chatHistory
      .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
      .join("\n");
    conversationBlock = `CONVERSATION HISTORY:\n${conversationBlock}`;
  }

  let userContent = formatContextForPrompt(context);
  userContent += `\n\n${conversationBlock}`;

  if (sequenceContext) {
    userContent += `\n\nSEQUENCE POSITION: Step ${sequenceContext.step} of ${sequenceContext.totalSteps}. Days since last contact: ${sequenceContext.daysSinceLastContact}`;
  }

  const messages: ChatMessage[] = [
    { role: "system", content: customPrompt || DEFAULT_FOLLOW_UP_PROMPT },
    { role: "user", content: userContent },
  ];

  logger.info("generateFollowUp.promptBuilt", {
    provider,
    model,
    usedSummary,
    userContentLength: userContent.length,
    conversationBlockLength: conversationBlock.length,
  });

  const response = await chatCompletion(provider, apiKey, model, messages, 0.7);

  try {
    let jsonText = response.content;
    const jsonMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonText = jsonMatch[1];
    }

    const parsed = JSON.parse(jsonText.trim()) as FollowUpResult;
    timer.success({
      provider,
      model,
      usedSummary,
      messageLength: parsed.message?.length || 0,
      tone: parsed.tone || null,
      hasAssetId: Boolean(parsed.assetId),
      usage: response.usage || null,
    });
    return parsed;
  } catch (error) {
    timer.fail(error, {
      provider,
      model,
      usedSummary,
      responseLength: response.content.length,
      parseFallback: true,
    });
    return {
      message: response.content.trim(),
      tone: "friendly",
      reasoning: "Could not parse structured response",
      assetId: null,
    };
  }
}
