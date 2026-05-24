import type { SelectOption } from "@/lib/prompt-config";

export type ChatProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "GITHUB_MODELS"
  | "GROQ"
  | "NVIDIA"
  | "OPENROUTER";

export type UserFacingChatProvider =
  | "GITHUB"
  | "OPENAI"
  | "GROQ"
  | "NVIDIA"
  | "GEMINI"
  | "OPENROUTER";

export const USER_FACING_CHAT_PROVIDERS: UserFacingChatProvider[] = [
  "GITHUB",
  "OPENAI",
  "GROQ",
  "NVIDIA",
  "GEMINI",
  "OPENROUTER",
];

export const DEFAULT_CHAT_MODEL_BY_PROVIDER: Record<ChatProvider, string> = {
  OPENAI: "gpt-5-mini",
  ANTHROPIC: "claude-sonnet-4-20250514",
  GEMINI: "gemini-3-flash-preview",
  GITHUB: "gpt-5-mini",
  GITHUB_MODELS: "openai/gpt-5-mini",
  GROQ: "openai/gpt-oss-120b",
  NVIDIA: "meta/llama-3.3-70b-instruct",
  OPENROUTER: "openai/gpt-5-mini",
};

export const CURATED_CHAT_MODELS_BY_PROVIDER: Record<
  UserFacingChatProvider,
  SelectOption[]
> = {
  GITHUB: [
    { value: "gpt-5-mini", label: "GPT-5 mini" },
    { value: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
    { value: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro" },
    { value: "raptor-mini", label: "Raptor mini" },
  ],
  OPENAI: [{ value: "gpt-5-mini", label: "gpt-5-mini" }],
  GROQ: [
    { value: "openai/gpt-oss-120b", label: "openai/gpt-oss-120b" },
    { value: "openai/gpt-oss-20b", label: "openai/gpt-oss-20b" },
    { value: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile" },
    { value: "llama-3.1-8b-instant", label: "llama-3.1-8b-instant" },
    {
      value: "meta-llama/llama-4-scout-17b-16e-instruct",
      label: "meta-llama/llama-4-scout-17b-16e-instruct",
    },
    { value: "qwen/qwen3-32b", label: "qwen/qwen3-32b" },
  ],
  NVIDIA: [
    {
      value: "meta/llama-3.3-70b-instruct",
      label: "meta/llama-3.3-70b-instruct",
    },
  ],
  GEMINI: [
    { value: "gemini-3.1-pro-preview", label: "gemini-3.1-pro-preview" },
    { value: "gemini-3-flash-preview", label: "gemini-3-flash-preview" },
    {
      value: "gemini-3.1-flash-lite-preview",
      label: "gemini-3.1-flash-lite-preview",
    },
    { value: "gemini-2.5-flash", label: "gemini-2.5-flash" },
    { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
    { value: "gemini-2.5-pro", label: "gemini-2.5-pro" },
  ],
  OPENROUTER: [
    { value: "openai/gpt-5-mini", label: "openai/gpt-5-mini" },
    { value: "google/gemini-3.1-pro-preview", label: "google/gemini-3.1-pro-preview" },
    { value: "google/gemini-3-flash-preview", label: "google/gemini-3-flash-preview" },
    { value: "openai/gpt-oss-120b", label: "openai/gpt-oss-120b" },
    { value: "openrouter/auto", label: "openrouter/auto" },
  ],
};

export function getDefaultChatModel(provider: ChatProvider) {
  return DEFAULT_CHAT_MODEL_BY_PROVIDER[provider];
}

export function isUserFacingChatProvider(
  provider: ChatProvider
): provider is UserFacingChatProvider {
  return USER_FACING_CHAT_PROVIDERS.includes(
    provider as UserFacingChatProvider
  );
}

export function getCuratedChatModelOptions(provider: ChatProvider) {
  return isUserFacingChatProvider(provider)
    ? CURATED_CHAT_MODELS_BY_PROVIDER[provider]
    : [];
}

export function normalizeChatProvider(
  provider: string | null | undefined
): ChatProvider {
  if (
    provider === "ANTHROPIC" ||
    provider === "GEMINI" ||
    provider === "GITHUB" ||
    provider === "GITHUB_MODELS" ||
    provider === "GROQ" ||
    provider === "NVIDIA" ||
    provider === "OPENROUTER"
  ) {
    return provider;
  }

  return "OPENAI";
}

export function normalizeUserFacingChatProvider(
  provider: string | null | undefined
): UserFacingChatProvider {
  const normalized = normalizeChatProvider(provider);
  if (normalized === "GITHUB_MODELS") {
    return "GITHUB";
  }
  if (normalized === "ANTHROPIC") {
    return "OPENAI";
  }
  return isUserFacingChatProvider(normalized) ? normalized : "OPENAI";
}

export function normalizeChatModelForProvider(
  provider: ChatProvider,
  model: string | null | undefined
) {
  const trimmed = typeof model === "string" ? model.trim() : "";

  if (!trimmed) {
    return getDefaultChatModel(provider);
  }

  if (provider === "GITHUB_MODELS") {
    return trimmed.startsWith("openai/") ? trimmed : "openai/gpt-5-mini";
  }

  if (provider === "GITHUB") {
    return trimmed.replace(/^github-copilot\//, "").replace(/^[^/]+\//, "");
  }

  return trimmed;
}
