import { createHash, createHmac } from "node:crypto";

import type { UnifiedContext } from "@/lib/ai/context";

export type PriyaCompactMemory = {
  sessionKey: string;
  lead: {
    status: string;
    score: number;
    assignedConsultant: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      title: string | null;
    } | null;
  };
  durableSummary: string | null;
  knownPreferences: Record<string, string>;
  openQuestions: string[];
  recentMessages: Array<{
    role: "user" | "assistant" | "system";
    content: string;
  }>;
  lastAssistantAction: {
    kind: string;
    description: string;
    assetId: string | null;
    assetTitle: string | null;
  } | null;
};

export function buildPriyaMemorySessionKey(input: {
  workspaceId: string;
  phone: string;
  secret?: string | null;
}) {
  const workspaceId = sanitizeSessionPart(input.workspaceId || "unknown");
  const normalizedPhone = normalizePhoneForPriyaSession(input.phone);
  const digest = input.secret?.trim()
    ? createHmac("sha256", input.secret.trim())
        .update(`${workspaceId}:${normalizedPhone}`)
        .digest("hex")
    : createHash("sha256").update(`${workspaceId}:${normalizedPhone}`).digest("hex");

  return `wa:${workspaceId}:${digest.slice(0, 32)}`;
}

export function buildPriyaMemorySessionKeyFromEnv(input: {
  workspaceId: string;
  phone: string;
}) {
  return buildPriyaMemorySessionKey({
    ...input,
    secret:
      process.env.PRIYA_MEMORY_SECRET ||
      process.env.ADMIN_CREDENTIALS_SECRET ||
      process.env.NEXTAUTH_SECRET ||
      null,
  });
}

export function normalizePhoneForPriyaSession(phone: string) {
  const normalized = String(phone || "").replace(/[^\d+]/g, "");
  return normalized || "unknown";
}

export function buildCompactPriyaMemory(
  unifiedCtx: UnifiedContext,
  sessionKey: string
): PriyaCompactMemory {
  const durableFacts = readKnownPreferences(unifiedCtx);
  return {
    sessionKey,
    lead: {
      status: unifiedCtx.leadProfile.status,
      score: unifiedCtx.leadProfile.score,
      assignedConsultant: unifiedCtx.leadProfile.assignedConsultant
        ? {
            id: unifiedCtx.leadProfile.assignedConsultant.id,
            name: unifiedCtx.leadProfile.assignedConsultant.name,
            email: unifiedCtx.leadProfile.assignedConsultant.email,
            phone: unifiedCtx.leadProfile.assignedConsultant.phone,
            title: unifiedCtx.leadProfile.assignedConsultant.title,
          }
        : null,
    },
    durableSummary: unifiedCtx.leadMemory?.summary || null,
    knownPreferences: durableFacts,
    openQuestions: unifiedCtx.leadMemory?.openQuestions || [],
    recentMessages: unifiedCtx.chatHistory.slice(-8).map((message) => ({
      role: message.role,
      content: truncate(message.content, 500),
    })),
    lastAssistantAction: unifiedCtx.interactionMemory?.lastAssistantAction
      ? {
          kind: unifiedCtx.interactionMemory.lastAssistantAction.kind,
          description: unifiedCtx.interactionMemory.lastAssistantAction.description,
          assetId: unifiedCtx.interactionMemory.lastAssistantAction.assetId,
          assetTitle: unifiedCtx.interactionMemory.lastAssistantAction.assetTitle,
        }
      : null,
  };
}

export function summarizeCompactPriyaMemory(memory: PriyaCompactMemory) {
  return {
    sessionKey: memory.sessionKey,
    hasDurableSummary: Boolean(memory.durableSummary),
    knownPreferenceKeys: Object.keys(memory.knownPreferences),
    openQuestionCount: memory.openQuestions.length,
    recentMessageCount: memory.recentMessages.length,
    hasLastAssistantAction: Boolean(memory.lastAssistantAction),
  };
}

export function formatPriyaMemoryForPrompt(memory: PriyaCompactMemory) {
  const payload = {
    sessionKey: memory.sessionKey,
    lead: {
      status: memory.lead.status,
      score: memory.lead.score,
      assignedConsultant: memory.lead.assignedConsultant
        ? {
            name: memory.lead.assignedConsultant.name,
            title: memory.lead.assignedConsultant.title,
          }
        : null,
    },
    durableSummary: memory.durableSummary,
    knownPreferences: memory.knownPreferences,
    openQuestions: memory.openQuestions,
    recentMessages: memory.recentMessages.map((message) => ({
      role: message.role,
      content: message.content,
    })),
    lastAssistantAction: memory.lastAssistantAction
      ? {
          kind: memory.lastAssistantAction.kind,
          description: memory.lastAssistantAction.description,
          assetTitle: memory.lastAssistantAction.assetTitle,
        }
      : null,
  };

  return [
    "PRIYA SESSION MEMORY:",
    "Use this as the attached n8n-style memory for this WhatsApp lead session.",
    "The session key is internal and must never be mentioned to the lead.",
    "Do not ask the lead to repeat facts already present in this memory.",
    JSON.stringify(payload, null, 2),
  ].join("\n");
}

function readKnownPreferences(unifiedCtx: UnifiedContext) {
  const preferences: Record<string, string> = {};
  const extractedFacts = unifiedCtx.interactionMemory?.durableMemory?.extractedFacts;
  if (extractedFacts && typeof extractedFacts === "object" && !Array.isArray(extractedFacts)) {
    for (const [key, value] of Object.entries(extractedFacts)) {
      if (typeof value === "string" && value.trim()) {
        preferences[key] = value.trim();
      }
    }
  }
  return preferences;
}

function sanitizeSessionPart(value: string) {
  return String(value || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function truncate(value: string, maxLength: number) {
  return value.length > maxLength
    ? `${value.slice(0, Math.max(0, maxLength - 3)).trim()}...`
    : value;
}
