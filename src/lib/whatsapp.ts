import axios, { AxiosInstance } from "axios";
import crypto from "crypto";
import { shouldUseMockService } from "@/lib/mock-mode";

const WHATSAPP_API_URL = "https://graph.facebook.com/v21.0";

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

export class WhatsAppClient {
  private client: AxiosInstance;
  private phoneNumberId: string;

  constructor(accessToken: string, phoneNumberId: string) {
    this.phoneNumberId = phoneNumberId;
    this.client = axios.create({
      baseURL: WHATSAPP_API_URL,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });
  }

  async sendTextMessage(to: string, text: string): Promise<string> {
    const response = await this.client.post(
      `/${this.phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text },
      }
    );
    return response.data.messages[0].id;
  }

  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string = "en",
    components?: any[]
  ): Promise<string> {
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
  }

  async sendImageMessage(
    to: string,
    imageUrl: string,
    caption?: string
  ): Promise<string> {
    const response = await this.client.post(
      `/${this.phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "image",
        image: {
          link: imageUrl,
          ...(caption ? { caption } : {}),
        },
      }
    );
    return response.data.messages[0].id;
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
    const expectedSignature = crypto
      .createHmac("sha256", appSecret)
      .update(payload)
      .digest("hex");
    return crypto.timingSafeEqual(
      Buffer.from(`sha256=${expectedSignature}`),
      Buffer.from(signature)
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

export function createWhatsAppClient(
  accessToken: string,
  phoneNumberId: string
) {
  if (shouldUseMockService(accessToken) || shouldUseMockService(phoneNumberId)) {
    return {
      sendTextMessage: async () => `mock_wa_${Date.now()}`,
      sendTemplateMessage: async () => `mock_wa_tpl_${Date.now()}`,
      sendImageMessage: async () => `mock_wa_img_${Date.now()}`,
      markAsRead: async () => undefined,
      getProfilePictureUrl: async () => null,
    };
  }

  return new WhatsAppClient(accessToken, phoneNumberId);
}
