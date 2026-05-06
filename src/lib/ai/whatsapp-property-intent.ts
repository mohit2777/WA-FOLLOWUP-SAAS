export function normalizeWhatsAppIntentText(messageContent: string) {
  return String(messageContent || "")
    .trim()
    .replace(/\s+/g, " ");
}

export function hasPropertySearchIntent(messageContent: string) {
  const normalized = normalizeWhatsAppIntentText(messageContent).toLowerCase();
  return [
    "bhk",
    "rent",
    "lease",
    "buy",
    "purchase",
    "flat",
    "villa",
    "apartment",
    "property",
    "options",
    "option",
    "available",
    "availability",
    "budget",
  ].some((needle) => normalized.includes(needle));
}

export function buildPropertyNeedFallbackReply(latestUserMessage: string) {
  const message = normalizeWhatsAppIntentText(latestUserMessage);
  if (!message || !hasPropertySearchIntent(message)) {
    return "";
  }

  const lower = message.toLowerCase();
  const configuration = extractConfiguration(message);
  const purpose = lower.includes("rent") || lower.includes("lease")
    ? "to rent"
    : lower.includes("buy") || lower.includes("purchase")
      ? "to buy"
      : lower.includes("manage") || lower.includes("management")
        ? "for property management"
        : "";
  const needParts = [configuration, purpose].filter(Boolean);
  const need = needParts.length > 0 ? needParts.join(" ") : "property options";

  if (hasBudgetSignal(lower) && hasLocationSignal(lower)) {
    return `Got it - you need ${need}. I have noted the area and budget. Should I arrange a quick call or site-visit shortlist next?`;
  }

  if (hasLocationSignal(lower)) {
    return `Got it - you need ${need}. What budget range should I use to shortlist suitable options?`;
  }

  if (hasBudgetSignal(lower)) {
    return `Got it - you need ${need}. Which area or project location should I shortlist for you?`;
  }

  return `Got it - you need ${need}. Which area and budget range should I use to shortlist suitable options?`;
}

function extractConfiguration(message: string) {
  const bhkMatch = message.match(/\b([1-9])\s*(?:bhk|b h k)\b/i);
  if (bhkMatch) {
    return `${bhkMatch[1]} BHK`;
  }

  if (/\bvilla\b/i.test(message)) {
    return "a villa";
  }

  if (/\b(flat|apartment)\b/i.test(message)) {
    return "an apartment";
  }

  return "";
}

function hasBudgetSignal(message: string) {
  return /\b(\d+\s*(?:k|l|lac|lakh|cr|crore)|budget|under|below|around)\b/i.test(
    message
  );
}

function hasLocationSignal(message: string) {
  return /\b(hyderabad|kokapet|neopolis|financial district|gachibowli|hitec|madhapur|narsingi|tellapur|area|location)\b/i.test(
    message
  );
}
