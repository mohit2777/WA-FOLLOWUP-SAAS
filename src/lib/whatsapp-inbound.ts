import type { WhatsAppContactCard, WhatsAppMessage } from "@/lib/whatsapp";

export interface NormalizedWhatsAppInboundMessage {
  messageType: string;
  displayText: string;
  aiText: string;
  metadata?: Record<string, unknown>;
  shouldDispatchToAi: boolean;
  aiProcessingMode: "full_text" | "structured_text" | "metadata_only" | "ignore";
}

export function normalizeInboundWhatsAppMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const messageType = normalizeText(message.type)?.toLowerCase() || "unknown";

  if (messageType === "text") {
    const body = normalizeText(message.text?.body);
    const content = body || "[Empty WhatsApp text message]";

    return {
      messageType,
      displayText: content,
      aiText: body || content,
      shouldDispatchToAi: Boolean(body),
      aiProcessingMode: "full_text",
    };
  }

  switch (messageType) {
    case "image":
      return normalizeMediaPayload("image", message.image, {
        canMentionVisualLimit: true,
      });
    case "video":
      return normalizeMediaPayload("video", message.video, {
        canMentionVisualLimit: true,
      });
    case "audio":
      return normalizeMediaPayload("audio", message.audio, {
        needsTranscriptNotice: true,
      });
    case "document":
      return normalizeMediaPayload("document", message.document, {
        canMentionDocumentLimit: true,
      });
    case "sticker":
      return {
        messageType,
        displayText: "Shared a sticker on WhatsApp.",
        aiText:
          "Lead shared a sticker on WhatsApp. No text or business intent was included with the sticker.",
        metadata: {
          source: "whatsapp_webhook",
          messageType,
          aiNormalization: "sticker",
          sticker: {
            mediaId: normalizeText(message.sticker?.id),
            mimeType: normalizeText(message.sticker?.mime_type),
          },
        },
        shouldDispatchToAi: false,
        aiProcessingMode: "ignore",
      };
    case "location":
      return normalizeLocationMessage(message);
    case "contacts":
      return normalizeContactsMessage(message);
    case "interactive":
      return normalizeInteractiveMessage(message);
    case "button":
      return normalizeButtonMessage(message);
    case "reaction":
      return normalizeReactionMessage(message);
    default:
      return {
        messageType,
        displayText: `Shared a WhatsApp ${messageType} message.`,
        aiText: `Lead sent a WhatsApp ${messageType} message. The payload did not include normalizable text content, so ask a short clarifying question if needed.`,
        metadata: {
          source: "whatsapp_webhook",
          messageType,
          aiNormalization: "fallback",
        },
        shouldDispatchToAi: true,
        aiProcessingMode: "metadata_only",
      };
  }
}

type WhatsAppMediaPayload = {
  id?: string;
  mime_type?: string;
  sha256?: string;
  caption?: string;
  filename?: string;
  voice?: boolean;
};

function normalizeMediaPayload(
  mediaType: "image" | "video" | "audio" | "document",
  payload: WhatsAppMediaPayload | undefined,
  options: {
    canMentionVisualLimit?: boolean;
    canMentionDocumentLimit?: boolean;
    needsTranscriptNotice?: boolean;
  }
): NormalizedWhatsAppInboundMessage {
  const caption = normalizeText(payload?.caption);
  const fileName = normalizeText(payload?.filename);
  const mimeType = normalizeText(payload?.mime_type);
  const mediaId = normalizeText(payload?.id);
  const sha256 = normalizeText(payload?.sha256);

  const displayParts = [`Shared a WhatsApp ${mediaType}`];
  if (fileName) {
    displayParts.push(`named ${fileName}`);
  }
  if (caption) {
    displayParts.push(`with caption: "${caption}"`);
  }

  const aiLines = [`Lead shared a WhatsApp ${mediaType} message.`];
  if (caption) {
    aiLines.push(`Caption: ${caption}`);
  }
  if (fileName) {
    aiLines.push(`File name: ${fileName}`);
  }
  if (mimeType) {
    aiLines.push(`MIME type: ${mimeType}`);
  }
  if (options.canMentionVisualLimit) {
    aiLines.push(
      "This workflow only has the caption and file metadata. It does not inspect the actual visual contents."
    );
  }
  if (options.canMentionDocumentLimit) {
    aiLines.push(
      "This workflow only has the document metadata and caption. The file contents are not available in chat unless the document is also uploaded to the knowledge base."
    );
  }
  if (options.needsTranscriptNotice) {
    aiLines.push(
      "Audio transcription is not available in this workflow. If the lead's intent is unclear, ask for a short text summary or offer a human handoff."
    );
  }

  return {
    messageType: mediaType,
    displayText: `${displayParts.join(" ")}.`,
    aiText: aiLines.join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: mediaType,
      aiNormalization: "media_summary",
      media: {
        mediaId,
        caption,
        fileName,
        mimeType,
        sha256,
        voice: payload?.voice === true,
      },
    },
    shouldDispatchToAi: true,
    aiProcessingMode: caption ? "structured_text" : "metadata_only",
  };
}

function normalizeLocationMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const location = message.location;
  const name = normalizeText(location?.name);
  const address = normalizeText(location?.address);
  const latitude = typeof location?.latitude === "number" ? location.latitude : null;
  const longitude =
    typeof location?.longitude === "number" ? location.longitude : null;
  const coordinateText =
    latitude != null && longitude != null ? `${latitude}, ${longitude}` : null;

  const displayDetails = [name, address, coordinateText].filter(Boolean);
  const aiLines = ["Lead shared a location on WhatsApp."];
  if (name) {
    aiLines.push(`Location name: ${name}`);
  }
  if (address) {
    aiLines.push(`Address: ${address}`);
  }
  if (coordinateText) {
    aiLines.push(`Coordinates: ${coordinateText}`);
  }
  if (location?.url) {
    aiLines.push(`Map URL: ${location.url}`);
  }

  return {
    messageType: "location",
    displayText: displayDetails.length
      ? `Shared location: ${displayDetails.join(" | ")}`
      : "Shared a WhatsApp location.",
    aiText: aiLines.join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: "location",
      aiNormalization: "structured_location",
      location: {
        name,
        address,
        latitude,
        longitude,
        url: normalizeText(location?.url),
      },
    },
    shouldDispatchToAi: true,
    aiProcessingMode: "structured_text",
  };
}

function normalizeContactsMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const contacts = Array.isArray(message.contacts) ? message.contacts : [];
  const summaries = contacts.map(summarizeContactCard).filter(Boolean);
  const preview = summaries.slice(0, 3);
  const moreCount = Math.max(0, summaries.length - preview.length);

  const displayText =
    preview.length > 0
      ? `Shared contact${summaries.length > 1 ? "s" : ""}: ${preview.join(" | ")}${
          moreCount > 0 ? ` (+${moreCount} more)` : ""
        }`
      : "Shared a WhatsApp contact card.";

  return {
    messageType: "contacts",
    displayText,
    aiText: [
      "Lead shared contact details on WhatsApp.",
      preview.length > 0 ? `Contacts: ${preview.join(" | ")}` : "",
      moreCount > 0 ? `Additional contacts not shown in summary: ${moreCount}` : "",
    ]
      .filter(Boolean)
      .join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: "contacts",
      aiNormalization: "structured_contacts",
      contacts: contacts.map((contact) => ({
        formattedName:
          normalizeText(contact.name?.formatted_name) ||
          [normalizeText(contact.name?.first_name), normalizeText(contact.name?.last_name)]
            .filter(Boolean)
            .join(" ") ||
          null,
        phones: (contact.phones || []).map((phone) => ({
          phone: normalizeText(phone.phone),
          waId: normalizeText(phone.wa_id),
          type: normalizeText(phone.type),
        })),
        emails: (contact.emails || []).map((email) => ({
          email: normalizeText(email.email),
          type: normalizeText(email.type),
        })),
        company: normalizeText(contact.org?.company),
        title: normalizeText(contact.org?.title),
      })),
    },
    shouldDispatchToAi: true,
    aiProcessingMode: "structured_text",
  };
}

function normalizeInteractiveMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const interactive = message.interactive;
  const interactionType =
    normalizeText(interactive?.type)?.toLowerCase() || "interactive";
  const buttonTitle = normalizeText(interactive?.button_reply?.title);
  const buttonId = normalizeText(interactive?.button_reply?.id);
  const listTitle = normalizeText(interactive?.list_reply?.title);
  const listDescription = normalizeText(interactive?.list_reply?.description);
  const listId = normalizeText(interactive?.list_reply?.id);

  const choice =
    buttonTitle ||
    listTitle ||
    listDescription ||
    buttonId ||
    listId ||
    interactionType;

  const aiLines = ["Lead sent an interactive WhatsApp reply."];
  aiLines.push(`Interactive type: ${interactionType}`);
  if (buttonTitle) {
    aiLines.push(`Selected button: ${buttonTitle}`);
  }
  if (buttonId) {
    aiLines.push(`Button id: ${buttonId}`);
  }
  if (listTitle) {
    aiLines.push(`Selected list option: ${listTitle}`);
  }
  if (listDescription) {
    aiLines.push(`List description: ${listDescription}`);
  }
  if (listId) {
    aiLines.push(`List id: ${listId}`);
  }

  return {
    messageType: "interactive",
    displayText: `Selected an interactive option: ${choice}`,
    aiText: aiLines.join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: "interactive",
      aiNormalization: "interactive_reply",
      interactive: {
        type: interactionType,
        buttonReply: {
          id: buttonId,
          title: buttonTitle,
        },
        listReply: {
          id: listId,
          title: listTitle,
          description: listDescription,
        },
      },
    },
    shouldDispatchToAi: true,
    aiProcessingMode: "structured_text",
  };
}

function normalizeButtonMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const text = normalizeText(message.button?.text);
  const payload = normalizeText(message.button?.payload);
  const choice = text || payload || "button reply";

  return {
    messageType: "button",
    displayText: `Tapped a WhatsApp button: ${choice}`,
    aiText: [
      "Lead tapped a WhatsApp button reply.",
      text ? `Button text: ${text}` : "",
      payload ? `Button payload: ${payload}` : "",
    ]
      .filter(Boolean)
      .join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: "button",
      aiNormalization: "button_reply",
      button: {
        text,
        payload,
      },
    },
    shouldDispatchToAi: true,
    aiProcessingMode: "structured_text",
  };
}

function normalizeReactionMessage(
  message: WhatsAppMessage
): NormalizedWhatsAppInboundMessage {
  const emoji = normalizeText(message.reaction?.emoji) || "a reaction";
  const targetMessageId = normalizeText(message.reaction?.message_id);

  return {
    messageType: "reaction",
    displayText: `Reacted on WhatsApp with ${emoji}.`,
    aiText: [
      `Lead reacted on WhatsApp with ${emoji}.`,
      targetMessageId ? `Reacted to message id: ${targetMessageId}` : "",
    ]
      .filter(Boolean)
      .join(" "),
    metadata: {
      source: "whatsapp_webhook",
      messageType: "reaction",
      aiNormalization: "reaction",
      reaction: {
        emoji,
        targetMessageId,
      },
    },
    shouldDispatchToAi: false,
    aiProcessingMode: "ignore",
  };
}

function summarizeContactCard(contact: WhatsAppContactCard) {
  const name =
    normalizeText(contact.name?.formatted_name) ||
    [normalizeText(contact.name?.first_name), normalizeText(contact.name?.last_name)]
      .filter(Boolean)
      .join(" ");
  const phone = normalizeText(contact.phones?.[0]?.wa_id) || normalizeText(contact.phones?.[0]?.phone);
  const email = normalizeText(contact.emails?.[0]?.email);
  const company = normalizeText(contact.org?.company);

  const parts = [name, phone, email, company].filter(Boolean);
  return parts.join(" - ");
}

function normalizeText(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.replace(/\s+/g, " ").trim();
}
