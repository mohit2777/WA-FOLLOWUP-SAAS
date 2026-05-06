/**
 * Agent Decision — structured decision object produced after every AI turn.
 *
 * This captures what the system brain decided, why, and what data it used,
 * making every agent action inspectable and traceable.
 */

import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import type { LeadInteractionMemory } from "@/lib/lead-interaction-memory";

// ─── Types ────────────────────────────────────────────────────

export type IntentCategory =
  | "booking"
  | "inquiry"
  | "objection"
  | "greeting"
  | "continuity"
  | "property_search"
  | "asset_request"
  | "follow_up"
  | "escalation"
  | "other";

export type SelectedAction =
  | "whatsapp_reply"
  | "vapi_call"
  | "booking"
  | "sequence_enroll"
  | "human_handoff"
  | "no_action";

export type AgentDecision = {
  /** What the lead wants (e.g. "book_visit", "ask_pricing", "greeting") */
  detectedIntent: string;
  /** 0-100 confidence in the detected intent */
  confidence: number;
  /** High-level intent bucket */
  intentCategory: IntentCategory;

  /** What memory was available when the decision was made */
  memoryUsed: {
    hadDurableMemory: boolean;
    hadLastAssistantAction: boolean;
    totalPriorMessages: number;
    totalPriorCalls: number;
    isReturningLead: boolean;
  };

  /** What the system decided to do */
  selectedAction: SelectedAction;
  /** Short explanation of why this action was chosen */
  actionReason: string;
  /** What should happen next after this action */
  nextBestAction: string;
  /** Whether a human should review this decision */
  humanReviewNeeded: boolean;
  /** If review is needed, explain why */
  humanReviewReason: string | null;

  /** Post-action results */
  executedTools: string[];
  finalStatus: string;
  finalScore: number;
};

// ─── Builder ──────────────────────────────────────────────────

export function buildAgentDecision(input: {
  qualification: {
    status: string;
    score: number;
    nextAction?: string;
    reasoning?: string;
    suggestedResponse?: string;
  };
  executedTools: AgentToolExecutionRecord[];
  interactionMemory: LeadInteractionMemory | null;
  messageContent: string;
}): AgentDecision {
  const { qualification, executedTools, interactionMemory, messageContent } =
    input;

  const toolNames = executedTools.map((t) => t.name);
  const hasBooking = toolNames.includes("bookCustomerAppointment");
  const hasHandoff = toolNames.includes("requestHumanHandoff");
  const hasSequence = toolNames.includes("enrollDefaultFollowUpSequence");
  const hasKnowledge = toolNames.includes("lookupKnowledgeBase");
  const hasMemoryLookup = toolNames.includes("lookupInteractionMemory");

  // Detect the selected action from what actually happened
  let selectedAction: SelectedAction = "whatsapp_reply";
  let actionReason = "Normal WhatsApp reply after processing.";

  if (hasBooking) {
    selectedAction = "booking";
    actionReason = "Lead expressed booking intent and bookCustomerAppointment was executed.";
  } else if (hasHandoff) {
    selectedAction = "human_handoff";
    actionReason = "Escalated to human due to confidence, risk, or lead request.";
  } else if (hasSequence) {
    selectedAction = "sequence_enroll";
    actionReason = "Lead is interested but not ready to book; enrolled in nurture sequence.";
  }

  // Detect intent from message content + qualification
  const { detectedIntent, intentCategory, confidence } = detectIntent(
    messageContent,
    qualification,
    toolNames
  );

  // Determine if human review is needed
  const { humanReviewNeeded, humanReviewReason } = assessHumanReviewNeed(
    qualification,
    confidence,
    hasHandoff
  );

  return {
    detectedIntent,
    confidence,
    intentCategory,
    memoryUsed: {
      hadDurableMemory: Boolean(interactionMemory?.durableMemory?.summary),
      hadLastAssistantAction: Boolean(interactionMemory?.lastAssistantAction),
      totalPriorMessages: interactionMemory?.totals?.messageCount || 0,
      totalPriorCalls: interactionMemory?.totals?.callCount || 0,
      isReturningLead: (interactionMemory?.totals?.messageCount || 0) > 2,
    },
    selectedAction,
    actionReason,
    nextBestAction: qualification.nextAction || "CONTINUE",
    humanReviewNeeded,
    humanReviewReason,
    executedTools: toolNames,
    finalStatus: qualification.status,
    finalScore: qualification.score,
  };
}

// ─── Intent Detection ─────────────────────────────────────────

const INTENT_PATTERNS: Array<{
  pattern: RegExp;
  intent: string;
  category: IntentCategory;
}> = [
  { pattern: /\b(book|schedule|visit|site.?visit|call.?me|meet|appointment)\b/i, intent: "book_visit", category: "booking" },
  { pattern: /\b(price|pricing|cost|rate|budget|how.?much|emi|loan)\b/i, intent: "ask_pricing", category: "inquiry" },
  { pattern: /\b(2\s?bhk|3\s?bhk|1\s?bhk|4\s?bhk|flat|apartment|villa|plot)\b/i, intent: "property_search", category: "property_search" },
  { pattern: /\b(rent|lease|tenant|pg|paying.?guest)\b/i, intent: "rental_inquiry", category: "property_search" },
  { pattern: /\b(logo|brochure|image|photo|floor.?plan|map|creative)\b/i, intent: "asset_request", category: "asset_request" },
  { pattern: /\b(not.?interest|no.?thanks|stop|unsubscribe|don'?t.?want)\b/i, intent: "not_interested", category: "objection" },
  { pattern: /\b(what.?did.?you.?send|earlier|before|remember|previous|last.?time)\b/i, intent: "continuity_question", category: "continuity" },
  { pattern: /\b(human|person|manager|team|speak.?to|talk.?to.?someone)\b/i, intent: "escalation_request", category: "escalation" },
  { pattern: /^(hi|hello|hey|hii+|good\s?(morning|afternoon|evening))\b/i, intent: "greeting", category: "greeting" },
];

function detectIntent(
  messageContent: string,
  qualification: { status: string; nextAction?: string },
  toolNames: string[]
): { detectedIntent: string; intentCategory: IntentCategory; confidence: number } {
  const normalizedMessage = messageContent.toLowerCase().trim();

  // Check pattern matches
  for (const { pattern, intent, category } of INTENT_PATTERNS) {
    if (pattern.test(normalizedMessage)) {
      return {
        detectedIntent: intent,
        intentCategory: category,
        confidence: 75,
      };
    }
  }

  // Infer from qualification result
  if (qualification.nextAction === "BOOK_CALL") {
    return { detectedIntent: "booking_progression", intentCategory: "booking", confidence: 60 };
  }

  if (toolNames.includes("lookupKnowledgeBase")) {
    return { detectedIntent: "factual_question", intentCategory: "inquiry", confidence: 55 };
  }

  if (toolNames.includes("lookupInteractionMemory")) {
    return { detectedIntent: "continuity_question", intentCategory: "continuity", confidence: 65 };
  }

  // Default based on status
  switch (qualification.status) {
    case "QUALIFIED":
      return { detectedIntent: "qualification_complete", intentCategory: "inquiry", confidence: 50 };
    case "INTERESTED":
      return { detectedIntent: "showing_interest", intentCategory: "inquiry", confidence: 45 };
    case "NOT_INTERESTED":
      return { detectedIntent: "not_interested", intentCategory: "objection", confidence: 70 };
    default:
      return { detectedIntent: "general_inquiry", intentCategory: "other", confidence: 30 };
  }
}

function assessHumanReviewNeed(
  qualification: { status: string; score: number },
  confidence: number,
  hasHandoff: boolean
): { humanReviewNeeded: boolean; humanReviewReason: string | null } {
  if (hasHandoff) {
    return {
      humanReviewNeeded: true,
      humanReviewReason: "Agent explicitly requested human handoff.",
    };
  }

  if (confidence < 30) {
    return {
      humanReviewNeeded: true,
      humanReviewReason: `Low intent confidence (${confidence}%). Agent may have misunderstood the lead.`,
    };
  }

  if (qualification.score >= 80 && qualification.status === "QUALIFIED") {
    return {
      humanReviewNeeded: true,
      humanReviewReason: "High-value qualified lead (score ≥80). Human should validate and personally follow up.",
    };
  }

  return { humanReviewNeeded: false, humanReviewReason: null };
}
