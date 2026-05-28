export const MEMORY_REFRESH_FAILED_SOURCE = "MEMORY_REFRESH_FAILED";
export const MEMORY_REBUILD_SOURCE = "MEMORY_REBUILD";
export const MEMORY_REBUILD_FAILED_SOURCE = "MEMORY_REBUILD_FAILED";

export const MEMORY_FAILURE_SOURCES = [
  MEMORY_REFRESH_FAILED_SOURCE,
  MEMORY_REBUILD_FAILED_SOURCE,
] as const;

export type LeadMemoryRefreshMode = "light" | "full";

export function normalizeLeadMemoryRefreshMode(
  value: unknown
): LeadMemoryRefreshMode {
  return value === "full" ? "full" : "light";
}

export function formatMemoryError(error: unknown) {
  return error instanceof Error ? error.message : String(error || "Unknown error");
}

export function truncateMemoryEventText(value: string, maxLength = 220) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, Math.max(0, maxLength - 3))}...`
    : normalized;
}
