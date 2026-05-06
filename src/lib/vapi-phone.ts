const E164_PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;

export function normalizeVapiCustomerNumber(phone: string) {
  const trimmed = phone.trim();
  if (!trimmed) {
    return null;
  }

  const compact = trimmed.replace(/[^\d+]/g, "");
  const internationalPrefix = compact.startsWith("00")
    ? `+${compact.slice(2)}`
    : compact;
  const normalized = internationalPrefix.startsWith("+")
    ? `+${internationalPrefix.replace(/\D/g, "")}`
    : `+${internationalPrefix.replace(/\D/g, "")}`;

  return E164_PHONE_PATTERN.test(normalized) ? normalized : null;
}
