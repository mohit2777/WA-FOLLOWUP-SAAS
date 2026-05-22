import type { LeadInteractionMemory } from "@/lib/lead-interaction-memory";

export function formatLeadMemoryPromptBlock(input: {
  interactionMemory: LeadInteractionMemory | null | undefined;
  leadStatus?: string;
  leadName?: string;
  heading?: string;
}) {
  const { interactionMemory, leadStatus, leadName, heading } = input;
  if (!interactionMemory) {
    return null;
  }

  const lines: string[] = heading ? [heading] : [];
  let hasContent = false;

  const lastAction = interactionMemory.lastAssistantAction;
  if (lastAction) {
    const actionParts = [`- Your last action: ${lastAction.kind || "reply"}`];
    if (lastAction.description) {
      actionParts.push(`  Preview: "${lastAction.description}"`);
    } else if (lastAction.content) {
      actionParts.push(`  Preview: "${lastAction.content.slice(0, 120)}"`);
    }
    if (lastAction.at) {
      actionParts.push(`  When: ${lastAction.at}`);
    }
    lines.push(...actionParts);
    hasContent = true;
  }

  if (leadStatus) {
    lines.push(`- Lead status: ${leadStatus}`);
    hasContent = true;
  }
  if (leadName && leadName !== "Unknown") {
    lines.push(`- Lead name: ${leadName}`);
    hasContent = true;
  }

  const durable = interactionMemory.durableMemory;
  if (durable?.summary) {
    lines.push(`- Conversation summary: ${durable.summary}`);
    hasContent = true;
  }
  if (durable?.latestUserIntent) {
    lines.push(`- Latest user intent: ${durable.latestUserIntent}`);
    hasContent = true;
  }
  if (durable?.relationshipStage) {
    lines.push(`- Relationship stage: ${durable.relationshipStage}`);
    hasContent = true;
  }
  if (durable?.nextBestAction) {
    lines.push(`- Suggested next step: ${durable.nextBestAction}`);
    hasContent = true;
  }
  const structuredFacts = formatStructuredFacts(durable?.extractedFacts);
  if (structuredFacts) {
    lines.push(`- Stored structured facts: ${structuredFacts}`);
    hasContent = true;
  }

  const totals = interactionMemory.totals;
  if (totals) {
    const countParts: string[] = [];
    if (totals.messageCount > 0) countParts.push(`${totals.messageCount} messages`);
    if (totals.callCount > 0) countParts.push(`${totals.callCount} calls`);
    if (totals.bookingCount > 0) countParts.push(`${totals.bookingCount} bookings`);
    if (countParts.length > 0) {
      lines.push(`- Interaction history: ${countParts.join(", ")}`);
      hasContent = true;
    }
  }

  if (!hasContent) {
    return null;
  }

  lines.push(
    "- RULE: Continue the conversation naturally from this context. Do NOT re-introduce yourself or repeat your greeting if you have already been talking with this lead."
  );

  return lines.join("\n");
}

function formatStructuredFacts(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }

  const record = value as Record<string, unknown>;
  const selected: Record<string, unknown> = {};
  for (const key of [
    "realEstateProfile",
    "realEstateQualification",
    "budget",
    "timeline",
    "needs",
    "objections",
    "latestBookingStart",
    "latestBookingStatus",
  ]) {
    if (record[key] !== undefined && record[key] !== null) {
      selected[key] = record[key];
    }
  }

  if (Object.keys(selected).length === 0) {
    return "";
  }

  try {
    const compact = JSON.stringify(selected);
    return compact.length > 900 ? `${compact.slice(0, 897)}...` : compact;
  } catch {
    return "";
  }
}
