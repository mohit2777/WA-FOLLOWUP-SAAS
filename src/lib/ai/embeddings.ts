import { prisma } from "@/lib/db";
import { isNonProduction } from "@/lib/mock-mode";

type AIConfigShape = {
  provider: string;
  apiKey: string;
} | null;

export async function resolveEmbeddingApiKey(
  workspaceId: string,
  aiConfig?: AIConfigShape
) {
  const config =
    aiConfig !== undefined
      ? aiConfig
      : await prisma.aIConfig.findUnique({
          where: { workspaceId },
          select: { provider: true, apiKey: true },
        });

  if (config?.provider === "OPENAI" && config.apiKey) {
    return config.apiKey;
  }

  if (process.env.OPENAI_API_KEY) {
    return process.env.OPENAI_API_KEY;
  }

  if (isNonProduction()) {
    return "mock_openai";
  }

  throw new Error(
    "OpenAI API key is required for embeddings. Set OPENAI_API_KEY or use OpenAI as the active AI provider."
  );
}
