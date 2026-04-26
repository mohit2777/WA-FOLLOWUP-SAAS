import { prisma } from "@/lib/db";
import { searchKnowledgeBase } from "@/lib/ai/rag";
import type { ChatMessage } from "@/lib/ai/llm";
import { resolveEmbeddingApiKey } from "@/lib/ai/embeddings";

export interface UnifiedContext {
  /** Chat messages formatted for LLM consumption */
  chatHistory: ChatMessage[];
  /** Summarized call outcomes (transcripts + results) */
  callContext: string;
  /** RAG knowledge base context relevant to the conversation */
  knowledgeContext: string;
  /** Lead profile info */
  leadProfile: {
    name: string;
    company: string;
    phone: string;
    score: number;
    status: string;
    tags: string[];
    email?: string;
  };
}

/**
 * Builds a unified context object combining chat history, call outcomes,
 * and KB search results. This is the single source of truth for all AI
 * functions — qualification, follow-up generation, and Vapi call prep.
 */
export async function buildUnifiedContext(
  workspaceId: string,
  leadId: string,
  currentMessage?: string,
  embeddingApiKey?: string
): Promise<UnifiedContext> {
  // Fetch lead, conversations+messages, call logs in parallel
  const [lead, conversations, callLogs, aiConfig] = await Promise.all([
    prisma.lead.findUnique({ where: { id: leadId } }),
    prisma.conversation.findMany({
      where: { workspaceId, leadId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 50 },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.callLog.findMany({
      where: { leadId, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    embeddingApiKey
      ? null
      : prisma.aIConfig.findUnique({ where: { workspaceId } }),
  ]);

  if (!lead) throw new Error("Lead not found");

  // 1. Build chat history from all conversations
  const allMessages = conversations
    .flatMap((c) => c.messages)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  let apiKey: string | null = null;
  if (queryRequiresKnowledgeLookup(allMessages, currentMessage)) {
    try {
      apiKey = await resolveEmbeddingApiKey(workspaceId, aiConfig);
    } catch {
      apiKey = null;
    }
  }

  const chatHistory: ChatMessage[] = allMessages.map((m) => ({
    role: m.role.toLowerCase() as "user" | "assistant",
    content: m.content,
  }));

  // 2. Build call context summary
  const callContext = callLogs
    .map((call) => {
      const parts: string[] = [];
      parts.push(`[Call ${call.createdAt.toISOString().split("T")[0]}]`);
      if (call.outcome) parts.push(`Outcome: ${call.outcome}`);
      if (call.duration) parts.push(`Duration: ${call.duration}s`);
      if (call.summary) parts.push(`Summary: ${call.summary}`);
      if (call.transcript) {
        // Include a trimmed version of the transcript
        const trimmed =
          call.transcript.length > 500
            ? call.transcript.slice(0, 500) + "..."
            : call.transcript;
        parts.push(`Transcript: ${trimmed}`);
      }
      return parts.join(" | ");
    })
    .join("\n");

  // 3. Search knowledge base for context relevant to the latest message
  let knowledgeContext = "";
  if (apiKey) {
    const query =
      currentMessage ||
      allMessages
        .filter((m) => m.role === "USER")
        .slice(-3)
        .map((m) => m.content)
        .join(" ");

    if (query) {
      try {
        knowledgeContext = await searchKnowledgeBase(
          workspaceId,
          query,
          apiKey
        );
      } catch {
        // KB search failure is non-fatal
      }
    }
  }

  // 4. Build lead profile
  const metadata = (lead.metadata || {}) as Record<string, any>;
  const leadProfile = {
    name: lead.name || lead.whatsappName || "Unknown",
    company: lead.company || "Unknown",
    phone: lead.whatsappPhone,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    email: lead.email || metadata.email || undefined,
  };

  return { chatHistory, callContext, knowledgeContext, leadProfile };
}

function queryRequiresKnowledgeLookup(
  allMessages: Array<{ role: string; content: string }>,
  currentMessage?: string
) {
  if (currentMessage?.trim()) {
    return true;
  }

  return allMessages.some((message) => message.role === "USER");
}

/**
 * Formats the unified context into a single string block
 * that can be injected into any system prompt.
 */
export function formatContextForPrompt(ctx: UnifiedContext): string {
  const sections: string[] = [];

  sections.push(
    `LEAD PROFILE:\n- Name: ${ctx.leadProfile.name}\n- Company: ${ctx.leadProfile.company}\n- Score: ${ctx.leadProfile.score}/100\n- Status: ${ctx.leadProfile.status}${ctx.leadProfile.tags.length > 0 ? `\n- Tags: ${ctx.leadProfile.tags.join(", ")}` : ""}`
  );

  if (ctx.callContext) {
    sections.push(`PREVIOUS CALL OUTCOMES:\n${ctx.callContext}`);
  }

  if (ctx.knowledgeContext) {
    sections.push(`KNOWLEDGE BASE:\n${ctx.knowledgeContext}`);
  }

  return sections.join("\n\n---\n\n");
}
