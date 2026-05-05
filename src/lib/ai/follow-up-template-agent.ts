import { prisma } from "@/lib/db";
import { formatContextForPrompt, type UnifiedContext } from "@/lib/ai/context";
import { runToolAgent } from "@/lib/ai/chat-agent";
import type {
  AgentConversationMessage,
  AgentToolDefinition,
  AgentToolExecutionRecord,
} from "@/lib/ai/chat-agent-types";
import type { LLMProvider } from "@/lib/ai/llm";
import {
  buildTraceRuntimeContextSnapshot,
  buildTraceToolCatalog,
  decoratePromptLayers,
  recordAgentTurnTraceFailed,
  recordAgentTurnTracePrepared,
  recordAgentTurnTraceSucceeded,
  recordAgentTurnTraceToolProgress,
  markAgentTurnTraceRunning,
  upsertQueuedAgentTurnTrace,
} from "@/lib/ai/turn-trace";
import {
  createAgentGeneratedTemplateDraft,
  recordTemplateLearning,
  renderTemplateLearningMarkdown,
  submitTemplateToMeta,
  syncMetaTemplatesForWorkspace,
  validateTemplateDraft,
  type AgentTemplateDraftInput,
  type TemplateVariableDefinition,
} from "@/lib/whatsapp-templates";
import { createCorrelationId, createLogger } from "@/lib/logging";

const logger = createLogger({ component: "followUpTemplateAgent" });

export type FollowUpTemplatePlanMode =
  | "SEND_FREE_TEXT"
  | "SEND_APPROVED_TEMPLATE"
  | "WAITING_FOR_TEMPLATE_APPROVAL"
  | "ESCALATE_TO_HUMAN";

export type FollowUpTemplateAgentPlan = {
  mode: FollowUpTemplatePlanMode;
  reason: string;
  templateId?: string | null;
  templateName?: string | null;
  freeTextMessage?: string | null;
  waitingUntil?: string | null;
  humanHandoffReason?: string | null;
};

export type FollowUpTemplateSequenceNodeType =
  | "SEND_MESSAGE"
  | "SCHEDULED_MESSAGE";

export type FollowUpTemplateSequenceExecution = {
  sequenceId: string;
  enrollmentId: string;
  nodeId: string;
  nodeType: FollowUpTemplateSequenceNodeType;
  source: "execute_sequence_node" | "scheduled_delivery_cron";
};

export type FollowUpTemplateAgentInput = {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  provider: LLMProvider;
  apiKey: string;
  model: string;
  unifiedContext: UnifiedContext;
  baseFollowUpPrompt: string;
  sequenceContext?: {
    step: number;
    totalSteps: number;
    daysSinceLastContact: number;
  };
  staticMessage?: string | null;
  allowFreeText: boolean;
  triggerSource?: string;
  sequenceExecution: FollowUpTemplateSequenceExecution;
};

type TemplateInventoryItem = {
  id: string;
  name: string;
  displayName: string;
  status: string;
  category: string;
  language: string;
  bodyText: string;
  variables: TemplateVariableDefinition[];
  rejectionReason: string | null;
  generatedByAgent: boolean;
  approvalAttemptCount: number;
};

export async function runFollowUpTemplateAgent(
  input: FollowUpTemplateAgentInput
): Promise<FollowUpTemplateAgentPlan & {
  traceId: string;
  executedTools: AgentToolExecutionRecord[];
}> {
  const sequenceGate = await assertFollowUpTemplateSequenceExecution(input);
  const requestId = createCorrelationId("followup_template_agent");
  const trace = await upsertQueuedAgentTurnTrace({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId || null,
    agentId: "whatsapp-follow-up-template",
    channel: "WHATSAPP_FOLLOW_UP",
    triggerSource: input.triggerSource || "sequence_follow_up",
    dedupeKey: `${requestId}:${input.workspaceId}:${input.leadId}`,
    messageContent: input.staticMessage || null,
    diagnostics: {
      requestId,
      sequenceContext: input.sequenceContext || null,
      sequenceExecution: sequenceGate,
      allowFreeText: input.allowFreeText,
    },
  });

  await markAgentTurnTraceRunning({ traceId: trace.id });

  const timer = logger.startTimer("runFollowUpTemplateAgent", {
    requestId,
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    sequenceId: sequenceGate.sequenceId,
    enrollmentId: sequenceGate.enrollmentId,
    nodeId: sequenceGate.nodeId,
    nodeType: sequenceGate.nodeType,
    provider: input.provider,
    model: input.model,
    allowFreeText: input.allowFreeText,
  });

  try {
    const [learningMarkdown, workspace] = await Promise.all([
      renderTemplateLearningMarkdown(input.workspaceId),
      prisma.workspace.findUnique({
        where: { id: input.workspaceId },
        select: { name: true },
      }),
    ]);
    let inventory: TemplateInventoryItem[] = [];

    const tools = buildFollowUpTemplateTools({
      workspaceId: input.workspaceId,
      allowFreeText: input.allowFreeText,
      getInventory: () => inventory,
      setInventory: (next) => {
        inventory = next;
      },
    });

    const systemPrompt = buildFollowUpTemplateSystemPrompt({
      workspaceName: workspace?.name || "the business",
      baseFollowUpPrompt: input.baseFollowUpPrompt,
      allowFreeText: input.allowFreeText,
    });
    const referenceContext = [
      "LEAD AND BUSINESS CONTEXT:",
      formatContextForPrompt(input.unifiedContext),
      "",
      "TEMPLATE LEARNINGS:",
      learningMarkdown,
    ].join("\n");
    const conversationHistory = buildConversationHistory(input);
    const promptLayers = decoratePromptLayers([
      {
        id: "follow-up-base",
        title: "Follow-Up Writer Prompt",
        kind: "base_prompt",
        content: input.baseFollowUpPrompt,
      },
      {
        id: "template-tool-contract",
        title: "Template Agent Tool Contract",
        kind: "capability_policy",
        content: systemPrompt,
      },
      {
        id: "template-learnings",
        title: "Template Learnings",
        kind: "strict_rules",
        content: learningMarkdown,
      },
    ]);

    await recordAgentTurnTracePrepared({
      traceId: trace.id,
      provider: input.provider,
      model: input.model,
      systemPrompt,
      promptLayers,
      conversationHistory,
      runtimeContext: buildTraceRuntimeContextSnapshot({
        unifiedCtx: input.unifiedContext,
        conversationHistory,
      }),
      knowledgeMatches: input.unifiedContext.knowledgeMatches.map((match) => ({
        title: match.title,
        label: match.label,
        sourceType: match.sourceType,
        similarity: match.similarity,
      })),
      availableTools: buildTraceToolCatalog(tools),
      diagnostics: {
        requestId,
        allowFreeText: input.allowFreeText,
        sequenceExecution: sequenceGate,
      },
    });

    const result = await runToolAgent<FollowUpTemplateAgentPlan>({
      provider: input.provider,
      apiKey: input.apiKey,
      model: input.model,
      systemPrompt,
      referenceContext,
      conversationHistory,
      tools,
      maxToolRounds: 8,
      temperature: 0.2,
      fallbackFinalizer: (plainText) => ({
        mode: input.allowFreeText ? "SEND_FREE_TEXT" : "ESCALATE_TO_HUMAN",
        reason:
          "The agent did not complete the template tool contract. Plain model output was captured as fallback.",
        freeTextMessage: input.allowFreeText ? plainText.trim() : null,
        humanHandoffReason: input.allowFreeText
          ? null
          : "Follow-up template agent did not finalize a usable approved template.",
      }),
      onToolExecuted: async (_record, executedTools) => {
        await recordAgentTurnTraceToolProgress({
          traceId: trace.id,
          executedTools,
        });
      },
    });

    const plan = result.finalPayload;
    await recordAgentTurnTraceSucceeded({
      traceId: trace.id,
      executedTools: result.executedTools,
      finalPayload: plan,
      finalReplyText:
        plan.mode === "SEND_FREE_TEXT"
          ? plan.freeTextMessage || null
          : plan.reason,
      usedDirectAiFallback: false,
      usedTechnicalFallback: false,
      diagnostics: {
        requestId,
        finalText: result.finalText,
        inventoryCount: inventory.length,
      },
    });

    timer.success({
      requestId,
      mode: plan.mode,
      templateId: plan.templateId || null,
      executedToolCount: result.executedTools.length,
    });

    return {
      ...plan,
      traceId: trace.id,
      executedTools: result.executedTools,
    };
  } catch (error) {
    await recordAgentTurnTraceFailed({
      traceId: trace.id,
      errorStage: "follow_up_template_agent",
      error,
      diagnostics: { requestId },
    });
    timer.fail(error, { requestId });
    throw error;
  }
}

function buildFollowUpTemplateTools(input: {
  workspaceId: string;
  allowFreeText: boolean;
  getInventory: () => TemplateInventoryItem[];
  setInventory: (items: TemplateInventoryItem[]) => void;
}): AgentToolDefinition<FollowUpTemplateAgentPlan>[] {
  return [
    {
      name: "inspectAvailableTemplates",
      description:
        "Load the latest local and Meta WhatsApp templates for this workspace. This must be called before selecting or drafting templates.",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        await syncMetaTemplatesForWorkspace(input.workspaceId).catch((error) => {
          logger.warn("inspectAvailableTemplates.remoteSyncFailed", {
            workspaceId: input.workspaceId,
            error: error instanceof Error ? error.message : String(error),
          });
        });
        const templates = await loadTemplateInventory(input.workspaceId);
        input.setInventory(templates);
        return {
          result: {
            templates,
            approvedCount: templates.filter((template) => template.status === "APPROVED").length,
          },
        };
      },
    },
    {
      name: "useExistingTemplate",
      description:
        "Choose an existing approved template for this lead when its body and variables fit the required follow-up.",
      parameters: {
        type: "object",
        properties: {
          templateId: { type: "string" },
          fitReason: { type: "string" },
        },
        required: ["templateId", "fitReason"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const templateId = String(args.templateId || "");
        const template = input.getInventory().find((item) => item.id === templateId);
        if (!template) {
          return { result: { success: false, error: "Template is not in the inspected inventory." } };
        }
        if (template.status !== "APPROVED") {
          return { result: { success: false, error: `Template is ${template.status}, not APPROVED.` } };
        }
        return {
          result: {
            success: true,
            template,
            fitReason: String(args.fitReason || ""),
          },
        };
      },
    },
    {
      name: "draftNewMetaTemplate",
      description:
        "Create a new local WhatsApp template draft when no approved template fits. The draft must obey the template learning guide.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          displayName: { type: "string" },
          category: { type: "string", enum: ["MARKETING", "UTILITY"] },
          language: { type: "string" },
          headerText: { type: ["string", "null"] },
          bodyText: { type: "string" },
          footerText: { type: ["string", "null"] },
          variables: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                description: { type: "string" },
                example: { type: "string" },
              },
              required: ["name", "description", "example"],
              additionalProperties: false,
            },
          },
          rationale: { type: "string" },
        },
        required: ["name", "displayName", "category", "bodyText", "variables", "rationale"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const draft = coerceDraftArgs(input.workspaceId, args);
        const validation = validateTemplateDraft(draft);
        if (!validation.valid) {
          return {
            result: {
              success: false,
              errors: validation.errors,
              warnings: validation.warnings,
            },
          };
        }
        const template = await createAgentGeneratedTemplateDraft({
          ...draft,
          metadata: {
            agentTool: "draftNewMetaTemplate",
            validationWarnings: validation.warnings,
          },
        });
        return {
          result: {
            success: true,
            template: {
              id: template.id,
              name: template.name,
              displayName: template.displayName,
              status: template.status,
              bodyText: template.bodyText,
              variables: template.variables,
            },
            warnings: validation.warnings,
          },
        };
      },
    },
    {
      name: "submitTemplateForApproval",
      description:
        "Submit a saved local template draft to Meta for approval. Use this only after draftNewMetaTemplate succeeds.",
      parameters: {
        type: "object",
        properties: {
          templateId: { type: "string" },
        },
        required: ["templateId"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const templateId = String(args.templateId || "");
        const template = await prisma.whatsAppTemplate.findFirst({
          where: { id: templateId, workspaceId: input.workspaceId },
          select: { id: true, status: true, name: true },
        });
        if (!template) {
          return { result: { success: false, error: "Template not found." } };
        }
        if (!["DRAFT", "REJECTED"].includes(template.status)) {
          return {
            result: {
              success: false,
              error: `Template is ${template.status}; only DRAFT or REJECTED templates can be submitted.`,
            },
          };
        }
        const result = await submitTemplateToMeta(template.id);
        return { result: { templateId: template.id, templateName: template.name, ...result } };
      },
    },
    {
      name: "recordTemplateLearning",
      description:
        "Store a reusable lesson when a draft or submission failed and the future agent should avoid the same issue.",
      parameters: {
        type: "object",
        properties: {
          templateId: { type: ["string", "null"] },
          title: { type: "string" },
          lesson: { type: "string" },
          correction: { type: "string" },
          rejectionReason: { type: ["string", "null"] },
        },
        required: ["title", "lesson", "correction"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const learning = await recordTemplateLearning({
          workspaceId: input.workspaceId,
          templateId:
            typeof args.templateId === "string" && args.templateId.trim()
              ? args.templateId.trim()
              : null,
          source: "AGENT_NOTE",
          title: String(args.title || "Follow-up template agent note"),
          lesson: String(args.lesson || ""),
          correction: String(args.correction || ""),
          rejectionReason:
            typeof args.rejectionReason === "string"
              ? args.rejectionReason
              : null,
          metadata: { recordedBy: "follow_up_template_agent" },
        });
        return { result: { success: true, learningId: learning.id } };
      },
    },
    {
      name: "finalizeFollowUpPlan",
      description:
        "Terminal tool. Use this once the delivery plan is clear. It does not send the message itself; it tells the sequence engine what to do next.",
      parameters: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            enum: [
              "SEND_FREE_TEXT",
              "SEND_APPROVED_TEMPLATE",
              "WAITING_FOR_TEMPLATE_APPROVAL",
              "ESCALATE_TO_HUMAN",
            ],
          },
          reason: { type: "string" },
          templateId: { type: ["string", "null"] },
          templateName: { type: ["string", "null"] },
          freeTextMessage: { type: ["string", "null"] },
          waitingUntil: { type: ["string", "null"] },
          humanHandoffReason: { type: ["string", "null"] },
        },
        required: ["mode", "reason"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const mode = String(args.mode || "") as FollowUpTemplatePlanMode;
        const templateId =
          typeof args.templateId === "string" && args.templateId.trim()
            ? args.templateId.trim()
            : null;
        const freeTextMessage =
          typeof args.freeTextMessage === "string" && args.freeTextMessage.trim()
            ? args.freeTextMessage.trim()
            : null;

        if (mode === "SEND_FREE_TEXT" && !input.allowFreeText) {
          return {
            result: {
              success: false,
              error: "Free text is not allowed for this follow-up context.",
            },
          };
        }

        if (mode === "SEND_APPROVED_TEMPLATE") {
          const template = await prisma.whatsAppTemplate.findFirst({
            where: { id: templateId || "", workspaceId: input.workspaceId },
            select: { id: true, name: true, status: true },
          });
          if (!template || template.status !== "APPROVED") {
            return {
              result: {
                success: false,
                error: "SEND_APPROVED_TEMPLATE requires an approved workspace template.",
              },
            };
          }
        }

        const finalPayload: FollowUpTemplateAgentPlan = {
          mode,
          reason: String(args.reason || ""),
          templateId,
          templateName:
            typeof args.templateName === "string" ? args.templateName : null,
          freeTextMessage,
          waitingUntil:
            typeof args.waitingUntil === "string" ? args.waitingUntil : null,
          humanHandoffReason:
            typeof args.humanHandoffReason === "string"
              ? args.humanHandoffReason
              : null,
        };

        return {
          result: { success: true, plan: finalPayload },
          stop: true,
          finalPayload,
        };
      },
    },
  ];
}

async function assertFollowUpTemplateSequenceExecution(
  input: FollowUpTemplateAgentInput
) {
  const gate = input.sequenceExecution;
  if (
    !gate ||
    !gate.sequenceId ||
    !gate.enrollmentId ||
    !gate.nodeId ||
    !gate.nodeType
  ) {
    throw new Error(
      "Follow-up template agent requires an active sequence node execution context."
    );
  }

  if (!["SEND_MESSAGE", "SCHEDULED_MESSAGE"].includes(gate.nodeType)) {
    throw new Error(
      `Follow-up template agent cannot run for ${gate.nodeType} nodes.`
    );
  }

  const [enrollment, node] = await Promise.all([
    prisma.sequenceEnrollment.findUnique({
      where: { id: gate.enrollmentId },
      select: {
        id: true,
        sequenceId: true,
        leadId: true,
        status: true,
        currentNodeId: true,
        sequence: {
          select: {
            workspaceId: true,
          },
        },
      },
    }),
    prisma.sequenceNode.findFirst({
      where: {
        sequenceId: gate.sequenceId,
        nodeId: gate.nodeId,
      },
      select: {
        id: true,
        sequenceId: true,
        nodeId: true,
        type: true,
      },
    }),
  ]);

  const failures: string[] = [];

  if (!enrollment) {
    failures.push("sequence enrollment was not found");
  } else {
    if (enrollment.sequenceId !== gate.sequenceId) {
      failures.push("enrollment does not belong to the provided sequence");
    }
    if (enrollment.sequence.workspaceId !== input.workspaceId) {
      failures.push("enrollment workspace does not match the agent workspace");
    }
    if (enrollment.leadId !== input.leadId) {
      failures.push("enrollment lead does not match the agent lead");
    }
    if (enrollment.status !== "ACTIVE") {
      failures.push(`enrollment is ${enrollment.status}, not ACTIVE`);
    }
    if (enrollment.currentNodeId !== gate.nodeId) {
      failures.push("agent node is not the enrollment's current node");
    }
  }

  if (!node) {
    failures.push("sequence node was not found");
  } else if (node.type !== gate.nodeType) {
    failures.push(`sequence node is ${node.type}, not ${gate.nodeType}`);
  }

  if (failures.length > 0) {
    throw new Error(
      `Follow-up template agent blocked: ${failures.join("; ")}.`
    );
  }

  return {
    sequenceId: gate.sequenceId,
    enrollmentId: gate.enrollmentId,
    nodeId: gate.nodeId,
    nodeType: gate.nodeType,
    source: gate.source,
    currentNodeId: enrollment?.currentNodeId || null,
  };
}

async function loadTemplateInventory(workspaceId: string): Promise<TemplateInventoryItem[]> {
  const templates = await prisma.whatsAppTemplate.findMany({
    where: { workspaceId },
    orderBy: [
      { status: "asc" },
      { generatedByAgent: "desc" },
      { updatedAt: "desc" },
    ],
    take: 80,
  });

  return templates.map((template) => ({
    id: template.id,
    name: template.name,
    displayName: template.displayName,
    status: template.status,
    category: template.category,
    language: template.language,
    bodyText: template.bodyText,
    variables: Array.isArray(template.variables)
      ? (template.variables as TemplateVariableDefinition[])
      : [],
    rejectionReason: template.rejectionReason,
    generatedByAgent: template.generatedByAgent,
    approvalAttemptCount: template.approvalAttemptCount,
  }));
}

function buildFollowUpTemplateSystemPrompt(input: {
  workspaceName: string;
  baseFollowUpPrompt: string;
  allowFreeText: boolean;
}) {
  return [
    "You are the AI Follow-Up Template Agent for WhatsApp outbound follow-ups.",
    "",
    `Workspace: ${input.workspaceName}`,
    "",
    "Your job:",
    "- Decide how the next WhatsApp follow-up should be delivered.",
    "- Use approved Meta templates whenever the lead is outside the 24-hour customer service window.",
    "- If no approved template fits, draft a new Meta-compliant template and submit it for review.",
    "- You do not send messages directly. You use tools; the server sends only after validation.",
    "",
    "Mandatory tool order:",
    "1. Call inspectAvailableTemplates first.",
    "2. If an approved template fits, call useExistingTemplate, then finalizeFollowUpPlan with SEND_APPROVED_TEMPLATE.",
    "3. If no approved template fits and free text is not allowed, call draftNewMetaTemplate, then submitTemplateForApproval, then finalizeFollowUpPlan with WAITING_FOR_TEMPLATE_APPROVAL.",
    "4. If a tool reports validation or submission errors, call recordTemplateLearning before finalizing.",
    "5. finalizeFollowUpPlan is required as the final tool.",
    "",
    "Template drafting rules:",
    "- Use lowercase snake_case names only.",
    "- Prefer 1 to 3 variables.",
    "- Never start or end the body with a variable.",
    "- Never put variables next to each other.",
    "- Never use vague variables like message, text, content, body, or copy.",
    "- Every variable must have a description and realistic example.",
    "- Make the body useful and complete after variables are filled.",
    "- Keep it short, warm, and WhatsApp-native.",
    "- Do not make guarantees or pressure claims.",
    "- Use MARKETING for sales/re-engagement nudges.",
    "- Use UTILITY only for requested info, appointments, or transactional updates.",
    "",
    input.allowFreeText
      ? "Free text is allowed in this context, but approved templates are still preferred when a suitable one exists."
      : "Free text is not allowed in this context. Do not finalize SEND_FREE_TEXT.",
    "",
    "Base follow-up writer instructions:",
    input.baseFollowUpPrompt,
  ].join("\n");
}

function buildConversationHistory(input: FollowUpTemplateAgentInput): AgentConversationMessage[] {
  const sequenceLines = input.sequenceContext
    ? [
        `Step: ${input.sequenceContext.step} of ${input.sequenceContext.totalSteps}`,
        `Days since last contact: ${input.sequenceContext.daysSinceLastContact}`,
      ].join("\n")
    : "No sequence position was provided.";

  return [
    {
      role: "user",
      content: [
        "Prepare the next WhatsApp follow-up delivery plan for this lead.",
        "",
        `Free text allowed: ${input.allowFreeText ? "yes" : "no"}`,
        "",
        "Sequence context:",
        sequenceLines,
        "",
        "Sequence execution gate:",
        [
          `Sequence: ${input.sequenceExecution.sequenceId}`,
          `Enrollment: ${input.sequenceExecution.enrollmentId}`,
          `Node: ${input.sequenceExecution.nodeId} (${input.sequenceExecution.nodeType})`,
          `Source: ${input.sequenceExecution.source}`,
        ].join("\n"),
        "",
        "Static fallback message from sequence node:",
        input.staticMessage || "(none)",
        "",
        "Recent chat history:",
        input.unifiedContext.chatHistory
          .slice(-12)
          .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
          .join("\n") || "(none)",
      ].join("\n"),
    },
  ];
}

function coerceDraftArgs(
  workspaceId: string,
  args: Record<string, unknown>
): AgentTemplateDraftInput {
  const variables = Array.isArray(args.variables)
    ? args.variables
        .filter((item) => item && typeof item === "object")
        .map((item) => {
          const record = item as Record<string, unknown>;
          return {
            name: String(record.name || ""),
            description: String(record.description || ""),
            example: String(record.example || ""),
          };
        })
    : [];

  return {
    workspaceId,
    name: String(args.name || ""),
    displayName: String(args.displayName || ""),
    category:
      args.category === "UTILITY" || args.category === "MARKETING"
        ? args.category
        : "MARKETING",
    language: typeof args.language === "string" ? args.language : "en",
    headerText:
      typeof args.headerText === "string" ? args.headerText : null,
    bodyText: String(args.bodyText || ""),
    footerText:
      typeof args.footerText === "string" ? args.footerText : null,
    variables,
    rationale: typeof args.rationale === "string" ? args.rationale : null,
  };
}
