UPDATE "AIConfig"
SET
  "embeddingProvider" = 'OPENAI',
  "embeddingModel" = 'text-embedding-3-small'
WHERE "embeddingProvider"::text IN ('GEMINI', 'GITHUB');

ALTER TABLE "AIConfig"
ALTER COLUMN "embeddingModel" SET DEFAULT 'text-embedding-3-small';

ALTER TYPE "EmbeddingProvider" RENAME TO "EmbeddingProvider_old";

CREATE TYPE "EmbeddingProvider" AS ENUM ('OPENAI', 'OPENROUTER');

ALTER TABLE "AIConfig"
ALTER COLUMN "embeddingProvider" DROP DEFAULT,
ALTER COLUMN "embeddingProvider" TYPE "EmbeddingProvider"
USING (
  CASE
    WHEN "embeddingProvider"::text = 'OPENROUTER' THEN 'OPENROUTER'
    ELSE 'OPENAI'
  END
)::"EmbeddingProvider",
ALTER COLUMN "embeddingProvider" SET DEFAULT 'OPENAI';

DROP TYPE "EmbeddingProvider_old";
