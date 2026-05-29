import axios, { AxiosError, AxiosInstance } from "axios";
import crypto from "crypto";
import { shouldUseMockService } from "@/lib/mock-mode";

const WHATSAPP_API_URL = "https://graph.facebook.com/v21.0";
const YCLOUD_API_URL = "https://api.ycloud.com/v2";
export const YCLOUD_SEND_DIRECTLY_PATH = "/whatsapp/messages/sendDirectly";
const DEFAULT_WHATSAPP_API_TIMEOUT_MS = 12_000;

type WhatsAppApiErrorPayload = {
  error?: {
    message?: string;
    type?: string;
    code?: number | string;
    error_subcode?: number | string;
    error_user_title?: string;
    error_user_msg?: string;
    fbtrace_id?: string;
  };
};

type YCloudApiErrorPayload = {
  error?: {
    message?: string;
    code?: number | string;
    type?: string;
    whatsappApiError?: unknown;
  };
  whatsappApiError?: unknown;
  message?: string;
};

function formatWhatsAppApiError(error: unknown) {
  if (error instanceof AxiosError) {
    const response = error.response;
    const payload = response?.data as WhatsAppApiErrorPayload | undefined;
    const providerError = payload?.error;

    return [
      providerError?.message || error.message || "WhatsApp API request failed",
      response?.status ? `(status ${response.status})` : "",
      providerError?.code ? `code ${providerError.code}` : "",
      providerError?.error_subcode
        ? `subcode ${providerError.error_subcode}`
        : "",
      providerError?.type ? `type ${providerError.type}` : "",
      providerError?.error_user_title || "",
      providerError?.error_user_msg || "",
      providerError?.fbtrace_id ? `trace ${providerError.fbtrace_id}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }

  return error instanceof Error ? error.message : String(error);
}

function formatYCloudApiError(error: unknown) {
  if (error instanceof AxiosError) {
    const response = error.response;
    const payload = response?.data as YCloudApiErrorPayload | undefined;
    const providerError = payload?.error;
    const whatsappApiError =
      providerError?.whatsappApiError || payload?.whatsappApiError;

    return [
      providerError?.message ||
        payload?.message ||
        error.message ||
        "YCloud WhatsApp API request failed",
      response?.status ? `(status ${response.status})` : "",
      providerError?.code ? `code ${providerError.code}` : "",
      providerError?.type ? `type ${providerError.type}` : "",
      whatsappApiError
        ? `whatsappApiError ${JSON.stringify(whatsappApiError).slice(0, 800)}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }

  return error instanceof Error ? error.message : String(error);
}

export interface WhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  image?: WhatsAppMediaPayload;
  audio?: WhatsAppMediaPayload;
  video?: WhatsAppMediaPayload;
  document?: WhatsAppMediaPayload;
  sticker?: WhatsAppMediaPayload;
  location?: WhatsAppLocationPayload;
  contacts?: WhatsAppContactCard[];
  interactive?: WhatsAppInteractivePayload;
  button?: WhatsAppButtonPayload;
  reaction?: WhatsAppReactionPayload;
}

export interface WhatsAppMediaPayload {
  id?: string;
  mime_type?: string;
  sha256?: string;
  caption?: string;
  filename?: string;
  voice?: boolean;
}

export interface WhatsAppLocationPayload {
  latitude?: number;
  longitude?: number;
  name?: string;
  address?: string;
  url?: string;
}

export interface WhatsAppContactCard {
  name?: {
    formatted_name?: string;
    first_name?: string;
    last_name?: string;
  };
  phones?: Array<{
    phone?: string;
    wa_id?: string;
    type?: string;
  }>;
  emails?: Array<{
    email?: string;
    type?: string;
  }>;
  org?: {
    company?: string;
    department?: string;
    title?: string;
  };
  urls?: Array<{
    url?: string;
    type?: string;
  }>;
}

export interface WhatsAppInteractivePayload {
  type?: string;
  button_reply?: {
    id?: string;
    title?: string;
  };
  list_reply?: {
    id?: string;
    title?: string;
    description?: string;
  };
}

export interface WhatsAppButtonPayload {
  text?: string;
  payload?: string;
}

export interface WhatsAppReactionPayload {
  message_id?: string;
  emoji?: string;
}

export interface WhatsAppWebhookPayload {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: Array<{ profile: { name: string }; wa_id: string }>;
        messages?: WhatsAppMessage[];
        statuses?: Array<{
          id: string;
          status: string;
          timestamp: string;
          recipient_id: string;
        }>;
      };
      field: string;
    }>;
  }>;
}

export type WhatsAppOutboundMediaType = "image" | "video" | "audio" | "document";

export type WhatsAppOutboundMediaMessage = {
  type: WhatsAppOutboundMediaType;
  url: string;
  caption?: string | null;
  fileName?: string | null;
};

export type WhatsAppProvider = "META" | "YCLOUD";

export type WhatsAppClientConfig = {
  provider?: string | null;
  accessToken?: string | null;
  phoneNumberId?: string | null;
  ycloudApiKey?: string | null;
  ycloudFromPhone?: string | null;
};

export interface WhatsAppOutboundClient {
  provider: WhatsAppProvider | "MOCK";
  sendTextMessage(to: string, text: string): Promise<string>;
  sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode?: string,
    components?: any[]
  ): Promise<string>;
  sendImageMessage(
    to: string,
    imageUrl: string,
    caption?: string
  ): Promise<string>;
  sendMediaMessage(
    to: string,
    media: WhatsAppOutboundMediaMessage
  ): Promise<string>;
  markAsRead(messageId: string): Promise<void>;
  getProfilePictureUrl(phoneNumber: string): Promise<string | null>;
}

export class WhatsAppClient {
  private client: AxiosInstance;
  private phoneNumberId: string;
  readonly provider = "META" as const;

  constructor(accessToken: string, phoneNumberId: string) {
    this.phoneNumberId = phoneNumberId;
    this.client = axios.create({
      baseURL: WHATSAPP_API_URL,
      timeout: getWhatsAppApiTimeoutMs(),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });
  }

  async sendTextMessage(to: string, text: string): Promise<string> {
    const body = String(text || "").trim();
    if (!body) {
      throw new Error("WhatsApp text send blocked: message body is empty");
    }

    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body },
        }
      );
      return response.data.messages[0].id;
    } catch (error) {
      throw new Error(`WhatsApp text send failed: ${formatWhatsAppApiError(error)}`);
    }
  }

  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string = "en",
    components?: any[]
  ): Promise<string> {
    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: languageCode },
            ...(components && { components }),
          },
        }
      );
      return response.data.messages[0].id;
    } catch (error) {
      throw new Error(
        `WhatsApp template send failed: ${formatWhatsAppApiError(error)}`
      );
    }
  }

  async sendImageMessage(
    to: string,
    imageUrl: string,
    caption?: string
  ): Promise<string> {
    return this.sendMediaMessage(to, {
      type: "image",
      url: imageUrl,
      caption,
    });
  }

  async sendMediaMessage(
    to: string,
    media: WhatsAppOutboundMediaMessage
  ): Promise<string> {
    const mediaUrl = String(media.url || "").trim();
    if (!mediaUrl) {
      throw new Error("WhatsApp media send blocked: media URL is empty");
    }

    const caption = media.caption?.trim();
    const fileName = media.fileName?.trim();
    const payload: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to,
      type: media.type,
      [media.type]: {
        link: mediaUrl,
        ...(caption && media.type !== "audio" ? { caption } : {}),
        ...(fileName && media.type === "document" ? { filename: fileName } : {}),
      },
    };

    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        payload
      );
      return response.data.messages[0].id;
    } catch (error) {
      throw new Error(
        `WhatsApp ${media.type} send failed: ${formatWhatsAppApiError(error)}`
      );
    }
  }

  async markAsRead(messageId: string): Promise<void> {
    await this.client.post(`/${this.phoneNumberId}/messages`, {
      messaging_product: "whatsapp",
      status: "read",
      message_id: messageId,
    });
  }

  async getProfilePictureUrl(phoneNumber: string): Promise<string | null> {
    try {
      const response = await this.client.get(`/${phoneNumber}/`, {
        params: { fields: "profile_pic" },
      });
      return response.data?.profile_pic || null;
    } catch {
      return null;
    }
  }

  static verifyWebhookSignature(
    payload: string,
    signature: string,
    appSecret: string
  ): boolean {
    if (!signature || !appSecret) {
      return false;
    }

    const expectedSignature = crypto
      .createHmac("sha256", appSecret)
      .update(payload)
      .digest("hex");
    const expected = Buffer.from(`sha256=${expectedSignature}`);
    const actual = Buffer.from(signature);

    return (
      actual.length === expected.length &&
      crypto.timingSafeEqual(expected, actual)
    );
  }

  static parseWebhook(body: WhatsAppWebhookPayload) {
    const results: Array<{
      phoneNumberId: string;
      message?: WhatsAppMessage;
      contactName?: string;
      contactPhone?: string;
    }> = [];

    for (const entry of body.entry) {
      for (const change of entry.changes) {
        if (change.field !== "messages") continue;
        const value = change.value;

        if (value.messages) {
          for (const message of value.messages) {
            const contact = value.contacts?.find(
              (c) => c.wa_id === message.from
            );
            results.push({
              phoneNumberId: value.metadata.phone_number_id,
              message,
              contactName: contact?.profile.name,
              contactPhone: message.from,
            });
          }
        }
      }
    }
    return results;
  }
}

class YCloudWhatsAppClient implements WhatsAppOutboundClient {
  private client: AxiosInstance;
  private fromPhone: string;
  readonly provider = "YCLOUD" as const;

  constructor(apiKey: string, fromPhone: string) {
    this.fromPhone = normalizeYCloudPhone(fromPhone);
    this.client = axios.create({
      baseURL: YCLOUD_API_URL,
      timeout: getWhatsAppApiTimeoutMs(),
      headers: {
        "X-API-Key": apiKey,
        "Content-Type": "application/json",
      },
    });
  }

  async sendTextMessage(to: string, text: string): Promise<string> {
    const body = String(text || "").trim();
    if (!body) {
      throw new Error("YCloud WhatsApp text send blocked: message body is empty");
    }

    return this.sendDirectly("text", normalizeYCloudPhone(to), {
      text: { body },
    });
  }

  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string = "en",
    components?: any[]
  ): Promise<string> {
    const name = String(templateName || "").trim();
    if (!name) {
      throw new Error("YCloud WhatsApp template send blocked: template name is empty");
    }

    return this.sendDirectly("template", normalizeYCloudPhone(to), {
      template: {
        name,
        language: { code: languageCode || "en" },
        ...(components && components.length > 0 ? { components } : {}),
      },
    });
  }

  async sendImageMessage(
    to: string,
    imageUrl: string,
    caption?: string
  ): Promise<string> {
    return this.sendMediaMessage(to, {
      type: "image",
      url: imageUrl,
      caption,
    });
  }

  async sendMediaMessage(
    to: string,
    media: WhatsAppOutboundMediaMessage
  ): Promise<string> {
    const mediaUrl = String(media.url || "").trim();
    if (!mediaUrl) {
      throw new Error("YCloud WhatsApp media send blocked: media URL is empty");
    }

    const caption = media.caption?.trim();
    const fileName = media.fileName?.trim();
    return this.sendDirectly(media.type, normalizeYCloudPhone(to), {
      [media.type]: {
        link: mediaUrl,
        ...(caption && media.type !== "audio" ? { caption } : {}),
        ...(fileName && media.type === "document" ? { filename: fileName } : {}),
      },
    });
  }

  async markAsRead(): Promise<void> {
    return undefined;
  }

  async getProfilePictureUrl(): Promise<string | null> {
    return null;
  }

  private async sendDirectly(
    type: "text" | "template" | WhatsAppOutboundMediaType,
    to: string,
    payload: Record<string, unknown>
  ) {
    const externalId = buildYCloudExternalId(type);

    try {
      const response = await this.client.post(YCLOUD_SEND_DIRECTLY_PATH, {
        from: this.fromPhone,
        to,
        type,
        ...payload,
        externalId,
      });
      return extractYCloudMessageId(response.data) || `ycloud_${externalId}`;
    } catch (error) {
      throw new Error(
        `YCloud WhatsApp ${type} send failed: ${formatYCloudApiError(error)}`
      );
    }
  }
}

function getWhatsAppApiTimeoutMs() {
  const configured = Number(process.env.WHATSAPP_API_TIMEOUT_MS || "");
  if (Number.isFinite(configured) && configured >= 3000) {
    return Math.min(30000, Math.round(configured));
  }

  return DEFAULT_WHATSAPP_API_TIMEOUT_MS;
}

export function createWhatsAppClient(
  accessToken: string,
  phoneNumberId: string
): WhatsAppOutboundClient {
  if (shouldUseMockService(accessToken) || shouldUseMockService(phoneNumberId)) {
    return createMockWhatsAppClient();
  }

  if (!accessToken?.trim() || !phoneNumberId?.trim()) {
    throw new Error("Meta WhatsApp access token and phone number ID are required.");
  }

  return new WhatsAppClient(accessToken, phoneNumberId);
}

export function createWhatsAppClientFromConfig(
  config: WhatsAppClientConfig
): WhatsAppOutboundClient {
  const provider = normalizeWhatsAppProvider(config.provider);

  if (provider === "YCLOUD") {
    const apiKey = config.ycloudApiKey?.trim();
    const fromPhone = config.ycloudFromPhone?.trim();

    if (shouldUseMockService(apiKey) || shouldUseMockService(fromPhone)) {
      return createMockWhatsAppClient("YCLOUD");
    }

    if (!apiKey || !fromPhone) {
      throw new Error(
        "YCloud WhatsApp API key and sender phone number are required."
      );
    }

    return new YCloudWhatsAppClient(apiKey, fromPhone);
  }

  return createWhatsAppClient(
    config.accessToken || "",
    config.phoneNumberId || ""
  );
}

export function normalizeWhatsAppProvider(value: unknown): WhatsAppProvider {
  return String(value || "").toUpperCase() === "YCLOUD" ? "YCLOUD" : "META";
}

export function hasUsableWhatsAppSendConfig(config?: WhatsAppClientConfig | null) {
  if (!config) {
    return false;
  }

  const provider = normalizeWhatsAppProvider(config.provider);
  if (provider === "YCLOUD") {
    return Boolean(config.ycloudApiKey?.trim() && config.ycloudFromPhone?.trim());
  }

  return Boolean(config.accessToken?.trim() && config.phoneNumberId?.trim());
}

function createMockWhatsAppClient(
  provider: WhatsAppProvider | "MOCK" = "MOCK"
): WhatsAppOutboundClient {
  return {
    provider,
    sendTextMessage: async () => `mock_wa_${Date.now()}`,
    sendTemplateMessage: async () => `mock_wa_tpl_${Date.now()}`,
    sendImageMessage: async () => `mock_wa_img_${Date.now()}`,
    sendMediaMessage: async () => `mock_wa_media_${Date.now()}`,
    markAsRead: async () => undefined,
    getProfilePictureUrl: async () => null,
  };
}

function normalizeYCloudPhone(value: string) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return trimmed;
  }

  const digits = trimmed.replace(/\D/g, "");
  return digits ? `+${digits}` : trimmed;
}

function buildYCloudExternalId(type: string) {
  return [
    "lf",
    "ycloud",
    type,
    Date.now().toString(36),
    crypto.randomBytes(6).toString("hex"),
  ].join("_");
}

function extractYCloudMessageId(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const data = payload as Record<string, any>;
  return (
    readString(data.id) ||
    readString(data.whatsappMessage?.id) ||
    readString(data.message?.id) ||
    readString(data.messages?.[0]?.id) ||
    readString(data.whatsappApiResponse?.messages?.[0]?.id) ||
    null
  );
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}
