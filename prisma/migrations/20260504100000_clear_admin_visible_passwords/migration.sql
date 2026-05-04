UPDATE "User"
SET "adminPasswordCiphertext" = NULL
WHERE "adminPasswordCiphertext" IS NOT NULL;
