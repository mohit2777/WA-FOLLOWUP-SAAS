import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import type { UnifiedContext } from "@/lib/ai/context";

const SUMMARIZE_PROMPT = `You are a concise conversation summarizer for a sales follow-up system.

Given the full conversation history and any call outcomes, produce a SHORT summary that captures:
1. Key facts about the lead (needs, budget, timeline, objections)
2. Current status of the relationship (warm/cold, interested/hesitant)
3. What was discussed in calls (outcomes, decisions, next steps)
4. Any commitments or promises made by either side

Keep the summary under 300 words. Focus on actionable intelligence that helps write the next follow-up message or prepare for the next call.

Respond with ONLY the summary text, no headers or formatting.`;

/**
 * Summarizes a long conversation + call history into a compact
 * context block. Used when the full history exceeds token limits.
 */
export async function summarizeConversation(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  context: UnifiedContext
): Promise<string> {
  const historyText = context.chatHistory
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");

  let userContent = `CONVERSATION HISTORY:\n${historyText}`;

  if (context.callContext) {
    userContent += `\n\nCALL OUTCOMES:\n${context.callContext}`;
  }

  userContent += `\n\nLEAD: ${context.leadProfile.name} (${context.leadProfile.company}), Score: ${context.leadProfile.score}`;

  const messages: ChatMessage[] = [
    { role: "system", content: SUMMARIZE_PROMPT },
    { role: "user", content: userContent },
  ];

  const response = await chatCompletion(provider, apiKey, model, messages, 0.3);
  return response.content.trim();
}
