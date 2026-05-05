import { NextResponse } from "next/server";

export type VapiToolCall = {
  id?: string;
  name?: string;
  arguments?: Record<string, unknown> | string;
  parameters?: Record<string, unknown> | string;
  function?: {
    name?: string;
    arguments?: Record<string, unknown> | string;
    parameters?: Record<string, unknown> | string;
  };
};

const MAX_TOOL_RESULT_CHARS = 3500;

export function getVapiToolCalls(message: unknown): VapiToolCall[] {
  const record = asRecord(message);
  const toolCallList = record?.toolCallList;
  return Array.isArray(toolCallList) ? (toolCallList as VapiToolCall[]) : [];
}

export function getVapiToolName(toolCall: VapiToolCall) {
  return toolCall.name || toolCall.function?.name || "";
}

export function getVapiToolArgs(toolCall: VapiToolCall) {
  const value =
    toolCall.arguments ||
    toolCall.parameters ||
    toolCall.function?.arguments ||
    toolCall.function?.parameters ||
    {};

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return asRecord(parsed) || {};
    } catch {
      return {};
    }
  }

  return asRecord(value) || {};
}

export function getVapiCallMetadata(message: unknown) {
  const record = asRecord(message);
  const call = asRecord(record?.call);
  return asRecord(call?.metadata) || {};
}

export function getVapiContextValue(
  message: unknown,
  toolCalls: VapiToolCall[],
  keys: string[],
  directBody?: unknown
) {
  const metadata = getVapiCallMetadata(message);
  const metadataValue = findStringValue(metadata, keys);
  if (metadataValue) {
    return metadataValue;
  }

  for (const toolCall of toolCalls) {
    const args = getVapiToolArgs(toolCall);
    const argValue = findStringValue(args, keys);
    if (argValue) {
      return argValue;
    }
  }

  const directBodyValue = findStringValue(asRecord(directBody) || {}, keys);
  if (directBodyValue) {
    return directBodyValue;
  }

  return null;
}

export function vapiToolResult(
  toolCall: VapiToolCall,
  result: unknown,
  name = getVapiToolName(toolCall)
) {
  return {
    name,
    toolCallId: toolCall.id,
    result: serializeVapiToolPayload(result),
  };
}

export function vapiToolError(
  toolCall: VapiToolCall,
  error: unknown,
  name = getVapiToolName(toolCall)
) {
  return {
    name,
    toolCallId: toolCall.id,
    error: toVapiErrorMessage(error),
  };
}

export function vapiToolResultsResponse(
  results: Array<ReturnType<typeof vapiToolResult> | ReturnType<typeof vapiToolError>>
) {
  return NextResponse.json({ results });
}

export function vapiToolErrorResponse(
  toolCalls: VapiToolCall[],
  toolName: string,
  error: unknown
) {
  const matchingToolCalls = toolCalls.filter(
    (toolCall) => getVapiToolName(toolCall) === toolName
  );

  if (matchingToolCalls.length === 0) {
    return NextResponse.json({ error }, { status: 400 });
  }

  return vapiToolResultsResponse(
    matchingToolCalls.map((toolCall) => vapiToolError(toolCall, error, toolName))
  );
}

export function serializeVapiToolPayload(value: unknown) {
  if (typeof value === "string") {
    return truncateSingleLine(value, MAX_TOOL_RESULT_CHARS);
  }

  try {
    return truncateSingleLine(JSON.stringify(value), MAX_TOOL_RESULT_CHARS);
  } catch {
    return truncateSingleLine(String(value), MAX_TOOL_RESULT_CHARS);
  }
}

export function toVapiErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return truncateSingleLine(error.message, 900);
  }

  if (typeof error === "string") {
    return truncateSingleLine(error, 900);
  }

  return truncateSingleLine("Tool execution failed.", 900);
}

function sanitizeSingleLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function truncateSingleLine(value: string, maxLength: number) {
  const clean = sanitizeSingleLine(value);
  if (clean.length <= maxLength) {
    return clean;
  }

  return `${clean.slice(0, maxLength - 3).trim()}...`;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function findStringValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}
