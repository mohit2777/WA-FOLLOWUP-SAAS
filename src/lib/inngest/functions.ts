import { inngest } from "./client";
import { prisma } from "@/lib/db";
import { qualifyLead, buildConversationMessages } from "@/lib/ai/qualify";
import type { LLMProvider } from "@/lib/ai/llm";
import { searchKnowledgeBase } from "@/lib/ai/rag";
import { createWhatsAppClient } from "@/lib/whatsapp";
import { createRetellClient, buildCallContext } from "@/lib/retell";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createCrmClient } from "@/lib/crm";
import type { CrmLeadData, CrmProvider } from "@/lib/crm";

// ─── PROCESS INCOMING WHATSAPP MESSAGE ────────────────────────
export const handleIncomingMessage = inngest.createFunction(
  { id: "handle-incoming-message", concurrency: { limit: 10 } },
  { event: "lead/message.received" },
  async ({ event, step }) => {
    const { workspaceId, leadId, conversationId, messageContent } = event.data;

    // Step 1: Get workspace config
    const config = await step.run("get-config", async () => {
      const [aiConfig, waConfig] = await Promise.all([
        prisma.aIConfig.findUnique({ where: { workspaceId } }),
        prisma.whatsAppConfig.findUnique({ where: { workspaceId } }),
      ]);
      if (!aiConfig || !waConfig) throw new Error("Workspace not configured");
      return { aiConfig, waConfig };
    });

    // Step 2: Get conversation history
    const history = await step.run("get-history", async () => {
      const messages = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: "asc" },
        take: 20, // Last 20 messages for context
      });
      return messages;
    });

    // Step 3: Search knowledge base for relevant context
    const knowledgeContext = await step.run("search-knowledge", async () => {
      return searchKnowledgeBase(
        workspaceId,
        messageContent,
        config.aiConfig.apiKey
      );
    });

    // Step 4: Qualify the lead
    const qualification = await step.run("qualify-lead", async () => {
      const chatMessages = buildConversationMessages(
        history.map((m) => ({
          role: m.role.toLowerCase(),
          content: m.content,
        }))
      );

      return qualifyLead(
        config.aiConfig.provider as LLMProvider,
        config.aiConfig.apiKey,
        config.aiConfig.model,
        chatMessages,
        knowledgeContext,
        config.aiConfig.systemPrompt || undefined
      );
    });

    // Step 5: Update lead with qualification data
    await step.run("update-lead", async () => {
      const updateData: any = {
        score: qualification.score,
        metadata: qualification.extractedInfo,
      };

      if (qualification.extractedInfo.name) updateData.name = qualification.extractedInfo.name;
      if (qualification.extractedInfo.email) updateData.email = qualification.extractedInfo.email;
      if (qualification.extractedInfo.company) updateData.company = qualification.extractedInfo.company;

      // Map qualification status to lead status
      switch (qualification.status) {
        case "QUALIFIED":
          updateData.status = "QUALIFIED";
          break;
        case "INTERESTED":
          updateData.status = "INTERESTED";
          break;
        case "NOT_INTERESTED":
          updateData.status = "NOT_INTERESTED";
          break;
        default:
          updateData.status = "QUALIFYING";
      }

      await prisma.lead.update({
        where: { id: leadId },
        data: updateData,
      });
    });

    // Step 5b: Trigger CRM sync if lead is qualified
    if (qualification.status === "QUALIFIED") {
      await step.run("crm-sync-qualified", async () => {
        await inngest.send({
          name: "crm/sync-lead",
          data: { workspaceId, leadId, trigger: "qualified" },
        });
      });
    }

    // Step 6: Send response via WhatsApp
    const waClient = createWhatsAppClient(
      config.waConfig.accessToken,
      config.waConfig.phoneNumberId
    );

    await step.run("send-response", async () => {
      const msgId = await waClient.sendTextMessage(
        event.data.contactPhone,
        qualification.suggestedResponse
      );

      // Save AI response to conversation
      await prisma.message.create({
        data: {
          conversationId,
          role: "ASSISTANT",
          content: qualification.suggestedResponse,
          whatsappMsgId: msgId,
        },
      });
    });

    // Step 7: Handle next action
    if (qualification.nextAction === "BOOK_CALL") {
      await step.run("auto-book", async () => {
        // Find calendar config
        const calConfig = await prisma.calendarConfig.findFirst({
          where: { workspaceId, isActive: true },
        });

        if (calConfig) {
          const calClient = createCalendarClient(
            calConfig.provider as CalendarProvider,
            calConfig.accessToken,
            calConfig.refreshToken
          );

          // Get next available slot
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          const slots = await calClient.getAvailableSlots(tomorrow, 30);

          if (slots.length > 0) {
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

            // Trigger CRM sync for booked lead
            await inngest.send({
              name: "crm/sync-lead",
              data: { workspaceId, leadId, trigger: "booked" },
            });

            // Notify lead about booking
            const bookingMsg = `Great! I've booked a call for you on ${slot.start.toLocaleDateString()} at ${slot.start.toLocaleTimeString()}. ${booking.meetingLink ? `Meeting link: ${booking.meetingLink}` : ""}`;
            await waClient.sendTextMessage(event.data.contactPhone, bookingMsg);
          }
        }
      });
    } else if (qualification.nextAction === "FOLLOW_UP") {
      // Enroll in default follow-up sequence
      await step.run("enroll-followup", async () => {
        const defaultSequence = await prisma.sequence.findFirst({
          where: { workspaceId, isDefault: true, isActive: true },
        });

        if (defaultSequence) {
          // Check if already enrolled
          const existing = await prisma.sequenceEnrollment.findFirst({
            where: {
              leadId,
              sequenceId: defaultSequence.id,
              status: "ACTIVE",
            },
          });

          if (!existing) {
            const enrollment = await prisma.sequenceEnrollment.create({
              data: {
                sequenceId: defaultSequence.id,
                leadId,
                status: "ACTIVE",
              },
            });

            await inngest.send({
              name: "sequence/enroll",
              data: {
                workspaceId,
                leadId,
                sequenceId: defaultSequence.id,
                enrollmentId: enrollment.id,
              },
            });
          }
        }
      });
    }

    return { qualification };
  }
);

// ─── SEQUENCE EXECUTOR ────────────────────────────────────────
export const executeSequenceNode = inngest.createFunction(
  { id: "execute-sequence-node", concurrency: { limit: 5 } },
  { event: "sequence/execute-node" },
  async ({ event, step }) => {
    const { workspaceId, enrollmentId, nodeId } = event.data;

    // Get enrollment and node details
    const { enrollment, node, sequence } = await step.run("get-details", async () => {
      const enrollment = await prisma.sequenceEnrollment.findUnique({
        where: { id: enrollmentId },
        include: { lead: true },
      });
      if (!enrollment || enrollment.status !== "ACTIVE") {
        throw new Error("Enrollment not active");
      }

      const node = await prisma.sequenceNode.findFirst({
        where: { sequenceId: enrollment.sequenceId, nodeId },
      });
      if (!node) throw new Error("Node not found");

      const sequence = await prisma.sequence.findUnique({
        where: { id: enrollment.sequenceId },
      });

      return { enrollment, node, sequence };
    });

    // Update current node
    await step.run("update-position", async () => {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollmentId },
        data: { currentNodeId: nodeId },
      });
    });

    const config = JSON.parse(node.config || '{}') as Record<string, any>;
    const flowData = sequence!.flowData as any;
    const lead = enrollment.lead;

    // Execute based on node type
    switch (node.type) {
      case "WAIT": {
        const waitHours = config.hours || 1;
        await step.sleep("wait-delay", `${waitHours}h`);
        break;
      }

      case "SEND_MESSAGE": {
        await step.run("send-whatsapp-message", async () => {
          const waConfig = await prisma.whatsAppConfig.findUnique({
            where: { workspaceId },
          });
          if (!waConfig) return;

          const client = createWhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);

          // Personalize message
          let message = config.message || "";
          message = message
            .replace("{{name}}", lead.name || lead.whatsappName || "there")
            .replace("{{company}}", lead.company || "your company");

          await client.sendTextMessage(lead.whatsappPhone, message);

          // Save to conversation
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
                metadata: JSON.stringify({ source: "sequence", nodeId }),
              },
            });
          }
        });
        break;
      }

      case "AI_CALL": {
        await step.run("trigger-ai-call", async () => {
          await inngest.send({
            name: "call/trigger",
            data: {
              workspaceId,
              leadId: lead.id,
              enrollmentId,
              context: buildCallContext({
                name: lead.name || lead.whatsappName || undefined,
                company: lead.company || undefined,
                previousMessages: [], // Will be populated in the call trigger handler
                qualificationScore: lead.score,
              }),
            },
          });
        });
        break;
      }

      case "CONDITION": {
        const conditionResult = await step.run("check-condition", async () => {
          const conditionType = config.condition || "replied";

          switch (conditionType) {
            case "replied": {
              // Check if lead sent a message in the last X hours
              const checkHours = config.withinHours || 24;
              const since = new Date(Date.now() - checkHours * 3600000);
              const recentMessage = await prisma.message.findFirst({
                where: {
                  conversation: { leadId: lead.id, workspaceId },
                  role: "USER",
                  createdAt: { gte: since },
                },
              });
              return !!recentMessage;
            }
            case "booked": {
              const booking = await prisma.booking.findFirst({
                where: { leadId: lead.id, status: "CONFIRMED" },
              });
              return !!booking;
            }
            case "score_above": {
              return lead.score >= (config.threshold || 70);
            }
            default:
              return false;
          }
        });

        // Find the correct next edge based on condition result
        const edges = flowData.edges || [];
        const trueEdge = edges.find(
          (e: any) =>
            e.source === nodeId && e.sourceHandle === "true"
        );
        const falseEdge = edges.find(
          (e: any) =>
            e.source === nodeId && e.sourceHandle === "false"
        );

        const nextNodeId = conditionResult
          ? trueEdge?.target
          : falseEdge?.target;

        if (nextNodeId) {
          await inngest.send({
            name: "sequence/execute-node",
            data: { workspaceId, enrollmentId, nodeId: nextNodeId },
          });
        }
        return { conditionResult };
      }

      case "UPDATE_STATUS": {
        await step.run("update-lead-status", async () => {
          await prisma.lead.update({
            where: { id: lead.id },
            data: { status: config.status || "INTERESTED" },
          });
        });
        break;
      }

      case "END": {
        await step.run("complete-enrollment", async () => {
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: { status: "COMPLETED", completedAt: new Date() },
          });
        });
        return { completed: true };
      }
    }

    // Find next node (non-condition nodes follow the first edge)
    if ((node.type as string) !== "CONDITION" && (node.type as string) !== "END") {
      const edges = flowData.edges || [];
      const nextEdge = edges.find((e: any) => e.source === nodeId);

      if (nextEdge) {
        await inngest.send({
          name: "sequence/execute-node",
          data: { workspaceId, enrollmentId, nodeId: nextEdge.target },
        });
      } else {
        // No next node — complete the sequence
        await step.run("auto-complete", async () => {
          await prisma.sequenceEnrollment.update({
            where: { id: enrollmentId },
            data: { status: "COMPLETED", completedAt: new Date() },
          });
        });
      }
    }
  }
);

// ─── SEQUENCE ENROLLMENT STARTER ──────────────────────────────
export const startSequence = inngest.createFunction(
  { id: "start-sequence" },
  { event: "sequence/enroll" },
  async ({ event, step }) => {
    const { workspaceId, sequenceId, enrollmentId } = event.data;

    // Find the trigger/start node
    const startNode = await step.run("find-start", async () => {
      const node = await prisma.sequenceNode.findFirst({
        where: { sequenceId, type: "TRIGGER" },
      });
      if (!node) throw new Error("Sequence has no trigger node");
      return node;
    });

    // Find the first node after trigger
    const sequence = await step.run("get-flow", async () => {
      return prisma.sequence.findUnique({ where: { id: sequenceId } });
    });

    const flowData = sequence!.flowData as any;
    const edges = flowData.edges || [];
    const firstEdge = edges.find(
      (e: any) => e.source === startNode.nodeId
    );

    if (firstEdge) {
      await inngest.send({
        name: "sequence/execute-node",
        data: { workspaceId, enrollmentId, nodeId: firstEdge.target },
      });
    }
  }
);

// ─── TRIGGER RETELL AI CALL ───────────────────────────────────
export const triggerAICall = inngest.createFunction(
  { id: "trigger-ai-call", retries: 2 },
  { event: "call/trigger" },
  async ({ event, step }) => {
    const { workspaceId, leadId, context } = event.data;

    const callResult = await step.run("make-call", async () => {
      const [retellConfig, lead] = await Promise.all([
        prisma.retellConfig.findUnique({ where: { workspaceId } }),
        prisma.lead.findUnique({
          where: { id: leadId },
          include: {
            conversations: {
              include: { messages: { take: 10, orderBy: { createdAt: "desc" } } },
            },
          },
        }),
      ]);

      if (!retellConfig || !retellConfig.isActive) {
        throw new Error("Retell AI not configured");
      }
      if (!lead) throw new Error("Lead not found");
      if (!retellConfig.agentId) throw new Error("Retell agent not configured");

      const retellClient = createRetellClient(retellConfig.apiKey);

      // Build rich context for the AI caller
      const recentMessages = lead.conversations
        .flatMap((c) => c.messages)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((m) => `${m.role}: ${m.content}`);

      const callContext = buildCallContext({
        name: lead.name || lead.whatsappName || undefined,
        company: lead.company || undefined,
        previousMessages: recentMessages,
        qualificationScore: lead.score,
      });

      const call = await retellClient.createPhoneCall({
        agentId: retellConfig.agentId,
        fromNumber: retellConfig.fromNumber || "",
        customerNumber: lead.whatsappPhone,
        metadata: {
          workspaceId,
          leadId,
          enrollmentId: event.data.enrollmentId || "",
        },
        retellLlmDynamicVariables: { ...callContext, ...context },
      });

      // Log the call
      await prisma.callLog.create({
        data: {
          leadId,
          retellCallId: call.call_id,
          status: "INITIATED",
          metadata: JSON.stringify({ context: callContext }),
        },
      });

      return call;
    });

    return callResult;
  }
);

// ─── PROCESS KNOWLEDGE BASE DOCUMENT ──────────────────────────
export const processDocument = inngest.createFunction(
  { id: "process-knowledge-document", retries: 2 },
  { event: "knowledge-base/process" },
  async ({ event, step }) => {
    const { documentId, workspaceId } = event.data;

    await step.run("process", async () => {
      const doc = await prisma.knowledgeDocument.findUnique({
        where: { id: documentId },
        include: { knowledgeBase: true },
      });

      if (!doc) throw new Error("Document not found");

      const aiConfig = await prisma.aIConfig.findUnique({
        where: { workspaceId },
      });
      if (!aiConfig) throw new Error("AI not configured");

      const { processTextDocument, processPDFDocument } = await import("@/lib/ai/rag");

      if (doc.sourceType === "TEXT" && doc.content) {
        await processTextDocument(doc.id, doc.content, aiConfig.apiKey);
      } else if (doc.sourceType === "PDF" && doc.fileUrl) {
        // Download PDF from Supabase storage
        const response = await fetch(doc.fileUrl);
        const buffer = Buffer.from(await response.arrayBuffer());
        await processPDFDocument(doc.id, buffer, aiConfig.apiKey);
      }
    });
  }
);

// ─── CRM SYNC ─────────────────────────────────────────────────
export const syncLeadToCrm = inngest.createFunction(
  { id: "sync-lead-to-crm", retries: 3 },
  { event: "crm/sync-lead" },
  async ({ event, step }) => {
    const { workspaceId, leadId, trigger } = event.data;

    // Step 1: Get CRM config and lead
    const { crmConfig, lead } = await step.run("get-crm-config", async () => {
      const [crmConfig, lead] = await Promise.all([
        prisma.crmConfig.findUnique({ where: { workspaceId } }),
        prisma.lead.findUnique({ where: { id: leadId } }),
      ]);

      if (!crmConfig || !crmConfig.isActive) {
        throw new Error("CRM not configured or inactive");
      }
      if (!lead) throw new Error("Lead not found");

      // Check trigger rules
      if (trigger === "qualified" && !crmConfig.syncOnQualify) {
        throw new Error("Sync on qualify is disabled");
      }
      if (trigger === "booked" && !crmConfig.syncOnBooked) {
        throw new Error("Sync on booked is disabled");
      }

      // Check minimum score
      if (trigger !== "manual" && lead.score < crmConfig.minScoreToSync) {
        throw new Error(`Lead score ${lead.score} below threshold ${crmConfig.minScoreToSync}`);
      }

      return { crmConfig, lead };
    });

    // Step 2: Check for existing sync
    const existingSync = await step.run("check-existing", async () => {
      return prisma.crmSyncLog.findFirst({
        where: { leadId, workspaceId, status: "SUCCESS", action: "CREATE_LEAD" },
        orderBy: { createdAt: "desc" },
      });
    });

    // Step 3: Sync to CRM
    const syncResult = await step.run("sync-to-crm", async () => {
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
        tags: JSON.parse(lead.tags || '[]'),
        metadata: JSON.parse(lead.metadata || '{}') as Record<string, unknown> || undefined,
        source: "LeadFlow AI",
      };

      const fieldMapping = crmConfig.fieldMapping ? JSON.parse(crmConfig.fieldMapping) as Record<string, string> : null;
      let result;
      let action: "CREATE_LEAD" | "UPDATE_LEAD";

      if (existingSync?.crmRecordId) {
        action = "UPDATE_LEAD";
        result = await client.updateLead(existingSync.crmRecordId, leadData, fieldMapping || undefined);
      } else {
        action = "CREATE_LEAD";
        result = await client.createLead(leadData, fieldMapping || undefined);
      }

      // Log the sync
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
    });

    return syncResult;
  }
);
