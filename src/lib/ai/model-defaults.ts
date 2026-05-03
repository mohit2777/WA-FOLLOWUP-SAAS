export type ChatProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "OPENROUTER";

export const DEFAULT_CHAT_MODEL_BY_PROVIDER: Record<ChatProvider, string> = {
  OPENAI: "gpt-4o",
  ANTHROPIC: "claude-sonnet-4-20250514",
  GEMINI: "gemini-pro",
  GITHUB: "openai/gpt-5-mini",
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
    const lower = trimmed.toLowerCase();

    // Older app saves could leave GitHub workspaces on the generic OpenAI default.
    if (lower === "gpt-4o" || lower === "gpt-4o-mini") {
      return getDefaultChatModel(provider);
    }

    if (
      !trimmed.includes("/") &&
      /^(gpt|chatgpt|o1|o3|o4)(?:[-\w.]*)$/i.test(trimmed)
    ) {
      return `openai/${trimmed}`;
    }
  }

  return trimmed;
}
