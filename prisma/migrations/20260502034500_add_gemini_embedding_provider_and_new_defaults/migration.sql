ALTER TYPE "EmbeddingProvider" ADD VALUE IF NOT EXISTS 'GEMINI';

ALTER TABLE "AIConfig"
ALTER COLUMN "embeddingModel" SET DEFAULT 'text-embedding-3-small';

UPDATE "AIConfig"
SET "embeddingModel" = 'text-embedding-3-small'
WHERE "embeddingProvider" = 'OPENAI'
  AND "embeddingModel" = 'text-embedding-ada-002';
