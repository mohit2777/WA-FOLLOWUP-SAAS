import type { QualificationResult } from "@/lib/ai/qualify";

export type WhatsAppFastPathHistoryEntry = {
  role: "user" | "assistant" | "system";
  content: string;
};

export function buildContextualShortReplyQualificationResult(
  message: string,
  conversationHistory: WhatsAppFastPathHistoryEntry[]
): QualificationResult | null {
  const isClarificationNudge =
    isAffirmativeContinuation(message) ||
    isSimpleAcknowledgement(message) ||
    isSimpleGreeting(message);
  if (!isClarificationNudge) {
    return null;
  }

  const lastAssistantMessage =
    [...conversationHistory]
      .reverse()
      .find((entry) => entry.role === "assistant")?.content || "";
  if (!lastAssistantMessage || !isPropertyIntentChoicePrompt(lastAssistantMessage)) {
    return null;
  }

  return {
    score: 38,
    status: "NEEDS_MORE_INFO",
    reasoning:
      "Fast path used for a short reply to the initial property-intent choice prompt; the lead still needs to choose buy, rent/lease, or property-management.",
    extractedInfo: {
      needs: ["property requirement clarification"],
    },
    nextAction: "ASK_MORE",
    suggestedResponse:
      "Got it. Which one should I help with first: buying, rent/lease, or property-management?",
    assetId: null,
  };
}

export function isPropertyIntentChoicePrompt(message: string) {
  return /\b(are you looking to buy|looking to buy,\s*rent\/lease|buying,\s*rent\/lease,\s*or property-management|buy,\s*rent\/lease|rent\/lease,\s*or need property-management|need property-management help|which one should i help with first|are you exploring a property to buy|exploring a property to buy,\s*rent\/lease,\s*or manage)\b/i.test(
    message
  );
}

function isAffirmativeContinuation(message: string) {
  return /^(yes|yeah|yep|sure|ok|okay)(\s+(i|we)\s+(do|need|want))?(\s+please)?[\s!.]*$/i.test(
    message
  ) || /^(i|we)\s+(do|need|want)(\s+.+)?[\s!.]*$/i.test(message);
}

function isSimpleAcknowledgement(message: string) {
  return /^(ok+|okay|thanks?|thank you|great|nice|cool|sure|yes|yeah|yep|fine|good)[\s!.]*$/i.test(
    message
  );
}

function isSimpleGreeting(message: string) {
  return /^(hi+|hii+|hello+|helo+|helllo+|hey+|namaste|good\s+(morning|afternoon|evening))[\s!.]*$/i.test(
    message
  );
}
