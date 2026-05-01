-- CreateEnum
CREATE TYPE "EmbeddingProvider" AS ENUM ('OPENAI', 'OPENROUTER');

-- AlterTable
ALTER TABLE "AIConfig"
ADD COLUMN "embeddingProvider" "EmbeddingProvider" NOT NULL DEFAULT 'OPENAI',
ADD COLUMN "embeddingApiKey" TEXT,
ADD COLUMN "embeddingModel" TEXT NOT NULL DEFAULT 'text-embedding-ada-002';

-- AlterTable
ALTER TABLE "DocumentChunk"
ALTER COLUMN "embedding" TYPE vector
USING "embedding"::vector;
