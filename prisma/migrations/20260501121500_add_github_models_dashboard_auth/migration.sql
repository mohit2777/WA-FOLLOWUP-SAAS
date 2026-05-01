ALTER TABLE "AIConfig"
ADD COLUMN "githubModelsAccessToken" TEXT,
ADD COLUMN "githubModelsRefreshTokenCiphertext" TEXT,
ADD COLUMN "githubModelsUserLogin" TEXT,
ADD COLUMN "githubModelsTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN "githubModelsRefreshTokenExpiresAt" TIMESTAMP(3);
