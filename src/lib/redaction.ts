const SENSITIVE_TEXT_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /github_pat_[A-Za-z0-9_]+/g, label: "GITHUB_TOKEN" },
  { pattern: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g, label: "GITHUB_TOKEN" },
  { pattern: /\bsk-proj-[A-Za-z0-9_-]{20,}\b/g, label: "OPENAI_KEY" },
  { pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g, label: "API_KEY" },
  { pattern: /\bAIza[0-9A-Za-z_-]{20,}\b/g, label: "GOOGLE_KEY" },
  {
    pattern: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
    label: "JWT",
  },
];

export function redactSensitiveText(value: string) {
  return SENSITIVE_TEXT_PATTERNS.reduce(
    (output, entry) => output.replace(entry.pattern, `[REDACTED_${entry.label}]`),
    value
  );
}
