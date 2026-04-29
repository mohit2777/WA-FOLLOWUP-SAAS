import { Prisma } from "@prisma/client";

export function isPrismaKnownRequestError(
  error: unknown
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError;
}

export function isMissingTableError(
  error: unknown,
  ...identifiers: string[]
) {
  if (!isPrismaKnownRequestError(error) || error.code !== "P2021") {
    return false;
  }

  if (identifiers.length === 0) {
    return true;
  }

  const modelName = String(error.meta?.modelName || "");
  const tableName = String(error.meta?.table || "");

  return identifiers.some((identifier) => {
    const loweredIdentifier = identifier.toLowerCase();
    return (
      modelName.toLowerCase() === loweredIdentifier ||
      tableName.toLowerCase().endsWith(`.${loweredIdentifier}`) ||
      tableName.toLowerCase().includes(loweredIdentifier)
    );
  });
}
