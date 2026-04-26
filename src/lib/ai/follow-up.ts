import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import type { UnifiedContext } from "@/lib/ai/context";
import { formatContextForPrompt } from "@/lib/ai/context";
import { summarizeConversation } from "@/lib/ai/summarize";

export interface FollowUpResult {
  message: string;
  tone: "friendly" | "professional" | "urgent" | "casual";
  reasoning: string;
}

const FOLLOW_UP_PROMPT = `You are an expert WhatsApp follow-up message writer for a business.

Your job is to write a single personalized follow-up message based on the full context of this lead — their chat history, call outcomes, and your company's knowledge base.

RULES:
- Write SHORT WhatsApp-style messages (2-4 lines max)
- Be conversational and human — never sound like a template
- Reference specific things from previous conversations or calls
- If there was a call, reference something discussed on the call
- Match the tone to the relationship stage (new → friendly intro, warm → nudge, qualified → specific next step)
- Never be pushy or desperate
- Include a clear but soft call-to-action
- Do NOT use markdown, emojis overload, or bullet points — keep it natural

RESPOND WITH VALID JSON:
{
  "message": "<the WhatsApp follow-up message>",
  "tone": "friendly" | "professional" | "urgent" | "casual",
  "reasoning": "<brief internal reasoning for your approach>"
}`;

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
  // Summarize if history is too long (>20 messages)
  let conversationBlock: string;
  if (context.chatHistory.length > 20) {
    const summary = await summarizeConversation(provider, apiKey, model, context);
    conversationBlock = `CONVERSATION SUMMARY:\n${summary}`;
  } else {
    conversationBlock = context.chatHistory
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join("\n");
    conversationBlock = `CONVERSATION HISTORY:\n${conversationBlock}`;
  }

  let userContent = formatContextForPrompt(context);
  userContent += `\n\n${conversationBlock}`;

  if (sequenceContext) {
    userContent += `\n\nSEQUENCE POSITION: Step ${sequenceContext.step} of ${sequenceContext.totalSteps}. Days since last contact: ${sequenceContext.daysSinceLastContact}`;
  }

  const messages: ChatMessage[] = [
    { role: "system", content: customPrompt || FOLLOW_UP_PROMPT },
    { role: "user", content: userContent },
  ];

  const response = await chatCompletion(provider, apiKey, model, messages, 0.7);

  try {
    let jsonStr = response.content;
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) jsonStr = jsonMatch[1];
    return JSON.parse(jsonStr.trim()) as FollowUpResult;
  } catch {
    // Fallback: use raw response as the message
    return {
      message: response.content.trim(),
      tone: "friendly",
      reasoning: "Could not parse structured response",
    };
  }
}
