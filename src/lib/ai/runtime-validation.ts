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

export type RuntimeValidationCheck = {
  name: string;
  label: string;
  passed: boolean;
  detail: string;
  durationMs?: number;
};

export type RuntimeToolUsageSimulationResult = {
  provider: LLMProvider;
  model: string;
  mode: "mock" | "live";
  passed: boolean;
  durationMs: number;
  directChatPreview: string;
  finalReplyPreview: string;
  executedToolNames: string[];
  checks: RuntimeValidationCheck[];
  error?: string;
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

export async function simulateWhatsAppAgentToolUsageChat(input: {
  provider: LLMProvider;
  apiKey: string;
  model: string;
}): Promise<RuntimeToolUsageSimulationResult> {
  const startedAt = Date.now();
  const checks = createRuntimeValidationChecks();
  const mode = input.apiKey.startsWith("mock_") ? "mock" : "live";
  let directChatPreview = "";
  let finalReplyPreview = "";
  let stagedReply: string | null = null;
  let memoryLoaded = false;
  let knowledgeLoaded = false;

  try {
    const directStartedAt = Date.now();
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

    directChatPreview = directResponse.content.slice(0, 120);
    const directPassed = /\bOK\b/i.test(directResponse.content);
    markRuntimeCheck(checks, "directChat", {
      passed: directPassed,
      detail: directPassed
        ? "Provider returned a basic chat completion."
        : "Provider responded, but did not follow the basic direct-chat instruction.",
      durationMs: Date.now() - directStartedAt,
    });

    if (!directPassed) {
      return buildRuntimeSimulationResult({
        input,
        mode,
        checks,
        startedAt,
        directChatPreview,
        finalReplyPreview,
        executedToolNames: [],
        error:
          "The model answered direct chat, but failed the exact basic response check.",
      });
    }
  } catch (error) {
    markRuntimeCheck(checks, "directChat", {
      passed: false,
      detail: getRuntimeValidationErrorMessage(error),
      durationMs: Date.now() - startedAt,
    });
    return buildRuntimeSimulationResult({
      input,
      mode,
      checks,
      startedAt,
      directChatPreview,
      finalReplyPreview,
      executedToolNames: [],
      error: getRuntimeValidationErrorMessage(error),
    });
  }

  try {
    const result = await runToolAgent<QualificationResult>({
      provider: input.provider,
      apiKey: input.apiKey,
      model: input.model,
      systemPrompt: buildCompleteToolUsageSystemPrompt(),
      conversationHistory: [
        {
          role: "user",
          content:
            "Hi Priya, I want a 2 BHK around Gachibowli under 90 lakh. Can you suggest an option?",
        },
      ],
      tools: [
        {
          name: "lookupInteractionMemory",
          description:
            "Load the lead's recent memory before answering. This is a simulated read-only tool.",
          parameters: {
            type: "object",
            properties: {
              reason: { type: "string" },
            },
            required: ["reason"],
            additionalProperties: false,
          },
          execute: async (args) => {
            const toolStartedAt = Date.now();
            const reason = String(args.reason || "").trim();
            if (!reason) {
              markRuntimeCheck(checks, "lookupInteractionMemory", {
                passed: false,
                detail: "Tool was called without a reason.",
                durationMs: Date.now() - toolStartedAt,
              });
              return {
                result: {
                  accepted: false,
                  error: "A reason is required.",
                },
              };
            }

            memoryLoaded = true;
            markRuntimeCheck(checks, "lookupInteractionMemory", {
              passed: true,
              detail: "Memory lookup tool was called with valid arguments.",
              durationMs: Date.now() - toolStartedAt,
            });
            return {
              result: {
                accepted: true,
                memory:
                  "Lead prefers Hyderabad west side, budget around 90 lakh, and is comparing 2 BHK options.",
              },
            };
          },
        },
        {
          name: "lookupKnowledgeBase",
          description:
            "Search workspace property knowledge. This is a simulated read-only tool.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string" },
            },
            required: ["query"],
            additionalProperties: false,
          },
          execute: async (args) => {
            const toolStartedAt = Date.now();
            const query = String(args.query || "").trim();
            if (!query) {
              markRuntimeCheck(checks, "lookupKnowledgeBase", {
                passed: false,
                detail: "Tool was called without a search query.",
                durationMs: Date.now() - toolStartedAt,
              });
              return {
                result: {
                  accepted: false,
                  error: "A query is required.",
                },
              };
            }

            knowledgeLoaded = true;
            markRuntimeCheck(checks, "lookupKnowledgeBase", {
              passed: true,
              detail: "Knowledge lookup tool was called with valid arguments.",
              durationMs: Date.now() - toolStartedAt,
            });
            return {
              result: {
                accepted: true,
                matches: [
                  {
                    title: "Skyline Heights",
                    content:
                      "Skyline Heights in Gachibowli has 2 BHK homes from 82 lakh, possession in 6 months, and home-loan support.",
                  },
                ],
              },
            };
          },
        },
        {
          name: "replyToLead",
          description:
            "Stage the exact WhatsApp reply after memory and knowledge have been checked.",
          parameters: {
            type: "object",
            properties: {
              message: { type: "string" },
            },
            required: ["message"],
            additionalProperties: false,
          },
          execute: async (args) => {
            const toolStartedAt = Date.now();
            const message = String(args.message || "").trim();
            if (!message) {
              markRuntimeCheck(checks, "replyToLead", {
                passed: false,
                detail: "Reply tool was called without a message.",
                durationMs: Date.now() - toolStartedAt,
              });
              return {
                result: {
                  accepted: false,
                  error: "A non-empty message is required.",
                },
              };
            }

            stagedReply = message;
            finalReplyPreview = message.slice(0, 180);
            markRuntimeCheck(checks, "replyToLead", {
              passed: true,
              detail: "Reply tool staged a WhatsApp-safe message.",
              durationMs: Date.now() - toolStartedAt,
            });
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
            "Finish the simulated turn with structured qualification fields after replyToLead has been called.",
          parameters: {
            type: "object",
            properties: {
              score: { type: "integer" },
              reasoning: { type: "string" },
              consultantNextBestAction: { type: "string" },
              shouldTriggerCall: { type: "boolean" },
            },
            required: [
              "score",
              "reasoning",
              "consultantNextBestAction",
              "shouldTriggerCall",
            ],
            additionalProperties: false,
          },
          execute: async (args) => {
            const toolStartedAt = Date.now();
            if (!stagedReply) {
              markRuntimeCheck(checks, "finalizeConversationTurn", {
                passed: false,
                detail: "Finalize was called before replyToLead.",
                durationMs: Date.now() - toolStartedAt,
              });
              return {
                result: {
                  accepted: false,
                  error: "Call replyToLead before finalizing.",
                },
              };
            }

            markRuntimeCheck(checks, "finalizeConversationTurn", {
              passed: true,
              detail: "Finalize tool returned a structured qualification result.",
              durationMs: Date.now() - toolStartedAt,
            });
            return {
              result: {
                accepted: true,
              },
              stop: true,
              finalPayload: {
                score: normalizeRuntimeScore(args.score),
                status: "INTERESTED",
                reasoning:
                  typeof args.reasoning === "string" && args.reasoning.trim()
                    ? args.reasoning.trim()
                    : "Lead has budget, location, and property type. Loan approval is still missing.",
                extractedInfo: {
                  budget: "under 90 lakh",
                  timeline: "6 months",
                  needs: ["2 BHK near Gachibowli"],
                },
                nextAction: "ASK_MORE",
                message: stagedReply,
                suggestedResponse: stagedReply,
                intent: "BUY",
                summary:
                  "Lead is looking for a 2 BHK near Gachibowli under 90 lakh and needs financing details confirmed.",
                dataPoints: {
                  budget: "under 90 lakh",
                  timeline: "6 months",
                  location: "Gachibowli",
                  propertyType: "2 BHK",
                  purpose: "self use or investment",
                  loanApproval: null,
                },
                missingDataPoints: ["loanApproval"],
                askedFor: ["loanApproval"],
                consultantNextBestAction:
                  typeof args.consultantNextBestAction === "string" &&
                  args.consultantNextBestAction.trim()
                    ? args.consultantNextBestAction.trim()
                    : "Confirm loan approval and shortlist suitable Gachibowli options.",
                shouldTriggerCall: Boolean(args.shouldTriggerCall),
                assetId: null,
                assetCaption: null,
              } satisfies QualificationResult,
            };
          },
        },
      ],
      maxToolRounds: 5,
      temperature: 0,
      toolChoice: "required",
      parallelToolCalls: false,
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

    const executedToolNames = result.executedTools.map((tool) => tool.name);
    const sequencePassed = validateRequiredToolOrder(executedToolNames);
    markRuntimeCheck(checks, "toolSequence", {
      passed: sequencePassed,
      detail: sequencePassed
        ? "Tools executed in the required memory -> knowledge -> reply -> finalize order."
        : `Unexpected tool order: ${executedToolNames.join(" -> ") || "none"}.`,
    });

    const passed =
      memoryLoaded &&
      knowledgeLoaded &&
      Boolean(stagedReply) &&
      checks.every((check) => check.passed);

    return buildRuntimeSimulationResult({
      input,
      mode,
      checks,
      startedAt,
      directChatPreview,
      finalReplyPreview: finalReplyPreview || result.finalText.slice(0, 180),
      executedToolNames,
      passed,
    });
  } catch (error) {
    markRuntimeCheck(checks, "toolSequence", {
      passed: false,
      detail: getRuntimeValidationErrorMessage(error),
    });
    return buildRuntimeSimulationResult({
      input,
      mode,
      checks,
      startedAt,
      directChatPreview,
      finalReplyPreview,
      executedToolNames: [],
      error: getRuntimeValidationErrorMessage(error),
    });
  }
}

function buildCompleteToolUsageSystemPrompt() {
  return [
    "You are Priya, validating the production WhatsApp chat-agent tool contract for a real-estate workspace.",
    "Complete one realistic lead conversation using tools only.",
    "Required order:",
    "1. Call lookupInteractionMemory to load recent context.",
    "2. Call lookupKnowledgeBase to answer the property question from workspace data.",
    "3. Call replyToLead with the exact WhatsApp message to send.",
    "4. Call finalizeConversationTurn with the structured qualification fields.",
    "The reply should mention the retrieved property option and ask one concise missing qualification question.",
    "Never answer in plain text without tools.",
  ].join("\n");
}

function createRuntimeValidationChecks(): RuntimeValidationCheck[] {
  return [
    {
      name: "directChat",
      label: "Direct chat",
      passed: false,
      detail: "Not run.",
    },
    {
      name: "lookupInteractionMemory",
      label: "Memory lookup tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "lookupKnowledgeBase",
      label: "Knowledge lookup tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "replyToLead",
      label: "Reply tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "finalizeConversationTurn",
      label: "Finalize tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "toolSequence",
      label: "Required tool order",
      passed: false,
      detail: "Not verified.",
    },
  ];
}

function markRuntimeCheck(
  checks: RuntimeValidationCheck[],
  name: string,
  update: Pick<RuntimeValidationCheck, "passed" | "detail"> & {
    durationMs?: number;
  }
) {
  const check = checks.find((item) => item.name === name);
  if (!check) {
    return;
  }

  check.passed = update.passed;
  check.detail = update.detail;
  if (typeof update.durationMs === "number") {
    check.durationMs = update.durationMs;
  }
}

function validateRequiredToolOrder(executedToolNames: string[]) {
  const expected = [
    "lookupInteractionMemory",
    "lookupKnowledgeBase",
    "replyToLead",
    "finalizeConversationTurn",
  ];
  let lastIndex = -1;

  for (const toolName of expected) {
    const nextIndex = executedToolNames.indexOf(toolName);
    if (nextIndex <= lastIndex) {
      return false;
    }
    lastIndex = nextIndex;
  }

  return true;
}

function buildRuntimeSimulationResult(input: {
  input: { provider: LLMProvider; model: string };
  mode: "mock" | "live";
  checks: RuntimeValidationCheck[];
  startedAt: number;
  directChatPreview: string;
  finalReplyPreview: string;
  executedToolNames: string[];
  passed?: boolean;
  error?: string;
}): RuntimeToolUsageSimulationResult {
  const passed =
    input.passed ?? (!input.error && input.checks.every((check) => check.passed));

  return {
    provider: input.input.provider,
    model: input.input.model,
    mode: input.mode,
    passed,
    durationMs: Date.now() - input.startedAt,
    directChatPreview: input.directChatPreview,
    finalReplyPreview: input.finalReplyPreview,
    executedToolNames: input.executedToolNames,
    checks: input.checks,
    ...(input.error ? { error: input.error } : {}),
  };
}

function normalizeRuntimeScore(value: unknown) {
  const score = Number(value);
  return Number.isFinite(score)
    ? Math.max(0, Math.min(100, Math.round(score)))
    : 65;
}

function getRuntimeValidationErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "Unknown error");
}
