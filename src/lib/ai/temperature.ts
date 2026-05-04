import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "aiTemperatureGuard" });

function normalizeModelId(model: string | null | undefined) {
  const trimmed = (model || "").trim().toLowerCase();
  if (!trimmed) {
    return "";
  }

  return trimmed.split("/").pop() || trimmed;
}

export function shouldSendTemperature(model: string | null | undefined) {
  const normalized = normalizeModelId(model);
  if (!normalized) {
    return true;
  }

  // Some reasoning/new-generation models only accept their provider default.
  return !(
    normalized.startsWith("gpt-5") ||
    normalized.startsWith("o1") ||
    normalized.startsWith("o3") ||
    normalized.startsWith("o4")
  );
}

function collectErrorMessages(error: unknown) {
  const messages: string[] = [];

  if (error instanceof Error && error.message) {
    messages.push(error.message);
  }

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const directMessage = record.message;
    if (typeof directMessage === "string") {
      messages.push(directMessage);
    }

    const nestedError = record.error;
    if (nestedError && typeof nestedError === "object") {
      const nestedMessage = (nestedError as Record<string, unknown>).message;
      if (typeof nestedMessage === "string") {
        messages.push(nestedMessage);
      }
    }
  }

  if (typeof error === "string") {
    messages.push(error);
  }

  return messages.join(" ").toLowerCase();
}

export function isUnsupportedTemperatureError(error: unknown) {
  const message = collectErrorMessages(error);
  return (
    message.includes("unsupported parameter") &&
    message.includes("temperature")
  ) || (
    message.includes("temperature") &&
    (message.includes("not supported") ||
      message.includes("does not support") ||
      message.includes("unsupported value") ||
      message.includes("only the default"))
  );
}

export async function executeWithOptionalTemperature<T>(input: {
  provider: string;
  model: string | null | undefined;
  temperature: number;
  operation: string;
  execute: (includeTemperature: boolean) => Promise<T>;
}) {
  const includeTemperature = shouldSendTemperature(input.model);

  try {
    return await input.execute(includeTemperature);
  } catch (error) {
    if (!includeTemperature || !isUnsupportedTemperatureError(error)) {
      throw error;
    }

    logger.warn("temperatureParameterRejected.retryingWithoutTemperature", {
      provider: input.provider,
      model: input.model,
      operation: input.operation,
    });

    return input.execute(false);
  }
}
