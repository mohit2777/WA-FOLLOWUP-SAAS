import { prisma } from "@/lib/db";
import {
  encryptGitHubRefreshToken,
  fetchGitHubViewerLogin,
} from "@/lib/github-models-auth";
import { listGitHubModels } from "@/lib/integration-metadata";

type ConnectWorkspaceToGitHubModelsInput = {
  workspaceId: string;
  accessToken: string;
  accessTokenExpiresAt?: Date | null;
  refreshToken?: string | null;
  refreshTokenExpiresAt?: Date | null;
  clearRefreshState?: boolean;
};

export async function connectWorkspaceToGitHubModels(
  input: ConnectWorkspaceToGitHubModelsInput
) {
  const githubModelsUserLogin = await fetchGitHubViewerLogin(input.accessToken);
  const [chatModels, embeddingModels] = await Promise.all([
    listGitHubModels(input.accessToken, "chat"),
    listGitHubModels(input.accessToken, "embedding"),
  ]);

  if (!chatModels.length && !embeddingModels.length) {
    throw new Error(
      "GitHub authenticated successfully, but this token could not load any GitHub Models catalog entries for the account."
    );
  }

  const existing = await prisma.aIConfig.findUnique({
    where: { workspaceId: input.workspaceId },
    select: {
      workspaceId: true,
      provider: true,
      apiKey: true,
      model: true,
      embeddingProvider: true,
      embeddingApiKey: true,
      embeddingModel: true,
    },
  });

  const refreshTokenCiphertext = input.refreshToken
    ? encryptGitHubRefreshToken(input.refreshToken)
    : null;

  await prisma.aIConfig.upsert({
    where: { workspaceId: input.workspaceId },
    create: {
      workspaceId: input.workspaceId,
      provider: "GITHUB",
      apiKey: input.accessToken,
      model: "openai/gpt-5-mini",
      embeddingProvider: "GITHUB",
      embeddingApiKey: input.accessToken,
      embeddingModel: "openai/text-embedding-3-small",
      githubModelsAccessToken: input.accessToken,
      githubModelsRefreshTokenCiphertext: refreshTokenCiphertext,
      githubModelsUserLogin,
      githubModelsTokenExpiresAt: input.accessTokenExpiresAt || null,
      githubModelsRefreshTokenExpiresAt: input.refreshTokenExpiresAt || null,
    },
    update: {
      ...(existing?.provider === "GITHUB" || !existing?.apiKey
        ? { apiKey: input.accessToken }
        : {}),
      ...(existing?.embeddingProvider === "GITHUB" || !existing?.embeddingApiKey
        ? { embeddingApiKey: input.accessToken }
        : {}),
      githubModelsAccessToken: input.accessToken,
      githubModelsRefreshTokenCiphertext: input.clearRefreshState
        ? null
        : refreshTokenCiphertext,
      githubModelsUserLogin,
      githubModelsTokenExpiresAt: input.accessTokenExpiresAt || null,
      githubModelsRefreshTokenExpiresAt: input.clearRefreshState
        ? null
        : input.refreshTokenExpiresAt || null,
    },
  });

  return {
    githubModelsUserLogin,
    chatModelCount: chatModels.length,
    embeddingModelCount: embeddingModels.length,
  };
}
