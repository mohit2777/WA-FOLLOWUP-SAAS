export type ChatProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "GITHUB_MODELS"
  | "OPENROUTER";

export const DEFAULT_CHAT_MODEL_BY_PROVIDER: Record<ChatProvider, string> = {
  OPENAI: "gpt-4o",
  ANTHROPIC: "claude-sonnet-4-20250514",
  GEMINI: "gemini-pro",
  GITHUB: "gpt-5-mini",
  GITHUB_MODELS: "openai/gpt-5-mini",
  OPENROUTER: "openai/gpt-5-mini",
};

export function getDefaultChatModel(provider: ChatProvider) {
  return DEFAULT_CHAT_MODEL_BY_PROVIDER[provider];
}

export function normalizeChatModelForProvider(
  provider: ChatProvider,
  model: string | null | undefined
) {
  const trimmed = typeof model === "string" ? model.trim() : "";

  if (!trimmed) {
    return getDefaultChatModel(provider);
  }

  if (provider === "GITHUB") {
    return getDefaultChatModel(provider);
  }

  if (provider === "GITHUB_MODELS") {
    return getDefaultChatModel(provider);
  }

  return trimmed;
}
