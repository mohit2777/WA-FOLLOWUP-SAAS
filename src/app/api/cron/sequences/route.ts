import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { executeSequenceNode } from "@/lib/services/sequences";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp, DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { runFollowUpTemplateAgent } from "@/lib/ai/follow-up-template-agent";
import type { LLMProvider } from "@/lib/ai/llm";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { sendBusinessAssetMessage } from "@/lib/business-assets";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
  syncTemplateStatus,
} from "@/lib/whatsapp-templates";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { processDueAutomationJobsBatch } from "@/lib/automation/runner";
import {
  getAutomationJobBatchSize,
  getAutomationWorkerConcurrency,
} from "@/lib/automation/worker-policy";
import { composeChannelSystemPrompt } from "@/lib/ai/prompting";
import { createCorrelationId, createLogger } from "@/lib/logging";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import { renewDueWhatsAppAccessTokens } from "@/lib/whatsapp-token-renewal";

export const maxDuration = 60;

/**
 * Cron endpoint to process scheduled sequence nodes (WAIT delays).
 * 
 * Call this on a schedule (e.g. every minute via Supabase pg_cron,
 * Vercel cron, or an external cron service).
 *
 * GET /api/cron/sequences
 * Authorization: Bearer CRON_SECRET
 */
export async function GET(req: NextRequest) {
  const requestId = createCorrelationId("sequence_cron");
  const logger = createLogger({
    component: "sequenceCron",
    requestId,
  });
  // Verify cron secret via Authorization header. Query-key fallback is dev-only
  // because URLs can be captured in proxy and hosting logs.
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const queryKey =
    process.env.NODE_ENV !== "production"
      ? req.nextUrl.searchParams.get("key")
      : null;
  const secret = bearerToken || queryKey;

  if (secret !== process.env.CRON_SECRET) {
    logger.warn("cron.sequences.unauthorized");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const timer = logger.startTimer("cron.sequences.run");
  try {
    const now = new Date();
    const sequenceBatchSize = Number(
      process.env.SEQUENCE_CRON_BATCH_SIZE || "25"
    );
    const automationJobBatchSize = getAutomationJobBatchSize();
    const tokenRenewalBatchSize = Number(
      process.env.WHATSAPP_TOKEN_RENEWAL_BATCH_SIZE || "10"
    );
    logger.info("cron.sequences.started", {
      now,
      sequenceBatchSize,
      automationJobBatchSize,
      tokenRenewalBatchSize,
    });

    const dueEnrollmentRows = await prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id
        FROM "SequenceEnrollment"
        WHERE status = 'ACTIVE'
          AND metadata IS NOT NULL
          AND jsonb_typeof(metadata) = 'object'
          AND NULLIF(metadata->>'scheduledNodeId', '') IS NOT NULL
          AND NULLIF(metadata->>'executeAt', '') IS NOT NULL
          AND (metadata->>'executeAt')::timestamptz <= NOW()
        ORDER BY (metadata->>'executeAt')::timestamptz ASC
        LIMIT ${sequenceBatchSize}
      `
    );

    const dueEnrollmentIds = dueEnrollmentRows.map((row) => row.id);
    logger.info("cron.sequences.dueEnrollmentsFetched", {
      dueEnrollmentCount: dueEnrollmentIds.length,
      dueEnrollmentIds,
    });
    const enrollments = dueEnrollmentIds.length
      ? await prisma.sequenceEnrollment.findMany({
          where: {
            id: { in: dueEnrollmentIds },
          },
          include: {
            lead: {
              select: {
                id: true,
                workspaceId: true,
                status: true,
                whatsappPhone: true,
                name: true,
                whatsappName: true,
                company: true,
              },
            },
          },
        })
      : [];

    const enrollmentOrder = new Map(
      dueEnrollmentIds.map((id, index) => [id, index] as const)
    );
    enrollments.sort(
      (left, right) =>
        (enrollmentOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (enrollmentOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER)
    );

    let processed = 0;
    const nextNodeResults: Array<Record<string, unknown>> = [];

    for (const enrollment of enrollments) {
      const meta = enrollment.metadata as any;
      if (!meta?.scheduledNodeId || !meta?.executeAt) continue;

      const executeAt = new Date(meta.executeAt);
      if (executeAt > now) continue;

      const lead = enrollment.lead;
      logger.info("cron.sequences.processingEnrollment", {
        enrollmentId: enrollment.id,
        leadId: lead.id,
        workspaceId: lead.workspaceId,
        scheduledNodeId: meta.scheduledNodeId,
        waitNodeId: meta.waitNodeId || null,
        executeAt,
        leadStatus: lead.status,
        hasScheduledMessage: Boolean(meta.scheduledMessage),
        hasScheduledTemplateId: Boolean(meta.scheduledTemplateId),
      });

      // Skip if lead is already qualified/booked/converted
      const skipStatuses = ["QUALIFIED", "BOOKED", "CONVERTED"];
      if (skipStatuses.includes(lead.status)) {
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            metadata: {
              ...(meta || {}),
              scheduledNodeId: null,
              executeAt: null,
              skipReason: `lead_already_${lead.status.toLowerCase()}`,
            },
          },
        });
        processed++;
        continue;
      }

      // Handle scheduled message nodes — send the message before advancing
      let deliveryFailedReason: string | null = null;
      let deliverySucceeded = false;
      let deliveryDeferred = false;

      if (meta.scheduledMessage || meta.scheduledTemplateId) {
        try {
          logger.info("cron.sequences.scheduledDeliveryStarting", {
            enrollmentId: enrollment.id,
            leadId: lead.id,
            workspaceId: lead.workspaceId,
            scheduledNodeId: meta.scheduledNodeId,
            hasScheduledMessage: Boolean(meta.scheduledMessage),
            hasScheduledTemplateId: Boolean(meta.scheduledTemplateId),
          });
          const waConfig = await prisma.whatsAppConfig.findUnique({
            where: { workspaceId: lead.workspaceId },
          });
          if (waConfig) {
            const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId: lead.workspaceId } });
            const workspace = await prisma.workspace.findUnique({
              where: { id: lead.workspaceId },
              select: { name: true, metadata: true },
            });
            const runtimeAiConfig = aiConfig
              ? await resolveChatConfig(lead.workspaceId, aiConfig).catch(
                  () => null
                )
              : null;
            logger.info("cron.sequences.deliveryContextLoaded", {
              enrollmentId: enrollment.id,
              leadId: lead.id,
              workspaceId: lead.workspaceId,
              runtimeAiAvailable: Boolean(runtimeAiConfig?.apiKey),
              runtimeAiProvider: runtimeAiConfig?.provider || null,
              runtimeAiModel: runtimeAiConfig?.model || null,
              hasWorkspace: Boolean(workspace),
            });

            // --- Template-based sending ---
            if (meta.scheduledTemplateId) {
              const template = await prisma.whatsAppTemplate.findUnique({
                where: { id: meta.scheduledTemplateId },
              });

              if (template) {
                const latestTemplate =
                  template.status === "APPROVED"
                    ? template
                    : await syncTemplateStatus(template.id)
                        .then(() =>
                          prisma.whatsAppTemplate.findUnique({
                            where: { id: template.id },
                          })
                        )
                        .catch((error) => {
                          logger.warn("cron.sequences.templateStatusSyncFailed", {
                            enrollmentId: enrollment.id,
                            leadId: lead.id,
                            workspaceId: lead.workspaceId,
                            templateId: template.id,
                            error:
                              error instanceof Error
                                ? error.message
                                : String(error),
                          });
                          return template;
                        });

                if (latestTemplate?.status === "PENDING") {
                  const retryAt = new Date(Date.now() + 10 * 60 * 1000);
                  await prisma.sequenceEnrollment.update({
                    where: { id: enrollment.id },
                    data: {
                      metadata: {
                        ...(meta || {}),
                        executeAt: retryAt.toISOString(),
                        scheduledTemplateId: latestTemplate.id,
                        scheduledTemplateName: latestTemplate.name,
                        pendingFollowUpTemplateId: latestTemplate.id,
                        pendingFollowUpTemplateStatus: "PENDING",
                        pendingFollowUpTemplateLastSync:
                          new Date().toISOString(),
                      },
                    },
                  });
                  deliveryDeferred = true;
                } else if (
                  latestTemplate?.status === "REJECTED" &&
                  Number(meta.pendingFollowUpTemplateAttemptCount || 0) >= 2
                ) {
                  deliveryFailedReason =
                    latestTemplate.rejectionReason ||
                    "Meta rejected the scheduled template after retry attempts.";
                } else {
                  let variables: Record<string, string> = {};
                if (runtimeAiConfig?.apiKey && latestTemplate?.variables) {
                  try {
                    logger.info("cron.sequences.templateVariableGenerationRequested", {
                      enrollmentId: enrollment.id,
                      leadId: lead.id,
                      workspaceId: lead.workspaceId,
                      templateId: latestTemplate.id,
                      templateName: latestTemplate.name,
                      provider: runtimeAiConfig.provider,
                      model: runtimeAiConfig.model,
                    });
                    const ctx = await buildUnifiedContext(lead.workspaceId, lead.id);
                    variables = await generateTemplateVariables(
                      runtimeAiConfig.provider as LLMProvider,
                      runtimeAiConfig.apiKey,
                      runtimeAiConfig.model,
                      latestTemplate as any,
                      ctx,
                      { step: 1, totalSteps: 1, daysSinceLastContact: meta.days || 0 }
                    );
                  } catch {
                    // Use fallback defaults
                    variables = { first_name: lead.name || lead.whatsappName || "there", business_name: workspace?.name || "our team" };
                  }
                } else {
                  variables = { first_name: lead.name || lead.whatsappName || "there", business_name: workspace?.name || "our team" };
                }

                const result = await sendTemplateMessage({
                  workspaceId: lead.workspaceId,
                  leadId: lead.id,
                  templateId: latestTemplate?.id || template.id,
                  variableOverrides: variables,
                });
                logger.info("cron.sequences.templateSendAttempted", {
                  enrollmentId: enrollment.id,
                  leadId: lead.id,
                  workspaceId: lead.workspaceId,
                  templateId: latestTemplate?.id || template.id,
                  templateName: latestTemplate?.name || template.name,
                  variableKeys: Object.keys(variables),
                  success: result.success,
                });

                // Save message to conversation
                const conversation = await prisma.conversation.findFirst({
                  where: { leadId: lead.id, workspaceId: lead.workspaceId },
                  orderBy: { updatedAt: "desc" },
                });
                if (result.success) {
                  await createOutboundMessageRecord({
                    workspaceId: lead.workspaceId,
                    leadId: lead.id,
                    conversationId: conversation?.id,
                    externalMessageId: result.messageId,
                    templateId: template.id,
                    templateName: template.name,
                    sendMode: "scheduled_template",
                    content: result.sentText || latestTemplate?.bodyText || template.bodyText,
                    variableData: variables,
                  });
                }
                if (conversation && result.success) {
                  await prisma.message.create({
                    data: {
                      conversationId: conversation.id,
                      role: "ASSISTANT",
                      content: result.sentText || latestTemplate?.bodyText || template.bodyText,
                      whatsappMsgId: result.messageId,
                      metadata: {
                        source: "scheduled_template_message",
                        nodeId: meta.waitNodeId,
                        templateId: latestTemplate?.id || template.id,
                        templateName: latestTemplate?.name || template.name,
                      },
                    },
                  });
                  await touchLeadAutomationState({
                    workspaceId: lead.workspaceId,
                    leadId: lead.id,
                    status: "WAITING_FOR_REPLY",
                    patch: {
                      lastOutboundAt: new Date(),
                      replyRequired: true,
                    },
                  });
                  deliverySucceeded = true;
                } else if (!result.success) {
                  logger.error(
                    "cron.sequences.templateSendFailed",
                    undefined,
                    {
                      enrollmentId: enrollment.id,
                      leadId: lead.id,
                      workspaceId: lead.workspaceId,
                      templateId: template.id,
                      templateName: template.name,
                      errorMessage: result.error || null,
                    }
                  );
                  deliveryFailedReason =
                    result.error || "The scheduled WhatsApp template could not be sent.";
                  }
                }
              } else {
                deliveryFailedReason =
                  "The selected scheduled WhatsApp template no longer exists.";
              }
            } else {
              // --- Legacy free-text sending ---
              const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
              const within24h = await isWithin24HourWindow(lead.workspaceId, lead.id);
              logger.info("cron.sequences.freeTextWindowEvaluated", {
                enrollmentId: enrollment.id,
                leadId: lead.id,
                workspaceId: lead.workspaceId,
                within24h,
              });

              if (!within24h) {
                logger.warn("cron.sequences.freeTextBlockedOutside24h", {
                  enrollmentId: enrollment.id,
                  leadId: lead.id,
                  workspaceId: lead.workspaceId,
                });
                const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
                if (runtimeAiConfig?.apiKey) {
                  const sourceNodeId =
                    typeof meta.waitNodeId === "string" && meta.waitNodeId.trim()
                      ? meta.waitNodeId.trim()
                      : null;
                  if (!sourceNodeId) {
                    deliveryFailedReason =
                      "Scheduled follow-up metadata is missing the source sequence node, so the template agent was not allowed to run.";
                  } else {
                    const ctx = await buildUnifiedContext(lead.workspaceId, lead.id);
                    const conversation = await prisma.conversation.findFirst({
                      where: { leadId: lead.id, workspaceId: lead.workspaceId },
                      orderBy: { updatedAt: "desc" },
                      select: { id: true },
                    });
                    const plan = await runFollowUpTemplateAgent({
                      workspaceId: lead.workspaceId,
                      leadId: lead.id,
                      conversationId: conversation?.id || null,
                      provider: runtimeAiConfig.provider as LLMProvider,
                      apiKey: runtimeAiConfig.apiKey,
                      model: runtimeAiConfig.model,
                      unifiedContext: ctx,
                      baseFollowUpPrompt: workspace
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
                        : aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
                      sequenceContext: {
                        step: 1,
                        totalSteps: 1,
                        daysSinceLastContact: meta.days || 0,
                      },
                      staticMessage: meta.scheduledMessage || "",
                      allowFreeText: false,
                      triggerSource: "scheduled_message_outside_window",
                      sequenceExecution: {
                        sequenceId: enrollment.sequenceId,
                        enrollmentId: enrollment.id,
                        nodeId: sourceNodeId,
                        nodeType: "SCHEDULED_MESSAGE",
                        source: "scheduled_delivery_cron",
                      },
                    });

                    if (
                      plan.mode === "SEND_APPROVED_TEMPLATE" &&
                      plan.templateId
                    ) {
                      await prisma.sequenceEnrollment.update({
                        where: { id: enrollment.id },
                        data: {
                          metadata: {
                            ...(meta || {}),
                            executeAt: new Date(Date.now() + 1000).toISOString(),
                            scheduledTemplateId: plan.templateId,
                            scheduledTemplateName: plan.templateName || null,
                            pendingFollowUpTemplateId: null,
                          },
                        },
                      });
                      deliveryDeferred = true;
                    } else if (
                      plan.mode === "WAITING_FOR_TEMPLATE_APPROVAL" &&
                      plan.templateId
                    ) {
                      const retryAt = new Date(Date.now() + 10 * 60 * 1000);
                      await prisma.sequenceEnrollment.update({
                        where: { id: enrollment.id },
                        data: {
                          metadata: {
                            ...(meta || {}),
                            executeAt: retryAt.toISOString(),
                            pendingFollowUpTemplateId: plan.templateId,
                            pendingFollowUpTemplateName:
                              plan.templateName || null,
                            pendingFollowUpTemplateReason: plan.reason,
                            pendingFollowUpTemplateAttemptCount:
                              Number(meta.pendingFollowUpTemplateAttemptCount || 0) + 1,
                          },
                        },
                      });
                      deliveryDeferred = true;
                    } else {
                      deliveryFailedReason =
                        plan.humanHandoffReason ||
                        plan.reason ||
                        "The follow-up template agent could not create an approved-template path.";
                    }
                  }
                } else {
                  deliveryFailedReason =
                    "Scheduled free-text cannot be sent outside the 24-hour WhatsApp window without an approved template.";
                }
              } else {
                let message = meta.scheduledMessage;
                let assetId: string | null = null;
                const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
                if (runtimeAiConfig?.apiKey) {
                  try {
                    logger.info("cron.sequences.aiFollowUpGenerationRequested", {
                      enrollmentId: enrollment.id,
                      leadId: lead.id,
                      workspaceId: lead.workspaceId,
                      provider: runtimeAiConfig.provider,
                      model: runtimeAiConfig.model,
                    });
                    const ctx = await buildUnifiedContext(lead.workspaceId, lead.id);
                    const followUp = await generateFollowUp(
                      runtimeAiConfig.provider as LLMProvider,
                      runtimeAiConfig.apiKey,
                      runtimeAiConfig.model,
                      ctx,
                      { step: 1, totalSteps: 1, daysSinceLastContact: meta.days || 0 },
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
                    assetId = architecture.whatsappFollowUp.allowAssetSelection
                      ? followUp.assetId || null
                      : null;
                    logger.info("cron.sequences.aiFollowUpGenerated", {
                      enrollmentId: enrollment.id,
                      leadId: lead.id,
                      workspaceId: lead.workspaceId,
                      messageLength: message.length,
                      assetId,
                    });
                  } catch {
                    // fallback to stored message
                    logger.warn("cron.sequences.aiFollowUpFallbackToStoredMessage", {
                      enrollmentId: enrollment.id,
                      leadId: lead.id,
                      workspaceId: lead.workspaceId,
                    });
                  }
                }

                message = message
                  .replace("{{name}}", lead.name || lead.whatsappName || "there")
                  .replace("{{company}}", lead.company || "your company");

                const conversation = await prisma.conversation.findFirst({
                  where: { leadId: lead.id, workspaceId: lead.workspaceId },
                  orderBy: { updatedAt: "desc" },
                });
                if (assetId) {
                  logger.info("cron.sequences.assetReplyAttempting", {
                    enrollmentId: enrollment.id,
                    leadId: lead.id,
                    workspaceId: lead.workspaceId,
                    assetId,
                    messageLength: message.length,
                  });
                  await sendBusinessAssetMessage({
                    workspaceId: lead.workspaceId,
                    leadId: lead.id,
                    conversationId: conversation?.id,
                    assetId,
                    to: lead.whatsappPhone,
                    client,
                    caption: message,
                    sendMode: "scheduled_asset",
                  });
                } else {
                  logger.info("cron.sequences.textReplyAttempting", {
                    enrollmentId: enrollment.id,
                    leadId: lead.id,
                    workspaceId: lead.workspaceId,
                    messageLength: message.length,
                  });
                  const msgId = await client.sendTextMessage(
                    lead.whatsappPhone,
                    message
                  );
                  await createOutboundMessageRecord({
                    workspaceId: lead.workspaceId,
                    leadId: lead.id,
                    conversationId: conversation?.id,
                    externalMessageId: msgId,
                    sendMode: "scheduled_free_text",
                    content: message,
                  });

                  if (conversation) {
                    await prisma.message.create({
                      data: {
                        conversationId: conversation.id,
                        role: "ASSISTANT",
                        content: message,
                        whatsappMsgId: msgId,
                        metadata: { source: "scheduled_message", nodeId: meta.waitNodeId },
                      },
                    });
                  }
                }
                await touchLeadAutomationState({
                  workspaceId: lead.workspaceId,
                  leadId: lead.id,
                  status: "WAITING_FOR_REPLY",
                  patch: {
                    lastOutboundAt: new Date(),
                    replyRequired: true,
                  },
                });
                deliverySucceeded = true;
              }
            }
          } else {
            deliveryFailedReason =
              "WhatsApp is not configured for this workspace, so the scheduled step could not send.";
          }
        } catch (e) {
          logger.error("cron.sequences.scheduledMessageError", e, {
            enrollmentId: enrollment.id,
            leadId: lead.id,
            workspaceId: lead.workspaceId,
            scheduledNodeId: meta?.scheduledNodeId || null,
          });
          deliveryFailedReason =
            e instanceof Error
              ? e.message
              : "The scheduled sequence step failed before the message could be sent.";
        }
      }

      if (deliveryDeferred) {
        logger.info("cron.sequences.deliveryDeferred", {
          enrollmentId: enrollment.id,
          leadId: lead.id,
          workspaceId: lead.workspaceId,
          nextExecuteAt: ((await prisma.sequenceEnrollment.findUnique({
            where: { id: enrollment.id },
            select: { metadata: true },
          }))?.metadata as Record<string, any> | null)?.executeAt || null,
        });
        processed++;
        continue;
      }

      if ((meta.scheduledMessage || meta.scheduledTemplateId) && !deliverySucceeded) {
        logger.warn("cron.sequences.deliveryFailed", {
          enrollmentId: enrollment.id,
          leadId: lead.id,
          workspaceId: lead.workspaceId,
          failureReason: deliveryFailedReason || null,
        });
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: {
            metadata: {
              ...(meta || {}),
              scheduledNodeId: null,
              executeAt: null,
              scheduledMessage: null,
              scheduledTemplateId: null,
              scheduledTemplateName: null,
              lastError:
                deliveryFailedReason ||
                "The scheduled sequence step did not complete successfully.",
              lastErrorAt: new Date().toISOString(),
              failedNodeId: meta.waitNodeId || meta.scheduledNodeId || null,
            },
          },
        });
        await touchLeadAutomationState({
          workspaceId: lead.workspaceId,
          leadId: lead.id,
          status: "HANDOFF_REQUIRED",
          patch: {
            handoffReason: "TEMPLATE_NOT_APPROVED",
            replyRequired: false,
          },
        });
        processed++;
        continue;
      }
      logger.info("cron.sequences.deliveryCompleted", {
        enrollmentId: enrollment.id,
        leadId: lead.id,
        workspaceId: lead.workspaceId,
        deliverySucceeded,
        nextNodeId: meta.scheduledNodeId,
      });

      // Clear the scheduled metadata before executing
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: {
          metadata: {
            ...(meta || {}),
            scheduledNodeId: null,
            executeAt: null,
            scheduledMessage: null,
            scheduledTemplateId: null,
            scheduledTemplateName: null,
          },
        },
      });

      try {
        const nextNodeResult = await executeSequenceNode({
          workspaceId: enrollment.lead.workspaceId,
          enrollmentId: enrollment.id,
          nodeId: meta.scheduledNodeId,
        });
        nextNodeResults.push({
          enrollmentId: enrollment.id,
          leadId: enrollment.lead.id,
          workspaceId: enrollment.lead.workspaceId,
          nextNodeId: meta.scheduledNodeId,
          result: nextNodeResult || null,
        });
      } catch (e) {
        logger.error("cron.sequences.nextNodeExecutionError", e, {
          enrollmentId: enrollment.id,
          leadId: enrollment.lead.id,
          workspaceId: enrollment.lead.workspaceId,
          nextNodeId: meta.scheduledNodeId,
        });
        nextNodeResults.push({
          enrollmentId: enrollment.id,
          leadId: enrollment.lead.id,
          workspaceId: enrollment.lead.workspaceId,
          nextNodeId: meta.scheduledNodeId,
          error: e instanceof Error ? e.message : "Next sequence node failed",
        });
      }

      processed++;
    }

    const automationResult = await processDueAutomationJobsBatch({
      limit: automationJobBatchSize,
      concurrency: getAutomationWorkerConcurrency(),
      source: "sequence_cron_get",
    });
    const automationProcessed = automationResult.processed;
    const automationLeased = automationResult.leasedCount;
    const tokenRenewalResult = await renewDueWhatsAppAccessTokens({
      limit: tokenRenewalBatchSize,
      source: "cron_due",
      now,
    });

    timer.success({
      processed,
      total: enrollments.length,
      automationProcessed,
      automationLeased,
      nextNodeResultsCount: nextNodeResults.length,
      tokenRenewalScanned: tokenRenewalResult.scanned,
      tokenRenewalRenewed: tokenRenewalResult.renewed,
      tokenRenewalFailed: tokenRenewalResult.failed,
    });
    return NextResponse.json({
      processed,
      total: enrollments.length,
      automationProcessed,
      automationLeased,
      nextNodeResults,
      tokenRenewal: {
        scanned: tokenRenewalResult.scanned,
        renewed: tokenRenewalResult.renewed,
        failed: tokenRenewalResult.failed,
        skipped: tokenRenewalResult.skipped,
      },
    });
  } catch (error) {
    timer.fail(error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const requestId = createCorrelationId("automation_cron");
  const logger = createLogger({
    component: "automationCron",
    requestId,
  });
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (bearerToken !== process.env.CRON_SECRET) {
    logger.warn("cron.automation.unauthorized");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const limit =
    typeof body?.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(500, Math.round(body.limit)))
      : getAutomationJobBatchSize();
  const concurrency =
    typeof body?.concurrency === "number" && Number.isFinite(body.concurrency)
      ? getAutomationWorkerConcurrency(process.env, body.concurrency)
      : getAutomationWorkerConcurrency();
  const source =
    typeof body?.source === "string" && body.source.trim()
      ? body.source.trim()
      : "automation_cron_post";

  const timer = logger.startTimer("cron.automation.post", {
    limit,
    concurrency: concurrency || null,
    source,
  });

  try {
    const automationResult = await processDueAutomationJobsBatch({
      limit,
      concurrency,
      source,
    });
    timer.success({
      leased: automationResult.leasedCount,
      processed: automationResult.processed,
    });
    return NextResponse.json({
      leased: automationResult.leasedCount,
      processed: automationResult.processed,
    });
  } catch (error) {
    timer.fail(error, { limit, source });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
