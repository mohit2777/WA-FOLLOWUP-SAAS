/**
 * Core service layer — replaces Inngest for all business logic execution.
 * Called directly from API routes / webhooks. No external queue dependency.
 */

import { prisma } from "@/lib/db";
import { qualifyLead, buildConversationMessages } from "@/lib/ai/qualify";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp } from "@/lib/ai/follow-up";
import { summarizeConversation } from "@/lib/ai/summarize";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
} from "@/lib/whatsapp-templates";
import { createRetellClient, buildEnrichedCallContext, buildCallContext } from "@/lib/retell";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import { processTextDocument, processPDFDocument, searchKnowledgeBase } from "@/lib/ai/rag";

// ─── HANDLE INCOMING WHATSAPP MESSAGE ─────────────────────────
export async function handleIncomingMessage(data: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  messageContent: string;
  contactPhone: string;
  contactName?: string;
}) {
  const { workspaceId, leadId, conversationId, messageContent, contactPhone } = data;

  // 1. Get workspace config
  const [aiConfig, waConfig] = await Promise.all([
    prisma.aIConfig.findUnique({ where: { workspaceId } }),
    prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
  ]);
  if (!aiConfig || !waConfig) throw new Error("Workspace not configured");

  // 2. Build unified context (chat history + call outcomes + KB)
  const unifiedCtx = await buildUnifiedContext(
    workspaceId,
    leadId,
    messageContent,
    aiConfig.apiKey
  );

  // 3. Qualify the lead using full context
  const chatMessages = buildConversationMessages(
    unifiedCtx.chatHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }))
  );

  // Inject call context into the KB context so the qualifier knows about calls
  let enrichedKB = unifiedCtx.knowledgeContext || "";
  if (unifiedCtx.callContext) {
    enrichedKB += `\n\nPREVIOUS CALL OUTCOMES:\n${unifiedCtx.callContext}`;
  }

  const qualification = await qualifyLead(
    aiConfig.provider as LLMProvider,
    aiConfig.apiKey,
    aiConfig.model,
    chatMessages,
    enrichedKB,
    aiConfig.systemPrompt || undefined
  );

  // 4. Update lead with qualification data
  const updateData: Record<string, any> = {
    score: qualification.score,
    metadata: qualification.extractedInfo,
  };

  if (qualification.extractedInfo.name) updateData.name = qualification.extractedInfo.name;
  if (qualification.extractedInfo.email) updateData.email = qualification.extractedInfo.email;
  if (qualification.extractedInfo.company) updateData.company = qualification.extractedInfo.company;

  switch (qualification.status) {
    case "QUALIFIED": updateData.status = "QUALIFIED"; break;
    case "INTERESTED": updateData.status = "INTERESTED"; break;
    case "NOT_INTERESTED": updateData.status = "NOT_INTERESTED"; break;
    default: updateData.status = "QUALIFYING";
  }

  await prisma.lead.update({ where: { id: leadId }, data: updateData });

  // 5. CRM sync if lead is qualified
  if (qualification.status === "QUALIFIED") {
    syncLeadToCrm({ workspaceId, leadId, trigger: "qualified" }).catch((e) =>
      console.error("CRM sync error:", e)
    );
  }

  // 6. Send response via WhatsApp
  const waClient = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);

  const msgId = await waClient.sendTextMessage(contactPhone, qualification.suggestedResponse);
  await prisma.message.create({
    data: {
      conversationId,
      role: "ASSISTANT",
      content: qualification.suggestedResponse,
      whatsappMsgId: msgId,
    },
  });

  // 7. Handle next action
  if (qualification.nextAction === "BOOK_CALL") {
    await handleAutoBook(workspaceId, leadId, contactPhone, qualification, waClient);
  } else if (qualification.nextAction === "FOLLOW_UP") {
    await enrollInDefaultSequence(workspaceId, leadId);
  }

  return { qualification };
}

// ─── AUTO-BOOK A CALL ─────────────────────────────────────────
async function handleAutoBook(
  workspaceId: string,
  leadId: string,
  contactPhone: string,
  qualification: any,
  waClient: any
) {
  const calConfig = await prisma.calendarConfig.findFirst({
    where: { workspaceId, isActive: true },
  });
  if (!calConfig) return;

  const calClient = createCalendarClient(
    calConfig.provider as CalendarProvider,
    calConfig.accessToken,
    calConfig.refreshToken
  );

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const slots = await calClient.getAvailableSlots(tomorrow, 30);
  if (slots.length === 0) return;

  const slot = slots[0];
  const booking = await calClient.createBooking({
    title: `Call with ${qualification.extractedInfo.name || "Lead"}`,
    description: `Qualified lead conversation.\nScore: ${qualification.score}`,
    startTime: slot.start,
    endTime: slot.end,
    attendeeEmail: qualification.extractedInfo.email,
    attendeeName: qualification.extractedInfo.name,
  });

  await prisma.booking.create({
    data: {
      workspaceId,
      leadId,
      calendarEventId: booking.eventId,
      title: `Call with ${qualification.extractedInfo.name || "Lead"}`,
      startTime: slot.start,
      endTime: slot.end,
      meetingLink: booking.meetingLink,
    },
  });

  await prisma.lead.update({
    where: { id: leadId },
    data: { status: "BOOKED" },
  });

  syncLeadToCrm({ workspaceId, leadId, trigger: "booked" }).catch((e) =>
    console.error("CRM sync error:", e)
  );

  const bookingMsg = `Great! I've booked a call for you on ${slot.start.toLocaleDateString()} at ${slot.start.toLocaleTimeString()}. ${booking.meetingLink ? `Meeting link: ${booking.meetingLink}` : ""}`;
  await waClient.sendTextMessage(contactPhone, bookingMsg);
}

// ─── ENROLL IN DEFAULT FOLLOW-UP SEQUENCE ─────────────────────
async function enrollInDefaultSequence(workspaceId: string, leadId: string) {
  const defaultSequence = await prisma.sequence.findFirst({
    where: { workspaceId, isDefault: true, isActive: true },
  });
  if (!defaultSequence) return;

  const existing = await prisma.sequenceEnrollment.findFirst({
    where: { leadId, sequenceId: defaultSequence.id, status: "ACTIVE" },
  });
  if (existing) return;

  const enrollment = await prisma.sequenceEnrollment.create({
    data: {
      sequenceId: defaultSequence.id,
      leadId,
      status: "ACTIVE",
    },
  });

  // Start the sequence immediately (non-blocking)
  startSequence({
    workspaceId,
    sequenceId: defaultSequence.id,
    enrollmentId: enrollment.id,
  }).catch((e) => console.error("Sequence start error:", e));
}

// ─── SEQUENCE STARTER ─────────────────────────────────────────
export async function startSequence(data: {
  workspaceId: string;
  sequenceId: string;
  enrollmentId: string;
}) {
  const { workspaceId, sequenceId, enrollmentId } = data;

  const startNode = await prisma.sequenceNode.findFirst({
    where: { sequenceId, type: "TRIGGER" },
  });
  if (!startNode) throw new Error("Sequence has no trigger node");

  const sequence = await prisma.sequence.findUnique({ where: { id: sequenceId } });
  const flowData = sequence!.flowData as any;
  const edges = flowData.edges || [];
  const firstEdge = edges.find((e: any) => e.source === startNode.nodeId);

  if (firstEdge) {
    await executeSequenceNode({
      workspaceId,
      enrollmentId,
      nodeId: firstEdge.target,
    });
  }
}

// ─── SEQUENCE NODE EXECUTOR ──────────────────────────────────
export async function executeSequenceNode(data: {
  workspaceId: string;
  enrollmentId: string;
  nodeId: string;
}) {
  const { workspaceId, enrollmentId, nodeId } = data;

  const enrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollmentId },
    include: { lead: true },
  });
  if (!enrollment || enrollment.status !== "ACTIVE") return;

  const node = await prisma.sequenceNode.findFirst({
    where: { sequenceId: enrollment.sequenceId, nodeId },
  });
  if (!node) throw new Error("Node not found");

  const sequence = await prisma.sequence.findUnique({
    where: { id: enrollment.sequenceId },
  });

  // Update current node position
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: { currentNodeId: nodeId },
  });

  const config = (node.config || {}) as Record<string, any>;
  const flowData = sequence!.flowData as any;
  const lead = enrollment.lead;

  // Skip follow-up nodes if lead is already qualified/booked/converted
  const skipStatuses = ["QUALIFIED", "BOOKED", "CONVERTED"];
  if (skipStatuses.includes(lead.status) && ["SEND_MESSAGE", "SCHEDULED_MESSAGE", "WAIT"].includes(node.type)) {
    // Complete the enrollment — no need to follow up with qualified leads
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
    return;
  }

  switch (node.type) {
    case "WAIT": {
      // Schedule the next node execution after the wait period
      const waitDays = config.days || 0;
      const waitHours = config.hours || 0;
      const waitMinutes = config.minutes || 0;
      const totalMs = (waitDays * 86400000) + (waitHours * 3600000) + (waitMinutes * 60000);
      const executeAt = new Date(Date.now() + (totalMs || 3600000)); // default 1h if all zero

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
      if (nextEdge) {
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
      }
      // The sequence-processor cron API route will pick this up
      return;
    }

    case "SEND_MESSAGE": {
      const waConfig = await prisma.whatsAppConfig.findUnique({
        where: { workspaceId },
      });
      if (!waConfig) break;

      const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      const aiConfig = await prisma.aIConfig.findUnique({ where: { workspaceId } });

      // Check 24-hour window
      const within24h = await isWithin24HourWindow(workspaceId, lead.id);

      // If a templateId is configured on this node, use template-based sending
      if (config.templateId) {
        const template = await prisma.whatsAppTemplate.findUnique({
          where: { id: config.templateId },
        });

        if (template) {
          // Generate AI-powered variable values
          let variableValues: Record<string, string> = {};

          if (aiConfig?.apiKey) {
            try {
              const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id, undefined, aiConfig.apiKey);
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
                aiConfig.provider as LLMProvider,
                aiConfig.apiKey,
                aiConfig.model,
                {
                  bodyText: template.bodyText,
                  variables: (template.variables || []) as Array<{ name: string; description: string; example: string }>,
                },
                unifiedCtx,
                { step: currentIndex + 1, totalSteps: sendNodes.length, daysSinceLastContact }
              );
            } catch (e) {
              console.error("AI variable generation failed, using examples:", e);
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

          if (result.success && result.sentText) {
            const conversation = await prisma.conversation.findFirst({
              where: { leadId: lead.id, workspaceId },
              orderBy: { updatedAt: "desc" },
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
          } else {
            console.error(`Template send failed for enrollment ${enrollmentId}:`, result.error);
            // Store failure info in enrollment metadata
            await prisma.sequenceEnrollment.update({
              where: { id: enrollmentId },
              data: {
                metadata: {
                  ...(enrollment.metadata as any || {}),
                  lastError: result.error,
                  lastErrorAt: new Date().toISOString(),
                  failedNodeId: nodeId,
                },
              },
            });
          }
          break;
        }
      }

      // Fallback: No template configured — use AI-generated free text or static message
      // This only works within the 24h window
      if (!within24h) {
        console.warn(`Cannot send free-text message outside 24h window for lead ${lead.id}. Configure a template.`);
        await prisma.sequenceEnrollment.update({
          where: { id: enrollmentId },
          data: {
            metadata: {
              ...(enrollment.metadata as any || {}),
              lastError: "Cannot send message outside 24h window without an approved template",
              lastErrorAt: new Date().toISOString(),
              failedNodeId: nodeId,
            },
          },
        });
        break;
      }

      let message: string;

      if (aiConfig?.apiKey) {
        try {
          const unifiedCtx = await buildUnifiedContext(workspaceId, lead.id, undefined, aiConfig.apiKey);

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
            aiConfig.provider as LLMProvider,
            aiConfig.apiKey,
            aiConfig.model,
            unifiedCtx,
            {
              step: currentIndex + 1,
              totalSteps: sendNodes.length,
              daysSinceLastContact,
            }
          );
          message = followUp.message;
        } catch (e) {
          console.error("AI follow-up generation failed, using template:", e);
          message = config.message || "";
          message = message
            .replace("{{name}}", lead.name || lead.whatsappName || "there")
            .replace("{{company}}", lead.company || "your company");
        }
      } else {
        message = config.message || "";
        message = message
          .replace("{{name}}", lead.name || lead.whatsappName || "there")
          .replace("{{company}}", lead.company || "your company");
      }

      await client.sendTextMessage(lead.whatsappPhone, message);

      const conversation = await prisma.conversation.findFirst({
        where: { leadId: lead.id, workspaceId },
        orderBy: { updatedAt: "desc" },
      });

      if (conversation) {
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: "ASSISTANT",
            content: message,
            metadata: { source: "sequence", nodeId, within24hWindow: true, sentVia: "free_text" },
          },
        });
      }
      break;
    }

    case "AI_CALL": {
      await triggerAICall({
        workspaceId,
        leadId: lead.id,
        enrollmentId,
      });
      break;
    }

    case "SCHEDULED_MESSAGE": {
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

      // Store scheduled execution (include templateId if configured)
      const schedEdges = flowData.edges || [];
      const schedNextEdge = schedEdges.find((e: any) => e.source === nodeId);

      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: {
          metadata: {
            scheduledNodeId: schedNextEdge?.target || null,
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
      return;
    }

    case "END": {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      return;
    }
  }

  // Find next node (END, WAIT, and SCHEDULED_MESSAGE are terminal — other nodes follow the first edge)
  const terminalTypes = ["END", "WAIT", "SCHEDULED_MESSAGE"];
  if (!terminalTypes.includes(node.type)) {
    const edges = flowData.edges || [];
    const nextEdge = edges.find((e: any) => e.source === nodeId);

    if (nextEdge) {
      await executeSequenceNode({ workspaceId, enrollmentId, nodeId: nextEdge.target });
    } else {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
  }
}

// ─── TRIGGER RETELL AI CALL (ENRICHED CONTEXT) ───────────────
export async function triggerAICall(data: {
  workspaceId: string;
  leadId: string;
  enrollmentId?: string;
}) {
  const { workspaceId, leadId } = data;

  const [retellConfig, lead, aiConfig] = await Promise.all([
    prisma.retellConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
    prisma.aIConfig.findUnique({ where: { workspaceId } }),
  ]);

  if (!retellConfig?.isActive) throw new Error("Retell AI not configured");
  if (!lead) throw new Error("Lead not found");
  if (!retellConfig.agentId) throw new Error("Retell agent not configured");

  const retellClient = createRetellClient(retellConfig.apiKey);

  // Build enriched context using unified context + optional AI summary
  let dynamicVars: Record<string, string>;

  if (aiConfig?.apiKey) {
    const unifiedCtx = await buildUnifiedContext(workspaceId, leadId, undefined, aiConfig.apiKey);

    let conversationSummary: string | undefined;
    if (unifiedCtx.chatHistory.length > 10) {
      try {
        conversationSummary = await summarizeConversation(
          aiConfig.provider as LLMProvider,
          aiConfig.apiKey,
          aiConfig.model,
          unifiedCtx
        );
      } catch {
        // Summary is optional
      }
    }

    dynamicVars = buildEnrichedCallContext({
      leadProfile: unifiedCtx.leadProfile,
      chatHistory: unifiedCtx.chatHistory,
      callContext: unifiedCtx.callContext,
      knowledgeContext: unifiedCtx.knowledgeContext,
      conversationSummary,
    });
  } else {
    // Fallback to basic context
    dynamicVars = buildCallContext({
      name: lead.name || lead.whatsappName || undefined,
      company: lead.company || undefined,
      previousMessages: [],
      qualificationScore: lead.score,
    });
  }

  const call = await retellClient.createPhoneCall({
    agentId: retellConfig.agentId,
    fromNumber: retellConfig.fromNumber || "",
    customerNumber: lead.whatsappPhone,
    metadata: {
      workspaceId,
      leadId,
      enrollmentId: data.enrollmentId || "",
    },
    retellLlmDynamicVariables: dynamicVars,
  });

  await prisma.callLog.create({
    data: {
      leadId,
      retellCallId: call.call_id,
      status: "INITIATED",
      metadata: { context: dynamicVars },
    },
  });

  return call;
}

// ─── PROCESS KNOWLEDGE BASE DOCUMENT ──────────────────────────
export async function processKnowledgeDocument(data: {
  documentId: string;
  workspaceId: string;
}) {
  const doc = await prisma.knowledgeDocument.findUnique({
    where: { id: data.documentId },
    include: { knowledgeBase: true },
  });
  if (!doc) throw new Error("Document not found");

  const aiConfig = await prisma.aIConfig.findUnique({
    where: { workspaceId: data.workspaceId },
  });
  if (!aiConfig) throw new Error("AI not configured");

  if (doc.sourceType === "TEXT" && doc.content) {
    await processTextDocument(doc.id, doc.content, aiConfig.apiKey);
  } else if (doc.sourceType === "PDF" && doc.fileUrl) {
    const response = await fetch(doc.fileUrl);
    const buffer = Buffer.from(await response.arrayBuffer());
    await processPDFDocument(doc.id, buffer, aiConfig.apiKey);
  }
}

// ─── CRM SYNC ─────────────────────────────────────────────────
export async function syncLeadToCrm(data: {
  workspaceId: string;
  leadId: string;
  trigger: string;
}) {
  const { workspaceId, leadId, trigger } = data;

  const [crmConfig, lead] = await Promise.all([
    prisma.crmConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!crmConfig?.isActive) return;
  if (!lead) throw new Error("Lead not found");

  if (trigger === "qualified" && !crmConfig.syncOnQualify) return;
  if (trigger === "booked" && !crmConfig.syncOnBooked) return;
  if (trigger !== "manual" && lead.score < crmConfig.minScoreToSync) return;

  // Check existing sync
  const existingSync = await prisma.crmSyncLog.findFirst({
    where: { leadId, workspaceId, status: "SUCCESS", action: "CREATE_LEAD" },
    orderBy: { createdAt: "desc" },
  });

  const client = createCrmClient({
    provider: crmConfig.provider as CrmProvider,
    apiKey: crmConfig.apiKey,
    instanceUrl: crmConfig.instanceUrl || undefined,
    accessToken: crmConfig.accessToken || undefined,
  });

  const leadData: CrmLeadData = {
    name: lead.name || lead.whatsappName || undefined,
    email: lead.email || undefined,
    phone: lead.whatsappPhone,
    company: lead.company || undefined,
    score: lead.score,
    status: lead.status,
    tags: lead.tags || [],
    metadata: (lead.metadata || {}) as Record<string, unknown>,
    source: "LeadFlow AI",
  };

  const fieldMapping = crmConfig.fieldMapping as Record<string, string> | null;
  let result;
  let action: "CREATE_LEAD" | "UPDATE_LEAD";

  if (existingSync?.crmRecordId) {
    action = "UPDATE_LEAD";
    result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
  } else {
    action = "CREATE_LEAD";
    result = await client.createLead(leadData, fieldMapping || undefined);
  }

  await prisma.crmSyncLog.create({
    data: {
      workspaceId,
      leadId,
      provider: crmConfig.provider,
      crmRecordId: result.crmRecordId,
      action,
      status: result.success ? "SUCCESS" : "FAILED",
      payload: leadData as any,
      response: result.rawResponse as any,
      errorMessage: result.error,
    },
  });

  if (!result.success) {
    throw new Error(`CRM sync failed: ${result.error}`);
  }

  return { action, crmRecordId: result.crmRecordId };
}

// ─── CANCEL ACTIVE SEQUENCES ON LEAD REPLY ────────────────────
export async function cancelSequencesOnReply(workspaceId: string, leadId: string) {
  const activeEnrollments = await prisma.sequenceEnrollment.findMany({
    where: { leadId, status: "ACTIVE" },
  });

  for (const enrollment of activeEnrollments) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "CANCELLED",
        completedAt: new Date(),
        metadata: {
          ...(enrollment.metadata as any || {}),
          cancelReason: "lead_replied",
          cancelledAt: new Date().toISOString(),
        },
      },
    });
  }

  return activeEnrollments.length;
}
