DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "KnowledgeDocument"
    WHERE "sourceType"::text IN ('PDF', 'URL')
  ) THEN
    RAISE EXCEPTION 'Cannot restrict DocumentSource: PDF/URL knowledge documents still exist.';
  END IF;
END $$;

ALTER TYPE "DocumentSource" RENAME TO "DocumentSource_old";

CREATE TYPE "DocumentSource" AS ENUM ('TEXT', 'CSV', 'TXT');

ALTER TABLE "KnowledgeDocument"
ALTER COLUMN "sourceType" TYPE "DocumentSource"
USING "sourceType"::text::"DocumentSource";

DROP TYPE "DocumentSource_old";
