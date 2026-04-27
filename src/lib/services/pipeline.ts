/**
 * Core service layer — replaces Inngest for all business logic execution.
 * Called directly from API routes / webhooks. No external queue dependency.
 */

import { prisma } from "@/lib/db";
import { qualifyLead, buildConversationMessages } from "@/lib/ai/qualify";
import type { LLMProvider } from "@/lib/ai/llm";
import { buildUnifiedContext } from "@/lib/ai/context";
import { generateFollowUp } from "@/lib/ai/follow-up";
import { resolveEmbeddingApiKey } from "@/lib/ai/embeddings";
import { readKnowledgeBaseFile } from "@/lib/knowledge-storage";
import { createWhatsAppClient } from "@/lib/whatsapp";
import {
  isWithin24HourWindow,
  generateTemplateVariables,
  sendTemplateMessage,
} from "@/lib/whatsapp-templates";
import {
  buildOutboundAssistantOverrides,
  createVapiCall,
  provisionWorkspaceVapiAssistant,
} from "@/lib/vapi";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";
import {
  processTextDocument,
  processPDFDocument,
  processCSVDocument,
  processTXTDocument,
} from "@/lib/ai/rag";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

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
    aiConfig.chatSystemPrompt || undefined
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
  await createOutboundMessageRecord({
    workspaceId,
    leadId,
    conversationId,
    externalMessageId: msgId,
    sendMode: "chatbot_free_text",
    content: qualification.suggestedResponse,
  });

  // 7. Handle next action
  if (qualification.nextAction === "BOOK_CALL") {
    await handleAutoBook(workspaceId, leadId, contactPhone, qualification, waClient);
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "COMPLETED",
      patch: {
        lastOutboundAt: new Date(),
        lastAiDecision: qualification,
      },
    });
  } else if (qualification.nextAction === "FOLLOW_UP") {
    const enrollment = await enrollInDefaultSequence(workspaceId, leadId);
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "ACTIVE",
      patch: {
        lastOutboundAt: new Date(),
        activeSequenceId: enrollment?.sequenceId || null,
        activeEnrollmentId: enrollment?.enrollmentId || null,
        lastAiDecision: qualification,
      },
    });
  } else {
    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "ACTIVE",
      patch: {
        lastOutboundAt: new Date(),
        lastAiDecision: qualification,
      },
    });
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
  const result = await bookLeadUsingCalendar({
    workspaceId,
    leadId,
    attendeeName: qualification.extractedInfo.name,
    attendeeEmail: qualification.extractedInfo.email,
    notes: `Auto-booked from WhatsApp qualification.\nScore: ${qualification.score}`,
    source: "WHATSAPP",
    title: `Call with ${qualification.extractedInfo.name || "Lead"}`,
  });

  if (!result.success || !result.booking) {
    return;
  }

  const bookingMsg = formatBookingConfirmation(result.booking.startTime, result.booking.meetingLink);
  const msgId = await waClient.sendTextMessage(contactPhone, bookingMsg);
  const conversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId, isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  await createOutboundMessageRecord({
    workspaceId,
    leadId,
    conversationId: conversation?.id,
    externalMessageId: msgId,
    sendMode: "booking_confirmation",
    content: bookingMsg,
  });
}

export async function bookLeadUsingCalendar(input: {
  workspaceId: string;
  leadId: string;
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  notes?: string;
  title?: string;
  source: "WHATSAPP" | "VAPI" | "MANUAL";
}) {
  const [lead, calConfig, existingBooking] = await Promise.all([
    prisma.lead.findUnique({ where: { id: input.leadId } }),
    prisma.calendarConfig.findFirst({
      where: { workspaceId: input.workspaceId, isActive: true },
    }),
    prisma.booking.findFirst({
      where: {
        leadId: input.leadId,
        startTime: { gte: new Date() },
        status: "CONFIRMED",
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  if (existingBooking) {
    return {
      success: true,
      booking: existingBooking,
      alreadyBooked: true,
    };
  }

  if (!lead || !calConfig) {
    return {
      success: false,
      reason: !lead ? "Lead not found" : "Calendar is not configured",
    };
  }

  const calClient = createCalendarClient(
    calConfig.provider as CalendarProvider,
    calConfig.accessToken,
    calConfig.refreshToken,
    calConfig.calendarId || undefined
  );

  const slot = await findBestBookingSlot(calClient, {
    preferredDate: input.preferredDate,
    preferredTimeWindow: input.preferredTimeWindow,
  });

  if (!slot) {
    return {
      success: false,
      reason: "No suitable slots were available in the next 7 days",
    };
  }

  const title = input.title || `Call with ${input.attendeeName || lead.name || lead.whatsappName || "Lead"}`;
  const descriptionLines = [
    `Lead: ${lead.name || lead.whatsappName || "Unknown"}`,
    `Phone: ${lead.whatsappPhone}`,
    lead.company ? `Company: ${lead.company}` : "",
    input.notes ? `Notes: ${input.notes}` : "",
  ].filter(Boolean);

  const bookingResult = await calClient.createBooking({
    title,
    description: descriptionLines.join("\n"),
    startTime: slot.start,
    endTime: slot.end,
    attendeeEmail: input.attendeeEmail || lead.email || undefined,
    attendeeName:
      input.attendeeName || lead.name || lead.whatsappName || undefined,
  });

  const booking = await prisma.booking.create({
    data: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      calendarEventId: bookingResult.eventId,
      title,
      startTime: slot.start,
      endTime: slot.end,
      meetingLink: bookingResult.meetingLink || bookingResult.htmlLink,
      notes: input.notes || null,
      source: input.source,
      metadata: {
        preferredDate: input.preferredDate || null,
        preferredTimeWindow: input.preferredTimeWindow || null,
      },
    },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: "BOOKED" },
  });

  await prisma.sequenceEnrollment.updateMany({
    where: {
      leadId: input.leadId,
      status: "ACTIVE",
    },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  syncLeadToCrm({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "booked",
  }).catch((error) => console.error("CRM sync error:", error));

  return {
    success: true,
    booking,
    alreadyBooked: false,
  };
}

async function findBestBookingSlot(
  calClient: ReturnType<typeof createCalendarClient>,
  options: {
    preferredDate?: string;
    preferredTimeWindow?: string;
  }
) {
  const requestedDate = parsePreferredDate(options.preferredDate);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = requestedDate ? new Date(requestedDate) : new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + offset);

    const slots = await calClient.getAvailableSlots(day, 30);
    const matchingSlot = slots.find((slot) =>
      matchesTimeWindow(slot.start, options.preferredTimeWindow)
    );

    if (matchingSlot) {
      return matchingSlot;
    }

    if (requestedDate) {
      break;
    }
  }

  return null;
}

function parsePreferredDate(preferredDate?: string) {
  if (!preferredDate?.trim()) {
    return null;
  }

  const parsed = new Date(preferredDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function matchesTimeWindow(date: Date, preferredTimeWindow?: string) {
  if (!preferredTimeWindow || preferredTimeWindow === "anytime") {
    return true;
  }

  const hour = date.getHours();

  switch (preferredTimeWindow) {
    case "morning":
      return hour >= 9 && hour < 12;
    case "afternoon":
      return hour >= 12 && hour < 17;
    case "evening":
      return hour >= 17 && hour < 21;
    default:
      return true;
  }
}

function formatBookingConfirmation(startTime: Date, meetingLink?: string | null) {
  return `Great! I've booked a call for you on ${startTime.toLocaleDateString()} at ${startTime.toLocaleTimeString()}.${meetingLink ? ` Meeting link: ${meetingLink}` : ""}`;
}

// ─── ENROLL IN DEFAULT FOLLOW-UP SEQUENCE ─────────────────────
async function enrollInDefaultSequence(workspaceId: string, leadId: string) {
  const defaultSequence = await prisma.sequence.findFirst({
    where: { workspaceId, isDefault: true, isActive: true },
  });
  if (!defaultSequence) return null;

  const existing = await prisma.sequenceEnrollment.findFirst({
    where: { leadId, sequenceId: defaultSequence.id, status: "ACTIVE" },
  });
  if (existing) {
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
    console.error("Sequence start error:", error);
  }

  return { sequenceId: defaultSequence.id, enrollmentId: enrollment.id };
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
            await touchLeadAutomationState({
              workspaceId,
              leadId: lead.id,
              status: "HANDOFF_REQUIRED",
              patch: {
                handoffReason: "TEMPLATE_NOT_APPROVED",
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
        await touchLeadAutomationState({
          workspaceId,
          leadId: lead.id,
          status: "HANDOFF_REQUIRED",
          patch: {
            handoffReason: "TEMPLATE_NOT_APPROVED",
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
            },
            aiConfig.followUpPrompt || undefined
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

      const msgId = await client.sendTextMessage(lead.whatsappPhone, message);

      const conversation = await prisma.conversation.findFirst({
        where: { leadId: lead.id, workspaceId },
        orderBy: { updatedAt: "desc" },
      });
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
            metadata: { source: "sequence", nodeId, within24hWindow: true, sentVia: "free_text" },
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

// ─── TRIGGER VAPI AI CALL (ENRICHED CONTEXT) ────────────────
export async function triggerAICall(data: {
  workspaceId: string;
  leadId: string;
  enrollmentId?: string;
}) {
  const { workspaceId, leadId } = data;

  const [workspace, vapiConfig, lead] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    }),
    prisma.vapiConfig.findUnique({ where: { workspaceId } }),
    prisma.lead.findUnique({ where: { id: leadId } }),
  ]);

  if (!workspace) throw new Error("Workspace not found");
  if (!lead) throw new Error("Lead not found");
  if (!vapiConfig?.isActive) {
    throw new Error("No active Vapi voice configuration found");
  }
  if (!vapiConfig.phoneNumberId) {
    throw new Error("Vapi phone number is not configured");
  }

  let assistantId = vapiConfig.assistantId || "";
  if (!assistantId) {
    const provisioned = await provisionWorkspaceVapiAssistant({
      workspaceId,
      workspaceName: workspace.name,
      config: vapiConfig,
      appBaseUrl: getAppBaseUrl(),
      serverSecret: process.env.VAPI_SERVER_SECRET,
    });

    assistantId = provisioned.assistantId;

    await prisma.vapiConfig.update({
      where: { workspaceId },
      data: {
        assistantId,
        assistantLastSyncedAt: new Date(),
        assistantSyncError: null,
      },
    });
  }

  const unifiedCtx = await buildUnifiedContext(workspaceId, leadId);
  const assistantOverrides = await buildOutboundAssistantOverrides({
    workspaceId,
    workspaceName: workspace.name,
    lead,
    unifiedContext: unifiedCtx,
  });

  const call = await createVapiCall({
    apiKey: vapiConfig.apiKey,
    phoneNumberId: vapiConfig.phoneNumberId,
    customerNumber: lead.whatsappPhone,
    customerName: lead.name || lead.whatsappName || undefined,
    assistantId,
    assistantOverrides,
    name: `${workspace.name} follow-up for ${lead.name || lead.whatsappName || lead.whatsappPhone}`,
    metadata: {
      workspaceId,
      leadId,
      enrollmentId: data.enrollmentId || "",
      provider: "VAPI",
    },
  });

  await prisma.callLog.create({
    data: {
      leadId,
      providerCallId: call.id,
      provider: "VAPI",
      status: "INITIATED",
      metadata: {
        assistantId,
        phoneNumberId: vapiConfig.phoneNumberId,
        assistantOverrides,
        context: {
          leadProfile: unifiedCtx.leadProfile,
          callContext: unifiedCtx.callContext,
          knowledgeContext: unifiedCtx.knowledgeContext,
        },
      },
    },
  });
  await touchLeadAutomationState({
    workspaceId,
    leadId,
    status: "WAITING_FOR_CALL_RESULT",
    patch: {
      lastOutboundAt: new Date(),
      replyRequired: false,
    },
  });

  return call;
}

// ─── PROCESS KNOWLEDGE BASE DOCUMENT ──────────────────────────
export async function processKnowledgeDocument(data: {
  documentId: string;
  workspaceId: string;
}) {
  try {
    const doc = await prisma.knowledgeDocument.findUnique({
      where: { id: data.documentId },
      include: { knowledgeBase: true },
    });
    if (!doc) throw new Error("Document not found");

    const aiConfig = await prisma.aIConfig.findUnique({
      where: { workspaceId: data.workspaceId },
      select: { provider: true, apiKey: true },
    });

    const embeddingApiKey = await resolveEmbeddingApiKey(data.workspaceId, aiConfig);
    const processOptions = {
      title: doc.title,
      label: doc.label,
      guide: doc.guide,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
    };

    if (doc.sourceType === "TEXT" && doc.content) {
      await processTextDocument(doc.id, doc.content, embeddingApiKey, processOptions);
      return;
    }

    if (doc.sourceType === "PDF" && doc.fileUrl) {
      const buffer = await readKnowledgeBaseFile(doc.fileUrl);
      await processPDFDocument(doc.id, buffer, embeddingApiKey, processOptions);
      return;
    }

    if (doc.sourceType === "CSV" && doc.fileUrl) {
      const buffer = await readKnowledgeBaseFile(doc.fileUrl);
      await processCSVDocument(doc.id, buffer, embeddingApiKey, processOptions);
      return;
    }

    if (doc.sourceType === "TXT" && doc.fileUrl) {
      const buffer = await readKnowledgeBaseFile(doc.fileUrl);
      await processTXTDocument(doc.id, buffer, embeddingApiKey, processOptions);
      return;
    }

    throw new Error("Document content is missing or unsupported for processing.");
  } catch (error) {
    await prisma.knowledgeDocument.updateMany({
      where: { id: data.documentId },
      data: { status: "FAILED" },
    });
    throw error;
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
  if (trigger === "qualified" && lead.score < crmConfig.minScoreToSync) return;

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

  return activeEnrollments.length;
}
