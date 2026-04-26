export function isMockValue(value?: string | null) {
  const normalized = String(value || "").trim().toLowerCase();

  if (!normalized) {
    return true;
  }

  return (
    normalized === "test" ||
    normalized === "mock" ||
    normalized === "simulate" ||
    normalized.startsWith("test_") ||
    normalized.startsWith("mock_") ||
    normalized.startsWith("sim_") ||
    normalized.includes("placeholder")
  );
}

export function isNonProduction() {
  return process.env.NODE_ENV !== "production";
}

export function shouldUseMockService(value?: string | null) {
  return isNonProduction() && isMockValue(value);
}
