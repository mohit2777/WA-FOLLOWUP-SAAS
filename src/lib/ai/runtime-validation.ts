import { chatCompletion, type ChatMessage, type LLMProvider } from "@/lib/ai/llm";
import { runToolAgent } from "@/lib/ai/chat-agent";
import type { QualificationResult } from "@/lib/ai/qualify";

type ValidationResult = {
  provider: LLMProvider;
  model: string;
  mode: "mock" | "live";
  directChatPreview: string;
  toolNames: string[];
};

function buildValidationConversation(): ChatMessage[] {
  return [
    {
      role: "user",
      content:
        "Please confirm you can send a WhatsApp reply through the required tools.",
    },
  ];
}

function buildValidationSystemPrompt() {
  return [
    "You are validating a WhatsApp chat agent runtime.",
    "You must call replyToLead first with a short message confirming readiness.",
    "You must then call finalizeConversationTurn exactly once.",
    "Do not answer in plain text without tools.",
  ].join("\n");
}

export async function validateWhatsAppAgentRuntime(input: {
  provider: LLMProvider;
  apiKey: string;
  model: string;
}): Promise<ValidationResult> {
  const directResponse = await chatCompletion(
    input.provider,
    input.apiKey,
    input.model,
    [
      {
        role: "system",
        content: "Reply with exactly: OK",
      },
      {
        role: "user",
        content: "Return the exact text OK.",
      },
    ],
    0
  );

  let stagedReply: string | null = null;
  const result = await runToolAgent<QualificationResult>({
    provider: input.provider,
    apiKey: input.apiKey,
    model: input.model,
    systemPrompt: buildValidationSystemPrompt(),
    conversationHistory: buildValidationConversation(),
    tools: [
      {
        name: "replyToLead",
        description:
          "Stage the exact WhatsApp reply. This must be called before finalization.",
        parameters: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
        execute: async (args) => {
          const message = String(args.message || "").trim();
          if (!message) {
            return {
              result: {
                accepted: false,
                error: "A non-empty reply message is required.",
              },
            };
          }

          stagedReply = message;
          return {
            result: {
              accepted: true,
              replyLength: message.length,
            },
          };
        },
      },
      {
        name: "finalizeConversationTurn",
        description:
          "Complete the validation after replyToLead has already staged the outbound WhatsApp reply.",
        parameters: {
          type: "object",
          properties: {
            score: { type: "integer" },
            status: { type: "string" },
            reasoning: { type: "string" },
            extractedInfo: {
              type: "object",
              properties: {},
              additionalProperties: false,
            },
            nextAction: { type: "string" },
          },
          required: [
            "score",
            "status",
            "reasoning",
            "extractedInfo",
            "nextAction",
          ],
          additionalProperties: false,
        },
        execute: async (args) => {
          if (!stagedReply) {
            return {
              result: {
                accepted: false,
                error:
                  "Call replyToLead before finalizeConversationTurn so the outbound WhatsApp reply is staged.",
              },
            };
          }

          return {
            result: {
              accepted: true,
            },
            stop: true,
            finalPayload: {
              score:
                Number.isFinite(Number(args.score)) && Number(args.score) > 0
                  ? Math.min(100, Math.max(0, Math.round(Number(args.score))))
                  : 50,
              status: "NEEDS_MORE_INFO",
              reasoning:
                typeof args.reasoning === "string" && args.reasoning.trim()
                  ? args.reasoning.trim()
                  : "Validation completed successfully.",
              extractedInfo: {},
              nextAction: "ASK_MORE",
              suggestedResponse: stagedReply,
              assetId: null,
            } satisfies QualificationResult,
          };
        },
      },
    ],
    maxToolRounds: 3,
    temperature: 0,
    fallbackFinalizer: (plainText) => ({
      score: 50,
      status: "NEEDS_MORE_INFO",
      reasoning: "Validation fallback was used.",
      extractedInfo: {},
      nextAction: "ASK_MORE",
      suggestedResponse: plainText,
      assetId: null,
    }),
  });

  const toolNames = result.executedTools.map((tool) => tool.name);
  const replyIndex = toolNames.indexOf("replyToLead");
  const finalizeIndex = toolNames.indexOf("finalizeConversationTurn");

  if (replyIndex === -1 || finalizeIndex === -1 || finalizeIndex < replyIndex) {
    throw new Error(
      `The configured ${input.provider} model answered chat, but it did not complete the required WhatsApp tool flow (replyToLead -> finalizeConversationTurn).`
    );
  }

  return {
    provider: input.provider,
    model: input.model,
    mode: input.apiKey.startsWith("mock_") ? "mock" : "live",
    directChatPreview: directResponse.content.slice(0, 120),
    toolNames,
  };
}
