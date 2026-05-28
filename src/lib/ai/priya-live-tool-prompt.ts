import type { SystemPromptLayer } from "@/lib/ai/prompting";

export const PRIYA_LIVE_TOOL_NAMES = [
  "lookupLeadContext",
  "lookupKnowledge",
  "requestImageSend",
  "requestHumanHandoff",
  "finalizePriyaWhatsAppTurn",
] as const;

export function buildDirectPriyaLiveToolSystemPrompt(basePrompt: string) {
  return [basePrompt, "", buildDirectPriyaLiveToolInstructionLayer()].join("\n");
}

export function buildDirectPriyaLiveToolInstructionLayer() {
  return [
    "LIVE PRIYA TOOL MODE: Direct Priya live-tool WhatsApp turn.",
    "- You may execute only these app-owned tools: lookupLeadContext, lookupKnowledge, requestImageSend, requestHumanHandoff.",
    "- Use tools yourself when the latest lead message needs memory, factual workspace knowledge, an image, or human handoff.",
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
        input.appInstructionPrompt || buildDirectPriyaLiveToolInstructionLayer(),
    },
  ];
}
