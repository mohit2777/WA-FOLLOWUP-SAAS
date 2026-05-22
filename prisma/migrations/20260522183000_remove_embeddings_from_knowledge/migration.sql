DROP INDEX IF EXISTS "DocumentChunk_embedding_hnsw_idx";

ALTER TABLE "DocumentChunk"
DROP COLUMN IF EXISTS "embedding";

ALTER TABLE "AIConfig"
DROP COLUMN IF EXISTS "embeddingProvider",
DROP COLUMN IF EXISTS "embeddingApiKey",
DROP COLUMN IF EXISTS "embeddingModel";

DROP TYPE IF EXISTS "EmbeddingProvider";
DROP EXTENSION IF EXISTS vector;
