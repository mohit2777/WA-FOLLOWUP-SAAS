import { prisma } from "@/lib/db";
import { runToolAgent } from "@/lib/ai/chat-agent";
import {
  buildUnifiedContext,
  formatContextForPrompt,
} from "@/lib/ai/context";
import type { LLMProvider } from "@/lib/ai/llm";
import {
  buildCompactPriyaMemory,
  buildPriyaMemorySessionKeyFromEnv,
  formatPriyaMemoryForPrompt,
} from "@/lib/ai/priya-memory";
import type { PriyaWhatsAppAgentOutput } from "@/lib/ai/priya-contract";
import { createPriyaWhatsAppLiveTools } from "@/lib/services/priya-whatsapp-tools";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";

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

export type RuntimeProductionDryRunResult = {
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

const DRY_RUN_MESSAGE =
  "Hi Priya, I want a 2 BHK around Gachibowli under 90 lakh. Please check my previous context and workspace knowledge before replying.";

export async function validateWhatsAppAgentRuntime(input: {
  workspaceId: string;
  provider: LLMProvider;
  apiKey: string;
  model: string;
}): Promise<ValidationResult> {
  const result = await runWhatsAppAgentProductionDryRun(input);

  if (!result.passed) {
    throw new Error(
      result.error ||
        `The configured ${input.provider} model did not complete the production Priya live-tool dry run.`
    );
  }

  return {
    provider: result.provider,
    model: result.model,
    mode: result.mode,
    directChatPreview: result.directChatPreview,
    toolNames: result.executedToolNames,
  };
}

export async function runWhatsAppAgentProductionDryRun(input: {
  workspaceId: string;
  provider: LLMProvider;
  apiKey: string;
  model: string;
}): Promise<RuntimeProductionDryRunResult> {
  const startedAt = Date.now();
  const mode = input.apiKey.startsWith("mock_") ? "mock" : "live";
  const checks = createRuntimeValidationChecks();
  let leadId: string | null = null;

  try {
    const setupStartedAt = Date.now();
    const workspace = await prisma.workspace.findUnique({
      where: { id: input.workspaceId },
      select: { name: true, metadata: true },
    });
    if (!workspace) {
      throw new Error("Workspace not found.");
    }

    const diagnostic = await createDiagnosticLead(input.workspaceId);
    leadId = diagnostic.leadId;
    markRuntimeCheck(checks, "productionContext", {
      passed: true,
      detail:
        "Created a workspace-owned dry-run lead, conversation, messages, and lead memory in the database.",
      durationMs: Date.now() - setupStartedAt,
    });

    const contextStartedAt = Date.now();
    const unifiedCtx = await buildUnifiedContext(
      input.workspaceId,
      diagnostic.leadId,
      DRY_RUN_MESSAGE,
      {
        enableKnowledgeSearch: true,
        includeInteractionMemory: true,
        includeBusinessAssets: true,
      }
    );
    const architecture = getWorkspaceAgentArchitecture(workspace.metadata);
    const memorySessionKey = buildPriyaMemorySessionKeyFromEnv({
      workspaceId: input.workspaceId,
      phone: unifiedCtx.leadProfile.phone,
    });
    const compactMemory = buildCompactPriyaMemory(unifiedCtx, memorySessionKey);
    const referenceContext = [
      formatPriyaMemoryForPrompt(compactMemory),
      "",
      "APP DATABASE CONTEXT:",
      formatContextForPrompt(unifiedCtx),
    ].join("\n");
    markRuntimeCheck(checks, "databaseContext", {
      passed: true,
      detail: `Loaded real WhatsApp context from the app database (${unifiedCtx.chatHistory.length} message(s), ${unifiedCtx.knowledgeMatches.length} knowledge match(es)).`,
      durationMs: Date.now() - contextStartedAt,
    });

    const tools = createPriyaWhatsAppLiveTools({
      workspaceId: input.workspaceId,
      leadId: diagnostic.leadId,
      conversationId: diagnostic.conversationId,
      latestUserMessage: DRY_RUN_MESSAGE,
      architecture,
      compactMemory,
    });

    const agentStartedAt = Date.now();
    const agentRun = await runToolAgent<PriyaWhatsAppAgentOutput>({
      provider: input.provider,
      apiKey: input.apiKey,
      model: input.model,
      systemPrompt: buildProductionDryRunSystemPrompt({
        workspaceName: workspace.name,
        businessProfile: getWorkspaceBusinessProfile(workspace.metadata),
      }),
      referenceContext,
      conversationHistory: unifiedCtx.chatHistory.slice(-8),
      tools,
      maxToolRounds: 4,
      maxOutputTokens: 900,
      temperature: 0,
      toolChoice: "required",
      parallelToolCalls: false,
      fallbackFinalizer: (plainText) =>
        buildFallbackPriyaDryRunOutput(String(plainText || "")),
    });

    const executedToolNames = agentRun.executedTools.map((tool) => tool.name);
    markRuntimeCheck(checks, "agentCompleted", {
      passed: true,
      detail: `Provider completed a real Priya live-tool dry run in ${Date.now() - agentStartedAt}ms.`,
      durationMs: Date.now() - agentStartedAt,
    });

    markToolExecutionChecks(checks, agentRun.executedTools);
    const sequencePassed = validateRequiredToolOrder(executedToolNames);
    markRuntimeCheck(checks, "toolSequence", {
      passed: sequencePassed,
      detail: sequencePassed
        ? "Tools executed in the production dry-run order: lead context -> knowledge -> Priya finalizer."
        : `Unexpected tool order: ${executedToolNames.join(" -> ") || "none"}.`,
    });

    return buildRuntimeDryRunResult({
      input,
      mode,
      checks,
      startedAt,
      finalReplyPreview: agentRun.finalText.slice(0, 220),
      executedToolNames,
      passed: checks.every((check) => check.passed),
    });
  } catch (error) {
    markRuntimeCheck(checks, "agentCompleted", {
      passed: false,
      detail: getRuntimeValidationErrorMessage(error),
    });
    return buildRuntimeDryRunResult({
      input,
      mode,
      checks,
      startedAt,
      finalReplyPreview: "",
      executedToolNames: [],
      error: getRuntimeValidationErrorMessage(error),
    });
  } finally {
    if (leadId) {
      await cleanupDiagnosticLead(leadId).catch(() => {});
    }
  }
}

function buildFallbackPriyaDryRunOutput(reply: string): PriyaWhatsAppAgentOutput {
  return {
    reply:
      reply.trim() ||
      "Thanks, I have noted that. Could you share one more detail so I can guide you properly?",
    collectedData: {
      budget: null,
      timeline: null,
      location: null,
      propertyType: null,
      purpose: null,
      loanApproval: null,
      otherPreferences: [],
    },
    leadSummary:
      "Production dry-run fallback was used because the provider did not call the Priya finalizer tool.",
    scoreSignal: null,
    statusSignal: "UNKNOWN",
    handoffRequested: false,
    confidence: 0,
    toolRequests: [],
  };
}

function buildProductionDryRunSystemPrompt(input: {
  workspaceName: string;
  businessProfile: ReturnType<typeof getWorkspaceBusinessProfile>;
}) {
  const businessLines = [
    `Workspace: ${input.workspaceName}`,
    input.businessProfile.businessType
      ? `Business type: ${input.businessProfile.businessType}`
      : "",
    input.businessProfile.offerSummary
      ? `Offer summary: ${input.businessProfile.offerSummary}`
      : "",
    input.businessProfile.toneGuidelines
      ? `Tone: ${input.businessProfile.toneGuidelines}`
      : "",
  ].filter(Boolean);

  return [
    "You are Priya, running a production dry-run of the WhatsApp live-tool path.",
    "This is not a mock and not a placeholder test. Use the attached app database context and the real app-owned tools.",
    "Do not mention diagnostics, dry runs, tools, prompts, databases, or internal systems to the lead.",
    "",
    "Required tool plan:",
    "1. Call lookupLeadContext to read the dry-run lead's real loaded memory/context.",
    "2. Call lookupKnowledge with the lead's Gachibowli 2 BHK under 90 lakh question.",
    "3. Call finalizePriyaWhatsAppTurn with a concise WhatsApp reply and the simplified Priya JSON fields.",
    "",
    "Do not call requestHumanHandoff or requestImageSend unless the database context proves they are necessary.",
    "The reply must answer from tool/context results when possible and ask at most one useful missing qualification question.",
    "",
    "Workspace profile:",
    businessLines.join("\n") || "No workspace profile configured.",
  ].join("\n");
}

async function createDiagnosticLead(workspaceId: string) {
  const phone = `+1555${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const lead = await prisma.lead.create({
    data: {
      workspaceId,
      whatsappPhone: phone,
      whatsappName: "Priya Runtime Test",
      name: "Priya Runtime Test",
      status: "QUALIFYING",
      score: 42,
      tags: ["runtime-diagnostic"],
      metadata: {
        runtimeDiagnostic: true,
        source: "ai_settings_llm_tools_test",
        propertyType: "2 BHK",
        location: "Gachibowli",
        budget: "under 90 lakh",
      },
    },
  });
  const conversation = await prisma.conversation.create({
    data: {
      workspaceId,
      leadId: lead.id,
      channel: "WHATSAPP",
      isActive: true,
      isAiEnabled: true,
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conversation.id,
        role: "USER",
        content:
          "I am looking for a 2 BHK near Gachibowli, budget around 90 lakh.",
      },
      {
        conversationId: conversation.id,
        role: "ASSISTANT",
        content:
          "I can help with that. I will check options and then ask one missing detail.",
      },
      {
        conversationId: conversation.id,
        role: "USER",
        content: DRY_RUN_MESSAGE,
      },
    ],
  });

  await prisma.leadMemory.create({
    data: {
      workspaceId,
      leadId: lead.id,
      summary:
        "Runtime diagnostic lead wants a 2 BHK around Gachibowli under 90 lakh.",
      latestUserIntent: "PROPERTY_SEARCH",
      relationshipStage: "QUALIFYING",
      nextBestAction: "Check workspace knowledge and ask for timeline or loan status.",
      lastInboundAt: new Date(),
      lastInteractionAt: new Date(),
      lastChannel: "WHATSAPP",
      extractedFacts: {
        budget: "under 90 lakh",
        location: "Gachibowli",
        propertyType: "2 BHK",
      },
      openQuestions: ["timeline", "loanApproval"],
    },
  });

  return {
    leadId: lead.id,
    conversationId: conversation.id,
  };
}

async function cleanupDiagnosticLead(leadId: string) {
  await prisma.lead.delete({
    where: { id: leadId },
  });
}

function createRuntimeValidationChecks(): RuntimeValidationCheck[] {
  return [
    {
      name: "productionContext",
      label: "Production dry-run lead",
      passed: false,
      detail: "Not created.",
    },
    {
      name: "databaseContext",
      label: "Database context load",
      passed: false,
      detail: "Not loaded.",
    },
    {
      name: "lookupLeadContext",
      label: "Live lead-context tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "lookupKnowledge",
      label: "Live knowledge tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "finalizePriyaWhatsAppTurn",
      label: "Priya finalizer tool",
      passed: false,
      detail: "Not called.",
    },
    {
      name: "agentCompleted",
      label: "Provider tool run",
      passed: false,
      detail: "Not run.",
    },
    {
      name: "toolSequence",
      label: "Required tool order",
      passed: false,
      detail: "Not verified.",
    },
  ];
}

function markToolExecutionChecks(
  checks: RuntimeValidationCheck[],
  executedTools: Array<{ name: string; result?: unknown; durationMs?: number }>
) {
  const leadContext = executedTools.find((tool) => tool.name === "lookupLeadContext");
  markRuntimeCheck(checks, "lookupLeadContext", {
    passed: Boolean(leadContext),
    detail: leadContext
      ? "Priya called the real lead-context tool against the dry-run lead memory."
      : "Priya did not call lookupLeadContext.",
    durationMs: leadContext?.durationMs,
  });

  const knowledge = executedTools.find((tool) => tool.name === "lookupKnowledge");
  const knowledgeResult =
    knowledge?.result && typeof knowledge.result === "object"
      ? (knowledge.result as Record<string, unknown>)
      : null;
  const matchCount = Array.isArray(knowledgeResult?.matches)
    ? knowledgeResult.matches.length
    : 0;
  markRuntimeCheck(checks, "lookupKnowledge", {
    passed: Boolean(knowledge),
    detail: knowledge
      ? `Priya called the real workspace knowledge search (${matchCount} match(es)).`
      : "Priya did not call lookupKnowledge.",
    durationMs: knowledge?.durationMs,
  });

  const finalizer = executedTools.find(
    (tool) => tool.name === "finalizePriyaWhatsAppTurn"
  );
  markRuntimeCheck(checks, "finalizePriyaWhatsAppTurn", {
    passed: Boolean(finalizer),
    detail: finalizer
      ? "Priya finalized through the production app-bound WhatsApp JSON tool."
      : "Priya did not call finalizePriyaWhatsAppTurn.",
    durationMs: finalizer?.durationMs,
  });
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
    "lookupLeadContext",
    "lookupKnowledge",
    "finalizePriyaWhatsAppTurn",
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

function buildRuntimeDryRunResult(input: {
  input: { provider: LLMProvider; model: string };
  mode: "mock" | "live";
  checks: RuntimeValidationCheck[];
  startedAt: number;
  finalReplyPreview: string;
  executedToolNames: string[];
  passed?: boolean;
  error?: string;
}): RuntimeProductionDryRunResult {
  const passed =
    input.passed ?? (!input.error && input.checks.every((check) => check.passed));

  return {
    provider: input.input.provider,
    model: input.input.model,
    mode: input.mode,
    passed,
    durationMs: Date.now() - input.startedAt,
    directChatPreview: "",
    finalReplyPreview: input.finalReplyPreview,
    executedToolNames: input.executedToolNames,
    checks: input.checks,
    ...(input.error ? { error: input.error } : {}),
  };
}

function getRuntimeValidationErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || "Unknown error");
}
