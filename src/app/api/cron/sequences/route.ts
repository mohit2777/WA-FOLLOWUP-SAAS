import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { executeSequenceNode } from "@/lib/services/pipeline";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp } from "@/lib/ai/follow-up";
import type { LLMProvider } from "@/lib/ai/llm";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
} from "@/lib/whatsapp-templates";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { completeAutomationJob, failAutomationJob, leaseDueAutomationJobs, touchLeadAutomationState } from "@/lib/automation/jobs";
import { processAutomationJob } from "@/lib/automation/process";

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
  // Verify cron secret via Authorization header (falls back to query param for backwards compat)
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const queryKey = req.nextUrl.searchParams.get("key");
  const secret = bearerToken || queryKey;

  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find all active enrollments with a scheduled node that's due
    const now = new Date();

    const enrollments = await prisma.sequenceEnrollment.findMany({
      where: {
        status: "ACTIVE",
        metadata: { not: Prisma.DbNull },
      },
      include: {
        lead: { select: { id: true, workspaceId: true, status: true, whatsappPhone: true, name: true, whatsappName: true, company: true } },
      },
    });

    let processed = 0;

    for (const enrollment of enrollments) {
      const meta = enrollment.metadata as any;
      if (!meta?.scheduledNodeId || !meta?.executeAt) continue;

      const executeAt = new Date(meta.executeAt);
      if (executeAt > now) continue;

      const lead = enrollment.lead;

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
      if (meta.scheduledMessage || meta.scheduledTemplateId) {
        try {
          const waConfig = await prisma.whatsAppConfig.findUnique({
            where: { workspaceId: lead.workspaceId },
          });
          if (waConfig) {
            const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId: lead.workspaceId } });
            const workspace = await prisma.workspace.findUnique({ where: { id: lead.workspaceId }, select: { name: true } });

            // --- Template-based sending ---
            if (meta.scheduledTemplateId) {
              const template = await prisma.whatsAppTemplate.findUnique({
                where: { id: meta.scheduledTemplateId },
              });

              if (template) {
                let variables: Record<string, string> = {};
                if (aiConfig?.apiKey && template.variables) {
                  try {
                    const ctx = await buildUnifiedContext(lead.workspaceId, lead.id, undefined, aiConfig.apiKey);
                    variables = await generateTemplateVariables(
                      aiConfig.provider as LLMProvider,
                      aiConfig.apiKey,
                      aiConfig.model,
                      template as any,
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
                  templateId: template.id,
                  variableOverrides: variables,
                });

                // Save message to conversation
                const conversation = await prisma.conversation.findFirst({
                  where: { leadId: lead.id, workspaceId: lead.workspaceId },
                  orderBy: { updatedAt: "desc" },
                });
                await createOutboundMessageRecord({
                  workspaceId: lead.workspaceId,
                  leadId: lead.id,
                  conversationId: conversation?.id,
                  externalMessageId: result.messageId,
                  templateId: template.id,
                  templateName: template.name,
                  sendMode: "scheduled_template",
                  content: result.sentText || template.bodyText,
                  variableData: variables,
                });
                if (conversation && result.success) {
                  await prisma.message.create({
                    data: {
                      conversationId: conversation.id,
                      role: "ASSISTANT",
                      content: result.sentText || template.bodyText,
                      whatsappMsgId: result.messageId,
                      metadata: {
                        source: "scheduled_template_message",
                        nodeId: meta.waitNodeId,
                        templateId: template.id,
                        templateName: template.name,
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
                } else if (!result.success) {
                  console.error(`Scheduled template send failed for enrollment ${enrollment.id}: ${result.error}`);
                }
              }
            } else {
              // --- Legacy free-text sending ---
              const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
              const within24h = await isWithin24HourWindow(lead.workspaceId, lead.id);

              if (!within24h) {
                console.warn(`Skipping scheduled free-text for enrollment ${enrollment.id}: outside 24h window and no template configured`);
              } else {
                let message = meta.scheduledMessage;
                if (aiConfig?.apiKey) {
                  try {
                    const ctx = await buildUnifiedContext(lead.workspaceId, lead.id, undefined, aiConfig.apiKey);
                    const followUp = await generateFollowUp(
                      aiConfig.provider as LLMProvider,
                      aiConfig.apiKey,
                      aiConfig.model,
                      ctx,
                      { step: 1, totalSteps: 1, daysSinceLastContact: meta.days || 0 }
                    );
                    message = followUp.message;
                  } catch {
                    // fallback to stored message
                  }
                }

                message = message
                  .replace("{{name}}", lead.name || lead.whatsappName || "there")
                  .replace("{{company}}", lead.company || "your company");

                const msgId = await client.sendTextMessage(lead.whatsappPhone, message);
                const conversation = await prisma.conversation.findFirst({
                  where: { leadId: lead.id, workspaceId: lead.workspaceId },
                  orderBy: { updatedAt: "desc" },
                });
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
                await touchLeadAutomationState({
                  workspaceId: lead.workspaceId,
                  leadId: lead.id,
                  status: "WAITING_FOR_REPLY",
                  patch: {
                    lastOutboundAt: new Date(),
                    replyRequired: true,
                  },
                });
              }
            }
          }
        } catch (e) {
          console.error(`Scheduled message error for enrollment ${enrollment.id}:`, e);
        }
      }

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

      // Execute the next node (non-blocking)
      executeSequenceNode({
        workspaceId: enrollment.lead.workspaceId,
        enrollmentId: enrollment.id,
        nodeId: meta.scheduledNodeId,
      }).catch((e) =>
        console.error(`Sequence node execution error for enrollment ${enrollment.id}:`, e)
      );

      processed++;
    }

    const leasedJobs = await leaseDueAutomationJobs(10);
    let automationProcessed = 0;

    for (const job of leasedJobs) {
      try {
        await processAutomationJob(job);
        await completeAutomationJob(job.id);
        automationProcessed++;
      } catch (error) {
        console.error(`Automation job failed (${job.type} ${job.id}):`, error);
        await failAutomationJob(job, error);
      }
    }

    return NextResponse.json({
      processed,
      total: enrollments.length,
      automationProcessed,
      automationLeased: leasedJobs.length,
    });
  } catch (error) {
    console.error("Cron sequence processing error:", error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
