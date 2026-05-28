import type { SystemPromptLayer } from "@/lib/ai/prompting";

export const PRIYA_LIVE_TOOL_NAMES = [
  "lookupLeadContext",
  "lookupKnowledge",
  "requestImageSend",
  "requestHumanHandoff",
  "finalizePriyaWhatsAppTurn",
] as const;

export type PriyaLiveToolName = (typeof PRIYA_LIVE_TOOL_NAMES)[number];

export function buildDirectPriyaLiveToolSystemPrompt(
  basePrompt: string,
  toolNames: readonly PriyaLiveToolName[] = PRIYA_LIVE_TOOL_NAMES,
) {
  return [
    basePrompt,
    "",
    buildDirectPriyaLiveToolInstructionLayer(toolNames),
  ].join("\n");
}

export function buildDirectPriyaLiveToolInstructionLayer(
  toolNames: readonly PriyaLiveToolName[] = PRIYA_LIVE_TOOL_NAMES,
) {
  const operationalTools = toolNames.filter(
    (toolName) => toolName !== "finalizePriyaWhatsAppTurn",
  );
  const operationalToolLine =
    operationalTools.length > 0
      ? `- Available app-owned tools for this turn: ${operationalTools.join(", ")}.`
      : "- No lookup, image, or handoff tool is available for this turn because the app already preloaded enough context.";

  return [
    "LIVE PRIYA TOOL MODE: Direct Priya live-tool WhatsApp turn.",
    operationalToolLine,
    "- Use an available tool only when the latest lead message needs memory, factual workspace knowledge, an image, or human handoff.",
    "- Do not put pending side effects only in final toolRequests. If a supported tool is needed, call it before finalizing.",
    "- Do not use tools for durable lead status, durable score, AI calls, bookings, consultant assignment, sequence enrollment, CRM sync, or workflow routing.",
    "- Always finish by calling finalizePriyaWhatsAppTurn exactly once with the simplified Priya JSON fields.",
    "- The app will send only the final reply field to WhatsApp and will validate every tool result.",
  ].join("\n");
}

export function buildDirectPriyaLiveToolPromptLayers(input: {
  workspacePrompt: string;
  appInstructionPrompt?: string;
}): SystemPromptLayer[] {
  return [
    {
      id: "workspace-priya-whatsapp",
      title: "Workspace-Editable Priya Layer",
      kind: "base_prompt",
      content: input.workspacePrompt,
    },
    {
      id: "app-bound-priya-live-tools",
      title: "App-Bound Priya Tool Contract",
      kind: "strict_rules",
      content:
        input.appInstructionPrompt ||
        buildDirectPriyaLiveToolInstructionLayer(),
    },
  ];
}
