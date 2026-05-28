/**
 * Sequence Orchestration Service — handles enrollment, starting, and executing sequence nodes.
 * Extracted from pipeline.ts for module separation.
 */

import { prisma } from "@/lib/db";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp, DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { runFollowUpTemplateAgent } from "@/lib/ai/follow-up-template-agent";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
  syncTemplateStatus,
} from "@/lib/whatsapp-templates";
import { sendBusinessAssetMessage } from "@/lib/business-assets";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { composeChannelSystemPrompt } from "@/lib/ai/prompting";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import { validateSequenceDefinition } from "@/lib/sequences/validation";
import { createLogger } from "@/lib/logging";
import { triggerAICall, type TriggerAICallResult } from "./vapi-calls";

const logger = createLogger({ component: "sequences" });

export type SequenceNodeExecutionResult =
  | (Record<string, unknown> & {
      nodeType?: string;
      action?: string;
    })
  | void;

export async function enrollInDefaultSequence(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("enrollInDefaultSequence", {
    workspaceId,
    leadId,
  });
  const defaultSequence = await prisma.sequence.findFirst({
    where: { workspaceId, isDefault: true, isActive: true },
  });
  if (!defaultSequence) {
    timer.success({ enrolled: false, reason: "no_default_sequence" });
    return null;
  }

  const existing = await prisma.sequenceEnrollment.findFirst({
    where: { leadId, sequenceId: defaultSequence.id, status: "ACTIVE" },
  });
  if (existing) {
    timer.success({
      enrolled: true,
      reusedEnrollment: true,
      sequenceId: defaultSequence.id,
      enrollmentId: existing.id,
    });
    return { sequenceId: defaultSequence.id, enrollmentId: existing.id };
  }

  const enrollment = await prisma.sequenceEnrollment.create({
    data: {
      sequenceId: defaultSequence.id,
      leadId,
      status: "ACTIVE",
    },
  });

  // Start the sequence immediately and wait for the first execution path.
  try {
    await startSequence({
      workspaceId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  } catch (error) {
    logger.error("enrollInDefaultSequence.startFailed", error, {
      workspaceId,
      leadId,
      sequenceId: defaultSequence.id,
      enrollmentId: enrollment.id,
    });
  }

  timer.success({
    enrolled: true,
    reusedEnrollment: false,
    sequenceId: defaultSequence.id,
    enrollmentId: enrollment.id,
  });
  return { sequenceId: defaultSequence.id, enrollmentId: enrollment.id };
}

// â”€â”€â”€ SEQUENCE STARTER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function startSequence(data: {
  workspaceId: string;
  sequenceId: string;
  enrollmentId: string;
}): Promise<SequenceNodeExecutionResult> {
  const { workspaceId, sequenceId, enrollmentId } = data;
  const timer = logger.startTimer("startSequence", {
    workspaceId,
    sequenceId,
    enrollmentId,
  });

  const startNode = await prisma.sequenceNode.findFirst({
    where: { sequenceId, type: "TRIGGER" },
  });
  if (!startNode) {
    const error = new Error("Sequence has no trigger node");
    timer.fail(error);
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({ where: { id: sequenceId } });
  const validation = validateSequenceDefinition({
    flowData: sequence?.flowData as { nodes?: unknown; edges?: unknown },
  });
  if (!validation.isValid) {
    const error = new Error(
      `Sequence is not activation-ready: ${validation.errors
        .slice(0, 3)
        .map((issue) => issue.message)
        .join(" ")}`
    );
    timer.fail(error, {
      validationErrors: validation.errors.map((issue) => issue.message),
    });
    throw error;
  }

  const flowData = sequence!.flowData as any;
  const edges = flowData.edges || [];
  const firstEdge = edges.find((e: any) => e.source === startNode.nodeId);

  if (!firstEdge?.target) {
    const error = new Error("Trigger node is missing its first connected step.");
    timer.fail(error);
    throw error;
  }

  const result = await executeSequenceNode({
    workspaceId,
    enrollmentId,
    nodeId: firstEdge.target,
  });
  timer.success({
    startNodeId: startNode.nodeId,
    nextNodeId: firstEdge.target,
  });
  return result;
}

type SequenceNodeFailureHandler = (
  reason: string,
  handoffReason?: "LOW_CONFIDENCE" | "TEMPLATE_NOT_APPROVED" | null
) => Promise<void>;

type SequenceNodeHandlerContext = {
  workspaceId: string;
  enrollmentId: string;
  nodeId: string;
  enrollment: any;
  lead: any;
  node: any;
  config: Record<string, any>;
  flowData: any;
  timer: ReturnType<typeof logger.startTimer>;
  markSequenceFailure: SequenceNodeFailureHandler;
};

type SequenceNodeHandlerOutcome =
  | { shouldReturn: true; result?: SequenceNodeExecutionResult }
  | { shouldReturn: false; shouldAdvance: boolean };

function sequenceNodeReturn(
  result?: SequenceNodeExecutionResult
): SequenceNodeHandlerOutcome {
  return { shouldReturn: true, result };
}

function sequenceNodeContinue(shouldAdvance: boolean): SequenceNodeHandlerOutcome {
  return { shouldReturn: false, shouldAdvance };
}

// â”€â”€â”€ SEQUENCE NODE EXECUTOR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function executeSequenceNode(data: {
  workspaceId: string;
  enrollmentId: string;
  nodeId: string;
}): Promise<SequenceNodeExecutionResult> {
  const { workspaceId, enrollmentId, nodeId } = data;
  const timer = logger.startTimer("executeSequenceNode", {
    workspaceId,
    enrollmentId,
    nodeId,
  });

  const enrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollmentId },
    include: { lead: true },
  });
  if (!enrollment || enrollment.status !== "ACTIVE") {
    timer.success({
      skipped: true,
      reason: !enrollment ? "missing_enrollment" : "inactive_enrollment",
    });
    return;
  }

  const node = await prisma.sequenceNode.findFirst({
    where: { sequenceId: enrollment.sequenceId, nodeId },
  });
  if (!node) {
    const error = new Error("Node not found");
    timer.fail(error, { sequenceId: enrollment.sequenceId });
    throw error;
  }

  const sequence = await prisma.sequence.findUnique({
    where: { id: enrollment.sequenceId },
  });

  // Update current node position
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: { currentNodeId: nodeId },
  });
  const lead = enrollment.lead;
  await touchLeadAutomationState({
    workspaceId,
    leadId: lead.id,
    status: node.type === "AI_CALL" ? "WAITING_FOR_CALL_RESULT" : "ACTIVE",
    patch: {
      activeSequenceId: enrollment.sequenceId,
      activeEnrollmentId: enrollmentId,
      currentStepKey: nodeId,
    },
  });

  const config = (node.config || {}) as Record<string, any>;
  const flowData = sequence!.flowData as any;
  let shouldAdvance = false;
  logger.info("executeSequenceNode.loaded", {
    workspaceId,
    enrollmentId,
    leadId: lead.id,
    sequenceId: enrollment.sequenceId,
    nodeId,
    nodeType: node.type,
    leadStatus: lead.status,
    configKeys: Object.keys(config),
  });

  // Skip follow-up nodes if lead is already qualified/booked/converted
  const skipStatuses = ["QUALIFIED", "BOOKED", "CONVERTED"];
  if (skipStatuses.includes(lead.status) && ["SEND_MESSAGE", "SCHEDULED_MESSAGE", "WAIT"].includes(node.type)) {
    // Complete the enrollment â€” no need to follow up with qualified leads
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        metadata: {
          ...(enrollment.metadata as any || {}),
          skipReason: `lead_already_${lead.status.toLowerCase()}`,
        },
      },
    });
    timer.success({
      skipped: true,
      reason: `lead_already_${lead.status.toLowerCase()}`,
      nodeType: node.type,
    });
    return;
  }

  const markSequenceFailure = async (
    reason: string,
    handoffReason: "LOW_CONFIDENCE" | "TEMPLATE_NOT_APPROVED" | null = "LOW_CONFIDENCE"
  ) => {
    logger.warn("executeSequenceNode.markSequenceFailure", {
      workspaceId,
      enrollmentId,
      leadId: lead.id,
      nodeId,
      nodeType: node.type,
      reason,
      handoffReason,
    });
    await prisma.sequenceEnrollment.update({
      where: { id: enrollmentId },
      data: {
        metadata: {
          ...(enrollment.metadata as any || {}),
          lastError: reason,
          lastErrorAt: new Date().toISOString(),
          failedNodeId: nodeId,
        },
      },
    });

    await touchLeadAutomationState({
      workspaceId,
      leadId: lead.id,
      status: handoffReason ? "HANDOFF_REQUIRED" : "ACTIVE",
      patch: {
        handoffReason,
        replyRequired: false,
      },
    });
  };

  const handlerContext: SequenceNodeHandlerContext = {
    workspaceId,
    enrollmentId,
    nodeId,
    enrollment,
    lead,
    node,
    config,
    flowData,
    timer,
    markSequenceFailure,
  };
  const handlerResult = await executeSequenceNodeType(handlerContext);
  if (handlerResult?.shouldReturn) {
    return handlerResult.result;
  }
  shouldAdvance = Boolean(handlerResult?.shouldAdvance);

  // Find next node (END, WAIT, and SCHEDULED_MESSAGE are terminal â€” other nodes follow the first edge)
  if (!shouldAdvance) {
    timer.success({
      nodeType: node.type,
      shouldAdvance: false,
    });
    return;
  }

  const terminalTypes = ["END", "WAIT", "SCHEDULED_MESSAGE"];
  if (!terminalTypes.includes(node.type)) {
    const edges = flowData.edges || [];
    const nextEdge = edges.find((e: any) => e.source === nodeId);

    if (nextEdge) {
      logger.info("executeSequenceNode.advancingToNextNode", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        nextNodeId: nextEdge.target,
      });
      const nextResult = await executeSequenceNode({
        workspaceId,
        enrollmentId,
        nodeId: nextEdge.target,
      });
      timer.success({
        nodeType: node.type,
        nextNodeId: nextEdge.target,
      });
      return nextResult;
    } else {
      logger.warn("executeSequenceNode.noNextNodeFound", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
      });
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed_no_next_edge",
      });
      return {
        nodeType: node.type,
        action: "sequence_completed_no_next_edge",
        enrollmentId,
        leadId: lead.id,
      };
    }
  }
}

async function executeSequenceNodeType(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome | null> {
  switch (context.node.type) {
    case "WAIT":
      return handleWaitSequenceNode(context);
    case "SEND_MESSAGE":
      return handleSendMessageSequenceNode(context);
    case "AI_CALL":
      return handleAiCallSequenceNode(context);
    case "SCHEDULED_MESSAGE":
      return handleScheduledMessageSequenceNode(context);
    case "END":
      return handleEndSequenceNode(context);
    default:
      return null;
  }
}

async function handleWaitSequenceNode(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome> {
  const {
    workspaceId,
    enrollmentId,
    nodeId,
    lead,
    node,
    config,
    flowData,
    timer,
    markSequenceFailure,
  } = context;
      // Schedule the next node execution after the wait period
      const waitDays = config.days || 0;
      const waitHours = config.hours || 0;
      const waitMinutes = config.minutes || 0;
      const totalMs =
        waitDays * 86400000 + waitHours * 3600000 + waitMinutes * 60000;
      const executeAt = new Date(Date.now() + (totalMs || 3600000)); // default 1h if all zero
      logger.info("executeSequenceNode.waitScheduling", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        waitDays,
        waitHours,
        waitMinutes,
        totalMs,
        executeAt,
      });

      // Store scheduled execution in enrollment metadata
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: null as any, // will be set below
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });

      // Find next node after wait
      const edges = flowData.edges || [];
      const nextEdge = edges.find((e: any) => e.source === nodeId);
      if (!nextEdge?.target) {
        await markSequenceFailure(
          "This wait step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return sequenceNodeReturn();
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: nextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
          },
        },
      });
      // The sequence-processor cron API route will pick this up
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: nextEdge.target,
      });
      return sequenceNodeReturn();
}

async function handleSendMessageSequenceNode(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome> {
  const {
    workspaceId,
    enrollmentId,
    nodeId,
    enrollment,
    lead,
    node,
    config,
    timer,
    markSequenceFailure,
  } = context;
  let shouldAdvance = false;
      const waConfig = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });
      if (!waConfig) {
        await markSequenceFailure(
          "WhatsApp is not configured for this workspace, so this sequence cannot send messages.",
          "LOW_CONFIDENCE"
        );
        return sequenceNodeReturn();
      }

      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId } });
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { name: true, metadata: true },
      });
      const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
      const runtimeAiConfig = aiConfig
        ? await resolveChatConfig(workspaceId, aiConfig).catch(() => null)
        : null;
      logger.info("executeSequenceNode.sendMessageContext", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        hasWhatsAppConfig: Boolean(waConfig),
        runtimeAiAvailable: Boolean(runtimeAiConfig?.apiKey),
        runtimeAiProvider: runtimeAiConfig?.provider || null,
        runtimeAiModel: runtimeAiConfig?.model || null,
        followUpEnabled: architecture.whatsappFollowUp.enabled,
        hasTemplateId: Boolean(config.templateId),
      });

      if (!architecture.whatsappFollowUp.enabled) {
        await markSequenceFailure(
          "WhatsApp follow-up is disabled in the current workspace settings.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return sequenceNodeReturn();
      }

      // Check 24-hour window
      const within24h = await isWithin24HourWindow(workspaceId, lead.id);
      logger.info("executeSequenceNode.whatsAppWindowEvaluated", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        within24h,
        allowTemplateSendOutside24h:
          architecture.whatsappFollowUp.allowTemplateSendOutside24h,
      });
      if (
        !within24h &&
        !architecture.whatsappFollowUp.allowTemplateSendOutside24h
      ) {
        await markSequenceFailure(
          "This step needs an approved WhatsApp template because the lead is outside the 24-hour window.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "TEMPLATE_NOT_APPROVED"
            : null
        );
        return sequenceNodeReturn();
      }

      let effectiveTemplateId =
        typeof config.templateId === "string" && config.templateId.trim()
          ? config.templateId.trim()
          : null;
      const enrollmentMeta = (enrollment.metadata || {}) as Record<string, any>;
      const pendingTemplateId =
        typeof enrollmentMeta.pendingFollowUpTemplateId === "string"
          ? enrollmentMeta.pendingFollowUpTemplateId
          : null;

      if (!effectiveTemplateId && pendingTemplateId && !within24h) {
        const syncResult = await syncTemplateStatus(pendingTemplateId).catch(
          (error) => {
            logger.warn("executeSequenceNode.pendingTemplateSyncFailed", {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              pendingTemplateId,
              error: error instanceof Error ? error.message : String(error),
            });
            return null;
          }
        );
        const pendingTemplate = await prisma.whatsAppTemplate.findFirst({
          where: { id: pendingTemplateId, workspaceId },
          select: { id: true, status: true, rejectionReason: true },
        });

        if (pendingTemplate?.status === "APPROVED") {
          effectiveTemplateId = pendingTemplate.id;
        } else if (pendingTemplate?.status === "PENDING") {
          const executeAt = new Date(Date.now() + 10 * 60 * 1000);
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...enrollmentMeta,
                scheduledNodeId: nodeId,
                executeAt: executeAt.toISOString(),
                pendingFollowUpTemplateId: pendingTemplateId,
                pendingFollowUpTemplateStatus: pendingTemplate.status,
                pendingFollowUpTemplateLastSync: new Date().toISOString(),
              },
            },
          });
          timer.success({
            nodeType: node.type,
            action: "waiting_for_template_approval",
            pendingTemplateId,
            syncStatus: syncResult?.status || pendingTemplate.status,
            retryAt: executeAt,
          });
          return sequenceNodeReturn();
        } else if (
          pendingTemplate?.status === "REJECTED" &&
          Number(enrollmentMeta.pendingFollowUpTemplateAttemptCount || 0) >= 2
        ) {
          await markSequenceFailure(
            pendingTemplate.rejectionReason ||
              "Meta rejected the generated follow-up template after the allowed retry attempts.",
            architecture.whatsappFollowUp.allowHumanHandoff
              ? "TEMPLATE_NOT_APPROVED"
              : null
          );
          return sequenceNodeReturn();
        }
      }

      if (
        !effectiveTemplateId &&
        !within24h &&
        architecture.orchestration.requireApprovedTemplateOutside24h &&
        runtimeAiConfig?.apiKey
      ) {
        const allNodes = await prisma.sequenceNode.findMany({
          where: { sequenceId: enrollment.sequenceId },
        });
        const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
        const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);
        const lastMsg = await prisma.message.findFirst({
          where: {
            conversation: { leadId: lead.id, workspaceId },
            role: "ASSISTANT",
          },
          orderBy: { createdAt: "desc" },
        });
        const daysSinceLastContact = lastMsg
          ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
          : 0;
        const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);
        const conversation = await prisma.conversation.findFirst({
          where: { leadId: lead.id, workspaceId },
          orderBy: { updatedAt: "desc" },
          select: { id: true },
        });
        const baseFollowUpPrompt = workspace
          ? composeChannelSystemPrompt({
              channel: "WHATSAPP_FOLLOW_UP",
              basePrompt: aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
              workspaceName: workspace.name,
              businessProfile: getWorkspaceBusinessProfile(workspace.metadata),
              agentArchitecture: architecture,
            })
          : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT;

        const plan = await runFollowUpTemplateAgent({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id || null,
          provider: runtimeAiConfig.provider as LLMProvider,
          apiKey: runtimeAiConfig.apiKey,
          model: runtimeAiConfig.model,
          unifiedContext: unifiedCtx,
          baseFollowUpPrompt,
          sequenceContext: {
            step: Math.max(0, currentIndex) + 1,
            totalSteps: Math.max(1, sendNodes.length),
            daysSinceLastContact,
          },
          staticMessage: config.message || "",
          allowFreeText: false,
          triggerSource: "sequence_send_message_outside_window",
          sequenceExecution: {
            sequenceId: enrollment.sequenceId,
            enrollmentId,
            nodeId,
            nodeType: "SEND_MESSAGE",
            source: "execute_sequence_node",
          },
        });

        logger.info("executeSequenceNode.followUpTemplateAgentCompleted", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          traceId: plan.traceId,
          mode: plan.mode,
          templateId: plan.templateId || null,
        });

        if (plan.mode === "SEND_APPROVED_TEMPLATE" && plan.templateId) {
          effectiveTemplateId = plan.templateId;
        } else if (
          plan.mode === "WAITING_FOR_TEMPLATE_APPROVAL" &&
          plan.templateId
        ) {
          const executeAt = new Date(Date.now() + 10 * 60 * 1000);
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...enrollmentMeta,
                scheduledNodeId: nodeId,
                executeAt: executeAt.toISOString(),
                pendingFollowUpTemplateId: plan.templateId,
                pendingFollowUpTemplateName: plan.templateName || null,
                pendingFollowUpTemplateReason: plan.reason,
                pendingFollowUpTemplateAttemptCount:
                  Number(enrollmentMeta.pendingFollowUpTemplateAttemptCount || 0) + 1,
              },
            },
          });
          await touchLeadAutomationState({
            workspaceId,
            leadId: lead.id,
            status: "ACTIVE",
            patch: {
              currentStepKey: nodeId,
              replyRequired: false,
              handoffReason: null,
            },
          });
          timer.success({
            nodeType: node.type,
            action: "template_submitted_waiting_for_approval",
            templateId: plan.templateId,
            retryAt: executeAt,
          });
          return sequenceNodeReturn();
        } else {
          await markSequenceFailure(
            plan.humanHandoffReason ||
              plan.reason ||
              "The follow-up template agent could not produce an approved template plan.",
            architecture.whatsappFollowUp.allowHumanHandoff
              ? "TEMPLATE_NOT_APPROVED"
              : null
          );
          return sequenceNodeReturn();
        }
      }

      // If a templateId is configured or selected by the agent, use template-based sending
      if (effectiveTemplateId) {
        const template = await prisma.whatsAppTemplate.findUnique({
          where: { id: effectiveTemplateId },
        });

        if (!template) {
          await markSequenceFailure(
            "The selected WhatsApp template no longer exists.",
            "TEMPLATE_NOT_APPROVED"
          );
          return sequenceNodeReturn();
        }

        // Generate AI-powered variable values
        let variableValues: Record<string, string> = {};

        if (
          runtimeAiConfig?.apiKey &&
          architecture.whatsappFollowUp.allowTemplateVariableGeneration
        ) {
          try {
            logger.info("executeSequenceNode.aiVariableGenerationRequested", {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              templateId: template.id,
              templateName: template.name,
              provider: runtimeAiConfig.provider,
              model: runtimeAiConfig.model,
            });
            const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);
            const allNodes = await prisma.sequenceNode.findMany({
              where: { sequenceId: enrollment.sequenceId },
            });
            const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
            const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);
            const lastMsg = await prisma.message.findFirst({
              where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
              orderBy: { createdAt: "desc" },
            });
            const daysSinceLastContact = lastMsg
              ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
              : 0;

            variableValues = await generateTemplateVariables(
              runtimeAiConfig.provider as LLMProvider,
              runtimeAiConfig.apiKey,
              runtimeAiConfig.model,
              {
                bodyText: template.bodyText,
                variables: (template.variables || []) as Array<{ name: string; description: string; example: string }>,
              },
              unifiedCtx,
              { step: currentIndex + 1, totalSteps: sendNodes.length, daysSinceLastContact }
            );
          } catch (e) {
            logger.error("executeSequenceNode.aiVariableGenerationFailed", e, {
              workspaceId,
              enrollmentId,
              leadId: lead.id,
              nodeId,
              templateId: template.id,
              templateName: template.name,
            });
          }
        }

        // Always set first_name from lead data
        variableValues.first_name = lead.name || lead.whatsappName || "there";
        if ("business_name" in variableValues) {
          const ws = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
          variableValues.business_name = ws?.name || variableValues.business_name;
        }

        const result = await sendTemplateMessage({
          workspaceId,
          leadId: lead.id,
          templateId: template.id,
          variableOverrides: variableValues,
        });
        logger.info("executeSequenceNode.templateSendAttempted", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          templateId: template.id,
          templateName: template.name,
          variableKeys: Object.keys(variableValues),
          within24h,
        });

        if (result.success && result.sentText) {
          const conversation = await prisma.conversation.findFirst({
            where: { leadId: lead.id, workspaceId },
            orderBy: { updatedAt: "desc" },
          });
          await createOutboundMessageRecord({
            workspaceId,
            leadId: lead.id,
            conversationId: conversation?.id,
            externalMessageId: result.messageId,
            templateId: template.id,
            templateName: template.name,
            sendMode: within24h ? "template_as_free_text" : "template",
            content: result.sentText,
            variableData: variableValues,
          });
          if (conversation) {
            await prisma.message.create({
              data: {
                conversationId: conversation.id,
                role: "ASSISTANT",
                content: result.sentText,
                whatsappMsgId: result.messageId,
                metadata: {
                  source: "sequence",
                  nodeId,
                  templateId: template.id,
                  templateName: template.name,
                  within24hWindow: within24h,
                  sentVia: within24h ? "free_text" : "template",
                },
              },
            });
          }
          await touchLeadAutomationState({
            workspaceId,
            leadId: lead.id,
            status: "WAITING_FOR_REPLY",
            patch: {
              lastOutboundAt: new Date(),
              replyRequired: true,
            },
          });
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: {
              metadata: {
                ...(enrollment.metadata as any || {}),
                pendingFollowUpTemplateId: null,
                pendingFollowUpTemplateName: null,
                pendingFollowUpTemplateReason: null,
                pendingFollowUpTemplateStatus: null,
                pendingFollowUpTemplateLastSync: null,
                pendingFollowUpTemplateAttemptCount: null,
              },
            },
          });
          shouldAdvance = true;
          logger.info("executeSequenceNode.templateSent", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
          });
        } else {
          logger.error("executeSequenceNode.templateSendFailed", undefined, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            templateId: template.id,
            templateName: template.name,
            errorMessage: result.error || null,
          });
          await markSequenceFailure(
            result.error || "The WhatsApp template could not be sent.",
            "TEMPLATE_NOT_APPROVED"
          );
        }
        return sequenceNodeContinue(shouldAdvance);
      }

      // Fallback: No template configured â€” use AI-generated free text or static message
      // This only works within the 24h window
      if (
        !within24h &&
        architecture.orchestration.requireApprovedTemplateOutside24h
      ) {
        logger.warn("executeSequenceNode.freeTextBlockedOutside24h", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
        });
        await markSequenceFailure(
          "Cannot send a free-text follow-up outside the 24-hour WhatsApp window without an approved template.",
          "TEMPLATE_NOT_APPROVED"
        );
        return sequenceNodeReturn();
      }

      let message: string;
      let assetId: string | null = null;

      if (runtimeAiConfig?.apiKey && architecture.whatsappFollowUp.allowAiGeneratedFreeText) {
        try {
          logger.info("executeSequenceNode.aiFollowUpGenerationRequested", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            provider: runtimeAiConfig.provider,
            model: runtimeAiConfig.model,
          });
          const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id);

          const allNodes = await prisma.sequenceNode.findMany({
            where: { sequenceId: enrollment.sequenceId },
          });
          const sendNodes = allNodes.filter((n) => n.type === "SEND_MESSAGE");
          const currentIndex = sendNodes.findIndex((n) => n.nodeId === nodeId);

          const lastMsg = await prisma.message.findFirst({
            where: { conversation: { leadId: lead.id, workspaceId }, role: "ASSISTANT" },
            orderBy: { createdAt: "desc" },
          });
          const daysSinceLastContact = lastMsg
            ? Math.floor((Date.now() - lastMsg.createdAt.getTime()) / 86400000)
            : 0;

          const followUp = await generateFollowUp(
            runtimeAiConfig.provider as LLMProvider,
            runtimeAiConfig.apiKey,
            runtimeAiConfig.model,
            unifiedCtx,
            {
              step: currentIndex + 1,
              totalSteps: sendNodes.length,
              daysSinceLastContact,
            },
            workspace
                ? composeChannelSystemPrompt({
                    channel: "WHATSAPP_FOLLOW_UP",
                    basePrompt:
                    aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
                    workspaceName: workspace.name,
                    businessProfile: getWorkspaceBusinessProfile(
                      workspace.metadata
                  ),
                  agentArchitecture: architecture,
                })
              : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT
          );
          message = followUp.message;
          assetId = followUp.assetId || null;
          logger.info("executeSequenceNode.aiFollowUpGenerated", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            messageLength: message.length,
            assetId,
          });
        } catch (e) {
          logger.error("executeSequenceNode.aiFollowUpGenerationFailed", e, {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
          });
          message = config.message || "";
          message = message
            .replace("{{name}}", lead.name || lead.whatsappName || "there")
            .replace("{{company}}", lead.company || "your company");
          logger.warn("executeSequenceNode.aiFollowUpFallbackToStaticMessage", {
            workspaceId,
            enrollmentId,
            leadId: lead.id,
            nodeId,
            fallbackMessageLength: message.length,
          });
        }
      } else {
        message = config.message || "";
        message = message
          .replace("{{name}}", lead.name || lead.whatsappName || "there")
          .replace("{{company}}", lead.company || "your company");
        logger.info("executeSequenceNode.staticMessagePrepared", {
          workspaceId,
          enrollmentId,
          leadId: lead.id,
          nodeId,
          messageLength: message.length,
        });
      }

      if (!message.trim()) {
        await markSequenceFailure(
          "The follow-up message is empty, so the sequence stopped instead of sending a blank message.",
          architecture.whatsappFollowUp.allowHumanHandoff
            ? "LOW_CONFIDENCE"
            : null
        );
        return sequenceNodeReturn();
      }

      const conversation = await prisma.conversation.findFirst({
        where: { leadId: lead.id, workspaceId },
        orderBy: { updatedAt: "desc" },
      });
      logger.info("executeSequenceNode.outboundReplyAttempting", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        usingAsset:
          Boolean(assetId) && architecture.whatsappFollowUp.allowAssetSelection,
        conversationId: conversation?.id || null,
        messageLength: message.length,
      });
      if (assetId && architecture.whatsappFollowUp.allowAssetSelection) {
        await sendBusinessAssetMessage({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          assetId,
          to: lead.whatsappPhone,
          client,
          caption: message,
          sendMode: "sequence_asset",
        });
      } else {
        const msgId = await client.sendTextMessage(lead.whatsappPhone, message);
        await createOutboundMessageRecord({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation?.id,
          externalMessageId: msgId,
          sendMode: "sequence_free_text",
          content: message,
        });

        if (conversation) {
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              role: "ASSISTANT",
              content: message,
              whatsappMsgId: msgId,
              metadata: {
                source: "sequence",
                nodeId,
                within24hWindow: true,
                sentVia: "free_text",
              },
            },
          });
        }
      }
      await touchLeadAutomationState({
        workspaceId,
        leadId: lead.id,
        status: "WAITING_FOR_REPLY",
        patch: {
          lastOutboundAt: new Date(),
          replyRequired: true,
        },
      });
      shouldAdvance = true;
      logger.info("executeSequenceNode.messageSent", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        usedAsset:
          Boolean(assetId) && architecture.whatsappFollowUp.allowAssetSelection,
      });
      return sequenceNodeContinue(shouldAdvance);
}

async function handleAiCallSequenceNode(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome> {
  const {
    workspaceId,
    enrollmentId,
    nodeId,
    enrollment,
    lead,
    node,
    timer,
    markSequenceFailure,
  } = context;
      let call: TriggerAICallResult;
      try {
        call = await triggerAICall({
          workspaceId,
          leadId: lead.id,
          enrollmentId,
        });
      } catch (error) {
        await markSequenceFailure(
          error instanceof Error
            ? error.message
            : "The Vapi AI call could not be initiated.",
          "LOW_CONFIDENCE"
        );
        timer.fail(error, {
          nodeType: node.type,
          action: "ai_call_failed",
        });
        throw error;
      }

      const callInfo = call.leadFlow;
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          metadata: {
            ...(enrollment.metadata as any || {}),
            completedByNodeId: nodeId,
            completionReason: "ai_call_triggered",
            aiCall: {
              provider: callInfo.provider,
              providerCallId: callInfo.providerCallId,
              callLogId: callInfo.callLogId,
              status: callInfo.status,
              assistantId: callInfo.assistantId,
              phoneNumberId: callInfo.phoneNumberId,
              conversationId: callInfo.conversationId,
              nodeId,
              triggeredAt: new Date().toISOString(),
            },
          },
        },
      });
      timer.success({
        nodeType: node.type,
        action: "ai_call_triggered",
        callId: callInfo.providerCallId,
        callLogId: callInfo.callLogId,
        assistantId: callInfo.assistantId,
      });
      return sequenceNodeReturn({
        nodeType: node.type,
        action: "ai_call_triggered",
        provider: callInfo.provider,
        callId: callInfo.providerCallId,
        callLogId: callInfo.callLogId,
        assistantId: callInfo.assistantId,
        phoneNumberId: callInfo.phoneNumberId,
        enrollmentId,
        leadId: lead.id,
      });
}

async function handleScheduledMessageSequenceNode(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome> {
  const {
    workspaceId,
    enrollmentId,
    nodeId,
    enrollment,
    lead,
    node,
    config,
    flowData,
    timer,
    markSequenceFailure,
  } = context;
      // Calculate exact target time: enrollment start + days offset, at specific time
      const delayDays = config.days || 0;
      const targetTime = config.time || "11:00";
      const [targetHour, targetMinute] = targetTime.split(":").map(Number);

      // Base date: enrollment started + delay days
      const baseDate = new Date(enrollment.startedAt);
      baseDate.setDate(baseDate.getDate() + delayDays);
      baseDate.setHours(targetHour, targetMinute, 0, 0);

      // If the target time already passed, schedule for the next day
      const executeAt = baseDate.getTime() > Date.now()
        ? baseDate
        : new Date(baseDate.getTime() + 86400000);
      logger.info("executeSequenceNode.scheduledMessagePlanned", {
        workspaceId,
        enrollmentId,
        leadId: lead.id,
        nodeId,
        delayDays,
        targetTime,
        executeAt,
        hasTemplate: Boolean(config.templateId),
      });

      // Store scheduled execution (include templateId if configured)
      const schedEdges = flowData.edges || [];
      const schedNextEdge = schedEdges.find((e: any) => e.source === nodeId);

      if (!schedNextEdge?.target) {
        await markSequenceFailure(
          "This scheduled message step is missing its next connected node.",
          "LOW_CONFIDENCE"
        );
        return sequenceNodeReturn();
      }

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: schedNextEdge.target,
            executeAt: executeAt.toISOString(),
            waitNodeId: nodeId,
            scheduledMessage: config.message || "",
            ...(config.templateId ? {
              scheduledTemplateId: config.templateId,
              scheduledTemplateName: config.templateName || null,
            } : {}),
          },
        },
      });
      // The cron processor will pick this up, check if lead is qualified, and send
      timer.success({
        nodeType: node.type,
        scheduledFor: executeAt,
        nextNodeId: schedNextEdge.target,
        hasTemplate: Boolean(config.templateId),
      });
      return sequenceNodeReturn();
}

async function handleEndSequenceNode(
  context: SequenceNodeHandlerContext
): Promise<SequenceNodeHandlerOutcome> {
  const { enrollmentId, node, timer } = context;
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      timer.success({
        nodeType: node.type,
        action: "sequence_completed",
      });
      return sequenceNodeReturn();
}

export async function cancelSequencesOnReply(workspaceId: string, leadId: string) {
  const timer = logger.startTimer("cancelSequencesOnReply", {
    workspaceId,
    leadId,
  });
  const cancelledAt = new Date();
  const result = await prisma.sequenceEnrollment.updateMany({
    where: { leadId, status: "ACTIVE" },
    data: {
      status: "CANCELLED",
      completedAt: cancelledAt,
    },
  });

  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "ACTIVE",
    patch: {
      activeSequenceId: null,
      activeEnrollmentId: null,
      currentStepKey: null,
      replyRequired: false,
    },
  });

  timer.success({
    cancelledCount: result.count,
  });
  return result.count;
}

