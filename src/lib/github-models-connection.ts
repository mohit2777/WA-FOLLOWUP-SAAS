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
  const preferredChatModel = pickPreferredGitHubChatModel(chatModels);
  const preferredEmbeddingModel =
    pickPreferredGitHubEmbeddingModel(embeddingModels);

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
      model: preferredChatModel || "openai/gpt-5-mini",
      embeddingProvider: "OPENAI",
      embeddingApiKey: null,
      embeddingModel: "text-embedding-3-small",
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
      ...((existing?.provider === "GITHUB" || !existing?.model) &&
      preferredChatModel
        ? { model: preferredChatModel }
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
    preferredChatModel,
    preferredEmbeddingModel,
  };
}

export async function disconnectWorkspaceFromGitHubModels(workspaceId: string) {
  const existing = await prisma.aIConfig.findUnique({
    where: { workspaceId },
    select: {
      provider: true,
      embeddingProvider: true,
    },
  });

  await prisma.aIConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "OPENAI",
      apiKey: "",
      model: "gpt-4o",
      embeddingProvider: "OPENAI",
      embeddingApiKey: null,
      embeddingModel: "text-embedding-3-small",
      githubModelsAccessToken: null,
      githubModelsRefreshTokenCiphertext: null,
      githubModelsUserLogin: null,
      githubModelsTokenExpiresAt: null,
      githubModelsRefreshTokenExpiresAt: null,
    },
    update: {
      ...(existing?.provider === "GITHUB"
        ? {
            provider: "OPENAI",
            apiKey: "",
            model: "gpt-4o",
          }
        : {}),
      githubModelsAccessToken: null,
      githubModelsRefreshTokenCiphertext: null,
      githubModelsUserLogin: null,
      githubModelsTokenExpiresAt: null,
      githubModelsRefreshTokenExpiresAt: null,
    },
  });
}

function pickPreferredGitHubChatModel(
  models: Array<{ id: string }>
) {
  return (
    models.find((model) => model.id === "gpt-5-mini")?.id ||
    models.find((model) => model.id === "openai/gpt-5-mini")?.id ||
    models[0]?.id ||
    null
  );
}

function pickPreferredGitHubEmbeddingModel(
  models: Array<{ id: string }>
) {
  return (
    models.find((model) => model.id === "text-embedding-3-small")?.id ||
    models.find((model) => model.id === "openai/text-embedding-3-small")?.id ||
    models.find((model) => model.id === "text-embedding-3-large")?.id ||
    models.find((model) => model.id === "openai/text-embedding-3-large")?.id ||
    models[0]?.id ||
    null
  );
}
