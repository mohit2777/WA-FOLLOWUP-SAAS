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

export function isMissingColumnError(
  error: unknown,
  ...identifiers: string[]
) {
  const matchesIdentifier = (value: unknown) => {
    const loweredValue = String(value || "").toLowerCase();
    if (identifiers.length === 0) {
      return Boolean(loweredValue);
    }

    return identifiers.some((identifier) =>
      loweredValue.includes(identifier.toLowerCase())
    );
  };

  if (isPrismaKnownRequestError(error)) {
    if (error.code === "P2022") {
      return matchesIdentifier(error.meta?.column);
    }

    if (error.code === "P2010") {
      const rawCode = String(error.meta?.code || "");
      const rawMessage = String(error.meta?.message || error.message || "");
      return (
        rawCode === "42703" ||
        rawMessage.toLowerCase().includes("does not exist")
      ) && matchesIdentifier(rawMessage);
    }

    return false;
  }

  const message = error instanceof Error ? error.message : String(error || "");
  return (
    message.toLowerCase().includes("does not exist") &&
    matchesIdentifier(message)
  );
}
