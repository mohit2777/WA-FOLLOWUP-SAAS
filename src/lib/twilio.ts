import twilio from "twilio";

let _client: twilio.Twilio | null = null;

function getTwilioClient(): twilio.Twilio {
  if (!_client) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token) {
      throw new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required");
    }
    _client = twilio(sid, token);
  }
  return _client;
}

// Country code → ISO mapping for Twilio API
const COUNTRY_CODES: Record<string, { iso: string; name: string; prefix: string }> = {
  US: { iso: "US", name: "United States", prefix: "+1" },
  GB: { iso: "GB", name: "United Kingdom", prefix: "+44" },
  IN: { iso: "IN", name: "India", prefix: "+91" },
  CA: { iso: "CA", name: "Canada", prefix: "+1" },
  AU: { iso: "AU", name: "Australia", prefix: "+61" },
  DE: { iso: "DE", name: "Germany", prefix: "+49" },
  FR: { iso: "FR", name: "France", prefix: "+33" },
  SG: { iso: "SG", name: "Singapore", prefix: "+65" },
  AE: { iso: "AE", name: "UAE", prefix: "+971" },
  JP: { iso: "JP", name: "Japan", prefix: "+81" },
  BR: { iso: "BR", name: "Brazil", prefix: "+55" },
  MX: { iso: "MX", name: "Mexico", prefix: "+52" },
  PH: { iso: "PH", name: "Philippines", prefix: "+63" },
  ID: { iso: "ID", name: "Indonesia", prefix: "+62" },
  TH: { iso: "TH", name: "Thailand", prefix: "+66" },
  ZA: { iso: "ZA", name: "South Africa", prefix: "+27" },
  NL: { iso: "NL", name: "Netherlands", prefix: "+31" },
  IT: { iso: "IT", name: "Italy", prefix: "+39" },
  ES: { iso: "ES", name: "Spain", prefix: "+34" },
  SE: { iso: "SE", name: "Sweden", prefix: "+46" },
  IE: { iso: "IE", name: "Ireland", prefix: "+353" },
  IL: { iso: "IL", name: "Israel", prefix: "+972" },
  PL: { iso: "PL", name: "Poland", prefix: "+48" },
  MY: { iso: "MY", name: "Malaysia", prefix: "+60" },
};

export function getSupportedCountries() {
  return Object.entries(COUNTRY_CODES).map(([code, info]) => ({
    code,
    ...info,
  }));
}

/**
 * Search for available phone numbers in a given country.
 */
export async function searchAvailableNumbers(
  countryCode: string,
  options: { areaCode?: number; limit?: number; type?: "local" | "tollFree" | "mobile" } = {}
) {
  const client = getTwilioClient();
  const limit = Math.min(options.limit || 10, 20);
  const type = options.type || "local";

  const searchParams: any = {
    limit,
    voiceEnabled: true,
  };

  if (options.areaCode) {
    searchParams.areaCode = options.areaCode;
  }

  let numbers;
  if (type === "tollFree") {
    numbers = await client.availablePhoneNumbers(countryCode).tollFree.list(searchParams);
  } else if (type === "mobile") {
    numbers = await client.availablePhoneNumbers(countryCode).mobile.list(searchParams);
  } else {
    numbers = await client.availablePhoneNumbers(countryCode).local.list(searchParams);
  }

  return numbers.map((n) => ({
    phoneNumber: n.phoneNumber,
    friendlyName: n.friendlyName,
    locality: n.locality || null,
    region: n.region || null,
    isoCountry: n.isoCountry,
    capabilities: {
      voice: n.capabilities.voice,
      sms: n.capabilities.sms,
    },
  }));
}

/**
 * Purchase a phone number and optionally set a friendly name.
 */
export async function purchaseNumber(phoneNumber: string, friendlyName?: string) {
  const client = getTwilioClient();

  const purchased = await client.incomingPhoneNumbers.create({
    phoneNumber,
    friendlyName: friendlyName || `LeadFlow-${phoneNumber}`,
  });

  return {
    sid: purchased.sid,
    phoneNumber: purchased.phoneNumber,
    friendlyName: purchased.friendlyName,
  };
}

/**
 * List all phone numbers owned by the Twilio account.
 */
export async function listOwnedNumbers() {
  const client = getTwilioClient();
  const numbers = await client.incomingPhoneNumbers.list({ limit: 50 });

  return numbers.map((n) => ({
    sid: n.sid,
    phoneNumber: n.phoneNumber,
    friendlyName: n.friendlyName,
    dateCreated: n.dateCreated,
  }));
}

/**
 * Release (delete) a phone number.
 */
export async function releaseNumber(sid: string) {
  const client = getTwilioClient();
  await client.incomingPhoneNumbers(sid).remove();
}

/**
 * Register caller ID for anti-spam (CNAM).
 */
export async function registerCallerId(phoneNumber: string, friendlyName: string) {
  const client = getTwilioClient();
  try {
    await client.validationRequests.create({
      phoneNumber,
      friendlyName,
    });
  } catch {
    // Non-critical — caller ID registration may require verification call
  }
}
