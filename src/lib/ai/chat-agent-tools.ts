import { prisma } from "@/lib/db";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import {
  formatKnowledgeMatches,
  searchKnowledgeBaseDetailed,
} from "@/lib/ai/rag";
import type {
  AgentToolDefinition,
  AgentToolExecutionOutcome,
} from "@/lib/ai/chat-agent-types";
import type { QualificationResult } from "@/lib/ai/qualify";
import {
  listWorkspaceAssetCatalog,
} from "@/lib/business-assets";
import {
  formatLeadInteractionMemoryForPrompt,
  getLeadInteractionMemory,
} from "@/lib/lead-interaction-memory";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import {
  recordLeadTimelineEvent,
  refreshLeadMemory,
} from "@/lib/automation/memory";
import { createLogger } from "@/lib/logging";
import type { WorkspaceAgentArchitecture } from "@/lib/workspace-profile";

const logger = createLogger({ component: "whatsAppChatAgentTools" });

export type WhatsAppAgentFinalPayload = QualificationResult;
type WhatsAppReplyDraft = {
  message: string;
  assetId: string | null;
  assetCaption: string | null;
};
type WhatsAppImageDraft = {
  assetId: string;
  caption: string | null;
};

export function buildWhatsAppChatAgentToolGuidance(
  tools: Array<Pick<AgentToolDefinition<unknown>, "name">>
) {
  const availableTools = new Set(tools.map((tool) => tool.name));
  const lines = [
    "- Use tools only when they are actually needed. Never claim a tool result unless you called that tool.",
    "- Real-estate advisory loop: identify intent, use memory/knowledge/assets/action tools, give a short curated answer, then ask one next-step question or complete the booking.",
    "- A lead asking about a project, budget, BHK, location, property options, a logo, an image, a brochure, a site visit, or a call has given actionable intent. Do not answer with a generic 'tell me more' message.",
  ];

  if (availableTools.has("lookupKnowledgeBase")) {
    lines.push(
      "- lookupKnowledgeBase: Use this before answering property, project, catalog, pricing, location, configuration, amenity, possession, availability, buying process, property-management, or policy questions. For 'available properties', 'options', budget, BHK, or area requests, use it to shortlist 2-3 suitable projects with one reason each. If the tool does not give enough support, say that briefly instead of inventing facts."
    );
  }

  if (availableTools.has("lookupInteractionMemory")) {
    lines.push(
      "- lookupInteractionMemory: Use this whenever the lead asks what was just sent, what happened earlier, whether you remember past conversations, old preferences, prior follow-ups, previous WhatsApp messages, previous call summaries/transcripts, or booking history. Use it before asking the lead to repeat details."
    );
  }

  if (availableTools.has("listBusinessAssets")) {
    lines.push(
      "- listBusinessAssets: Use this whenever the lead asks for an image, logo, brand photo, company photo, brochure, photo, visual, floor plan, map, ad, or creative asset. Also use it proactively after a property-specific answer when the user mentions ads, brochure, floor plan, logo, map, or wants to see/remember the company or project. Search by both the exact words and the likely business term, for example 'brand logo' for brand photo/company photo requests."
    );
  }

  if (availableTools.has("sendBusinessImage")) {
    lines.push(
      "- sendBusinessImage: Use this after listBusinessAssets when the lead asks to receive a specific image. It stages the selected image for WhatsApp delivery. After this, call replyToLead with a separate confirmation text such as \"I sent the logo above.\" Never only describe an image when a matching asset is available."
    );
  }

  if (availableTools.has("bookCustomerAppointment")) {
    lines.push(
      "- bookCustomerAppointment: Use this when the lead clearly asks to book a call, speak to the owner/team, arrange a site visit, or gives a preferred call time. Pass preferredDate if known, preferredTime if the lead gave an exact time, and preferredTimeWindow when they only gave morning/afternoon/evening. If the date or time is missing, ask one concise slot question instead of pretending the meeting is booked."
    );
  }

  if (availableTools.has("requestHumanHandoff")) {
    lines.push(
      "- requestHumanHandoff: Use this when the lead asks for a human, when compliance or confidence risk appears, or when the conversation should stop autonomous handling."
    );
  }

  if (availableTools.has("enrollDefaultFollowUpSequence")) {
    lines.push(
      "- enrollDefaultFollowUpSequence: Use this when the lead is interested but not ready to book now and long-term nurture is the correct next step."
    );
  }

  if (availableTools.has("replyToLead")) {
    lines.push(
      "- replyToLead: Required once per inbound message, including simple greetings. Call this with the exact WhatsApp reply to send after any retrieval or business-action tools. The message must be normal human text, never JSON. If you want to send an image, pass the assetId from listBusinessAssets here. Do not leave the reply text inside finalizeConversationTurn. For real-estate questions, answer the lead's specific ask first, then ask one next-step question."
    );
  }

  if (availableTools.has("finalizeConversationTurn")) {
    lines.push(
      "- finalizeConversationTurn: Required once per inbound message and only after replyToLead. Use it to save score, status, reasoning, extractedInfo, and nextAction. Do not repeat the reply text here."
    );
  }

  lines.push(
    "- Latency rule: reduce model round trips. When you already know the reply, call replyToLead and finalizeConversationTurn in the same tool-call response, in that order.",
    "- If you used lookupKnowledgeBase, bookCustomerAppointment, listBusinessAssets, requestHumanHandoff, or enrollDefaultFollowUpSequence first, wait for that tool result, then call replyToLead and finalizeConversationTurn together in the next tool-call response.",
    "- Normal tool order: use retrieval or action tools as needed, then call replyToLead once, then call finalizeConversationTurn once.",
    "- Simple greeting order: replyToLead with a warm greeting and one qualifying question, then finalizeConversationTurn with NEEDS_MORE_INFO and ASK_MORE.",
    "- Factual question order: lookupKnowledgeBase, then replyToLead grounded in the retrieved context, then finalizeConversationTurn.",
    "- Property shortlist order: lookupKnowledgeBase using the budget/location/BHK/project words, then replyToLead with 2-3 curated options and one next-step question, then finalizeConversationTurn.",
    "- Booking intent order: bookCustomerAppointment if possible, then replyToLead with the confirmed result or next step, then finalizeConversationTurn.",
    "- Image request order: listBusinessAssets using the requested image name plus likely business terms, sendBusinessImage with the selected assetId, replyToLead with a short confirmation text, then finalizeConversationTurn.",
    "- Brand/company visual order: listBusinessAssets with 'brand logo' for logo, brand photo, or company photo requests, sendBusinessImage, replyToLead confirmation, then finalizeConversationTurn.",
    "- Project visual order: lookupKnowledgeBase for the project context, listBusinessAssets for matching project images or floor plans when useful, sendBusinessImage if requested or clearly helpful, replyToLead with the explanation/confirmation, then finalizeConversationTurn."
  );

  return lines.join("\n");
}

export function createWhatsAppChatAgentTools(input: {
  workspaceId: string;
  leadId: string;
  conversationId: string;
  architecture: WorkspaceAgentArchitecture;
  availableBusinessAssets: Array<{
    id: string;
    title: string;
    description: string | null;
    usageGuide: string | null;
    tags: string[];
  }>;
}) {
  const tools: AgentToolDefinition<WhatsAppAgentFinalPayload>[] = [];
  const knownAssetIds = new Set(
    input.availableBusinessAssets.map((asset) => asset.id)
  );
  let stagedReply: WhatsAppReplyDraft | null = null;
  let stagedImage: WhatsAppImageDraft | null = null;

  if (input.architecture.orchestration.useLeadMemory) {
    tools.push({
      name: "lookupInteractionMemory",
      description:
        "Retrieve the lead's cross-channel interaction memory: earliest and recent WhatsApp messages, prior assistant replies, media/image sends, outbound follow-ups, Vapi call summaries/transcripts, bookings, and durable lead summary. Use this for continuity questions like what was just sent, what happened before, or what the lead previously asked.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "The lead's continuity or memory question, such as 'what did you send just now?' or 'what did we discuss before?'.",
          },
        },
        required: ["query"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const query =
          typeof args.query === "string" && args.query.trim()
            ? args.query.trim()
            : "Retrieve prior interaction memory for this lead.";

        logger.info("createWhatsAppChatAgentTools.lookupInteractionMemoryRequested", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          query,
        });

        const memory = await getLeadInteractionMemory({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          recentMessageLimit: 50,
          oldestMessageLimit: 10,
          outboundLimit: 15,
          callLimit: 6,
          bookingLimit: 6,
          timelineLimit: 12,
        });
        const context = formatLeadInteractionMemoryForPrompt(memory, {
          recentMessageLimit: 18,
          oldestMessageLimit: 8,
        });

        logger.info("createWhatsAppChatAgentTools.lookupInteractionMemoryCompleted", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          totalMessages: memory.totals.messageCount,
          totalCalls: memory.totals.callCount,
          hasLastAssistantAction: Boolean(memory.lastAssistantAction),
        });

        return {
          result: {
            query,
            context,
            totals: memory.totals,
            lastAssistantAction: memory.lastAssistantAction,
            durableMemory: memory.durableMemory,
          },
        };
      },
    });
  }

  if (
    input.architecture.orchestration.useKnowledgeBase &&
    input.architecture.whatsappQualification.allowKnowledgeBaseLookup
  ) {
    tools.push({
      name: "lookupKnowledgeBase",
      description:
        "Retrieve grounded business facts from the workspace knowledge base before answering questions about pricing, projects, inventory, amenities, policies, procedures, timelines, or contact details. Use focused queries and optional label hints when the user asks for factual information. Do not guess when the answer should come from the knowledge base.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "The exact customer question or a precise retrieval query phrased in natural language.",
          },
          labelHints: {
            type: "array",
            description:
              "Optional document labels to narrow retrieval, such as Pricing, FAQ, Inventory, Policies, Process, or Contact.",
            items: {
              type: "string",
            },
          },
          maxResults: {
            type: "integer",
            description:
              "Optional number of relevant chunks to retrieve. Keep this small unless the question is broad.",
          },
        },
        required: ["query"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const query = String(args.query || "").trim();
        const labelHints = Array.isArray(args.labelHints)
          ? args.labelHints.map((value) => String(value))
          : [];
        const maxResults = Math.max(
          1,
          Math.min(8, Number(args.maxResults) || 4)
        );

        if (!query) {
          logger.warn(
            "createWhatsAppChatAgentTools.lookupKnowledgeBaseRejected",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              reason: "empty_query",
            }
          );
          return {
            result: {
              matches: [],
              context: "",
              error: "A non-empty knowledge-base query is required.",
            },
          };
        }

        try {
          logger.info(
            "createWhatsAppChatAgentTools.lookupKnowledgeBaseRequested",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              query,
              labelHints,
              maxResults,
            }
          );
          const embeddingConfig = await resolveEmbeddingConfig(input.workspaceId);
          const matches = await searchKnowledgeBaseDetailed(
            input.workspaceId,
            query,
            embeddingConfig,
            {
              labels: labelHints,
              topK: maxResults,
            }
          );

          logger.info(
            "createWhatsAppChatAgentTools.lookupKnowledgeBaseCompleted",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              query,
              matchCount: matches.length,
              matchTitles: matches.map((match) => match.title),
              embeddingProvider: embeddingConfig.provider,
              embeddingModel: embeddingConfig.model,
            }
          );
          return {
            result: {
              matches,
              context: formatKnowledgeMatches(matches),
            },
          };
        } catch (error) {
          logger.error("createWhatsAppChatAgentTools.lookupKnowledgeBaseFailed", error, {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            query,
            labelHintCount: labelHints.length,
          });

          return {
            result: {
              matches: [],
              context: "",
              error:
                error instanceof Error
                  ? error.message
                  : "Knowledge lookup failed.",
            },
          };
        }
      },
    });
  }

  if (
    input.architecture.orchestration.useBusinessAssets &&
    input.architecture.whatsappQualification.allowAssetSelection
  ) {
    tools.push({
      name: "listBusinessAssets",
      description:
        "Search the active workspace image assets by title, description, usage guide, and tags before choosing a visual to send. Use this when the lead explicitly asks for a logo, photo, image, brochure, floor plan, creative, or any visual asset. Only select an asset ID that this tool returns.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "The exact visual the lead asked for, such as logo, company logo, brochure, project image, floor plan, or site photo.",
          },
          tagHints: {
            type: "array",
            description:
              "Optional tags or themes to filter by, such as logo, brochure, kokapet, luxury, 3bhk, nri, or investment.",
            items: {
              type: "string",
            },
          },
          maxResults: {
            type: "integer",
            description:
              "Optional maximum number of assets to return. Keep this small.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const query = typeof args.query === "string" ? args.query.trim() : "";
        const tagHints = Array.isArray(args.tagHints)
          ? args.tagHints
              .map((value) => String(value).trim().toLowerCase())
              .filter(Boolean)
          : [];
        const maxResults = Math.max(
          1,
          Math.min(8, Number(args.maxResults) || 6)
        );

        logger.info("createWhatsAppChatAgentTools.listBusinessAssetsRequested", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          query: query || null,
          tagHints,
          maxResults,
        });

        const selected = await listWorkspaceAssetCatalog(input.workspaceId, {
          query,
          tagHints,
          limit: maxResults,
        });

        const resultAssets = selected.map((asset) => {
          knownAssetIds.add(asset.id);
          return {
            id: asset.id,
            title: asset.title,
            description: asset.description,
            usageGuide: asset.usageGuide,
            tags: asset.tags,
          };
        });

        logger.info("createWhatsAppChatAgentTools.listBusinessAssetsCompleted", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          query: query || null,
          tagHints,
          assetCount: resultAssets.length,
          assetIds: resultAssets.map((asset) => asset.id),
        });

        return {
          result: {
            assets: resultAssets,
          },
        };
      },
    });

    tools.push({
      name: "sendBusinessImage",
      description:
        "Stage a specific workspace image asset to be sent to the lead on WhatsApp. Use this only after listBusinessAssets returns the exact asset to send. The server sends this image before the confirmation text staged through replyToLead.",
      parameters: {
        type: "object",
        properties: {
          assetId: {
            type: "string",
            description:
              "The exact image asset ID returned by listBusinessAssets.",
          },
          caption: {
            type: "string",
            description:
              "Optional short image caption. Keep empty when the separate replyToLead confirmation explains what was sent.",
          },
        },
        required: ["assetId"],
        additionalProperties: false,
      },
      execute: async (args) => {
        const assetId =
          typeof args.assetId === "string" ? args.assetId.trim() : "";
        const caption =
          typeof args.caption === "string" && args.caption.trim()
            ? args.caption.trim()
            : null;

        if (!assetId || !knownAssetIds.has(assetId)) {
          logger.warn("createWhatsAppChatAgentTools.sendBusinessImageRejected", {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            assetId: assetId || null,
            reason: "unknown_asset_id",
          });
          return {
            result: {
              accepted: false,
              error:
                "Use listBusinessAssets first and pass one of the returned asset IDs.",
            },
          };
        }

        stagedImage = { assetId, caption };
        logger.info("createWhatsAppChatAgentTools.sendBusinessImageStaged", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          assetId,
          hasCaption: Boolean(caption),
        });

        return {
          result: {
            accepted: true,
            assetId,
            hasCaption: Boolean(caption),
            message:
              "Image staged. Now call replyToLead with the separate confirmation text.",
          },
        };
      },
    });
  }

  if (input.architecture.whatsappQualification.allowAutoBooking) {
    tools.push({
      name: "bookCustomerAppointment",
      description:
        "Create a real booking using the workspace calendar integration when the lead clearly agrees to book and you have enough information to proceed. Use this instead of merely promising that someone will schedule later. If booking fails, explain that in the final response rather than inventing success.",
      parameters: {
        type: "object",
        properties: {
          preferredDate: {
            type: "string",
            description:
              "Optional preferred date in YYYY-MM-DD format if the lead stated one.",
          },
          preferredTimeWindow: {
            type: "string",
            enum: ["morning", "afternoon", "evening", "anytime"],
            description:
              "Optional preferred time window if the lead gave one.",
          },
          preferredTime: {
            type: "string",
            description:
              "Optional exact local time in HH:mm 24-hour format if the lead gave one, such as 10:30.",
          },
          attendeeName: {
            type: "string",
            description:
              "Optional name to use for the booking if collected in the conversation.",
          },
          attendeeEmail: {
            type: "string",
            description:
              "Optional attendee email address if collected in the conversation.",
          },
          notes: {
            type: "string",
            description:
              "Optional short notes that should be stored with the booking.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        logger.info(
          "createWhatsAppChatAgentTools.bookCustomerAppointmentRequested",
          {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            preferredDate:
              typeof args.preferredDate === "string"
                ? args.preferredDate
                : null,
            preferredTimeWindow:
              typeof args.preferredTimeWindow === "string"
                ? args.preferredTimeWindow
                : null,
            preferredTime:
              typeof args.preferredTime === "string"
                ? args.preferredTime
                : null,
            hasAttendeeName: typeof args.attendeeName === "string",
            hasAttendeeEmail: typeof args.attendeeEmail === "string",
          }
        );
        const { bookLeadUsingCalendar } = await import(
          "@/lib/services/pipeline"
        );

        const bookingResult = await bookLeadUsingCalendar({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          attendeeName:
            typeof args.attendeeName === "string"
              ? args.attendeeName
              : undefined,
          attendeeEmail:
            typeof args.attendeeEmail === "string"
              ? args.attendeeEmail
              : undefined,
          preferredDate:
            typeof args.preferredDate === "string"
              ? args.preferredDate
              : undefined,
          preferredTimeWindow:
            typeof args.preferredTimeWindow === "string"
              ? args.preferredTimeWindow
              : undefined,
          preferredTime:
            typeof args.preferredTime === "string"
              ? args.preferredTime
              : undefined,
          notes: typeof args.notes === "string" ? args.notes : undefined,
          source: "WHATSAPP",
        });

        return {
          result: {
            success: bookingResult.success,
            alreadyBooked: bookingResult.alreadyBooked || false,
            booking: bookingResult.booking
              ? {
                  id: bookingResult.booking.id,
                  startTime: bookingResult.booking.startTime,
                  endTime: bookingResult.booking.endTime,
                  meetingLink: bookingResult.booking.meetingLink,
                }
              : null,
            message:
              bookingResult.success && bookingResult.booking
                ? `Booked for ${bookingResult.booking.startTime.toISOString()}${
                    bookingResult.booking.meetingLink
                      ? ` with link ${bookingResult.booking.meetingLink}`
                      : ""
                  }.`
                : bookingResult.reason ||
                  "Booking could not be completed right now.",
          },
        };
      },
    });
  }

  if (input.architecture.whatsappQualification.allowHumanHandoff) {
    tools.push({
      name: "requestHumanHandoff",
      description:
        "Escalate to a human when the lead explicitly asks for a person, when compliance risk appears, when the AI should stop autonomous handling, or when a premium lead should be personally handled. This disables AI on the conversation and records the reason for operators.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            enum: [
              "customer_requested_human",
              "low_confidence",
              "compliance_risk",
              "high_value_lead",
              "other",
            ],
            description: "Why the conversation should be handed to a human.",
          },
          note: {
            type: "string",
            description:
              "Optional short note for the human teammate about what to do next.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const reason =
          typeof args.reason === "string"
            ? args.reason
            : "customer_requested_human";
        const note = typeof args.note === "string" ? args.note.trim() : "";
        const handoffReason = mapHandoffReason(reason);
        logger.info(
          "createWhatsAppChatAgentTools.requestHumanHandoffRequested",
          {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            reason,
            note: note || null,
            handoffReason,
          }
        );

        await prisma.conversation.update({
          where: { id: input.conversationId },
          data: { isAiEnabled: false },
        });

        await touchLeadAutomationState({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          status: "HANDOFF_REQUIRED",
          patch: {
            handoffReason,
            replyRequired: false,
            lastAiDecision: {
              source: "whatsapp_tool_agent",
              tool: "requestHumanHandoff",
              reason,
              note: note || null,
            },
          },
        });

        await recordLeadTimelineEvent({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          type: "HANDOFF_CHANGED",
          source: "WHATSAPP_TOOL_AGENT",
          summary: note
            ? `WhatsApp agent requested human handoff: ${note}`
            : `WhatsApp agent requested human handoff (${reason}).`,
          conversationId: input.conversationId,
          details: {
            reason,
            handoffReason,
            note: note || null,
          },
        }).catch((error) => {
          logger.warn(
            "createWhatsAppChatAgentTools.requestHumanHandoffTimelineFailed",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              error,
            }
          );
        });

        await refreshLeadMemory({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          mode: "light",
        }).catch((error) => {
          logger.warn(
            "createWhatsAppChatAgentTools.requestHumanHandoffMemoryRefreshFailed",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              error,
            }
          );
        });

        logger.info(
          "createWhatsAppChatAgentTools.requestHumanHandoffCompleted",
          {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            handoffReason,
          }
        );
        return {
          result: {
            success: true,
            handoffReason,
            message: "Human handoff requested successfully.",
          },
        };
      },
    });
  }

  if (input.architecture.whatsappQualification.allowSequenceEnrollment) {
    tools.push({
      name: "enrollDefaultFollowUpSequence",
      description:
        "Enroll the lead into the default follow-up sequence when ongoing nurturing is the right next step and immediate booking is not. Use this after the lead shows interest but still needs later follow-up. Do not call it if the lead is not interested or if a human handoff is already the better path.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            description:
              "Short explanation for why the lead should enter the follow-up sequence.",
          },
        },
        additionalProperties: false,
      },
      execute: async (args) => {
        const { enrollInDefaultSequence } = await import(
          "@/lib/services/pipeline"
        );
        logger.info("createWhatsAppChatAgentTools.sequenceEnrollmentRequested", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          reason: typeof args.reason === "string" ? args.reason : null,
        });
        const enrollment = await enrollInDefaultSequence(
          input.workspaceId,
          input.leadId
        );

        logger.info("createWhatsAppChatAgentTools.sequenceEnrolled", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          reason: typeof args.reason === "string" ? args.reason : null,
          sequenceId: enrollment?.sequenceId || null,
          enrollmentId: enrollment?.enrollmentId || null,
        });

        return {
          result: {
            success: Boolean(enrollment),
            sequenceId: enrollment?.sequenceId || null,
            enrollmentId: enrollment?.enrollmentId || null,
            message: enrollment
              ? "Lead enrolled into the default follow-up sequence."
              : "No active default sequence is configured for this workspace.",
          },
        };
      },
    });
  }

  tools.push({
    name: "replyToLead",
    description:
      "Stage the exact text WhatsApp reply that should be sent to the lead for this turn. Call this once after you have gathered any needed facts or completed any needed business action tools. If an image was requested, use sendBusinessImage first, then put the separate confirmation text here.",
    parameters: {
      type: "object",
      properties: {
        message: {
          type: "string",
          description:
            "The exact WhatsApp message that should be sent to the lead right now.",
        },
        assetId: {
          type: "string",
          description:
            "Backward-compatible optional asset ID to send. Prefer sendBusinessImage for explicit image requests.",
        },
        assetCaption: {
          type: "string",
          description:
            "Optional short caption for the image if assetId is used here. Prefer leaving this empty and using message as the separate confirmation text.",
        },
      },
      required: ["message"],
      additionalProperties: false,
    },
    execute: async (args) => {
      const message = String(args.message || "").trim();
      const rawAssetId = typeof args.assetId === "string" ? args.assetId : null;
      const assetId =
        rawAssetId && knownAssetIds.has(rawAssetId) ? rawAssetId : null;
      const assetCaption =
        typeof args.assetCaption === "string" && args.assetCaption.trim()
          ? args.assetCaption.trim()
          : null;

      if (!message) {
        logger.warn("createWhatsAppChatAgentTools.replyToLeadRejected", {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          reason: "empty_message",
        });
        return {
          result: {
            accepted: false,
            error: "A non-empty reply message is required.",
          },
        };
      }

      stagedReply = {
        message,
        assetId,
        assetCaption,
      };

      logger.info("createWhatsAppChatAgentTools.replyToLeadStaged", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        conversationId: input.conversationId,
        replyLength: message.length,
        assetId,
        hasAssetCaption: Boolean(assetCaption),
        invalidRequestedAssetId:
          rawAssetId && !knownAssetIds.has(rawAssetId) ? rawAssetId : null,
      });
      return {
        result: {
          accepted: true,
          replyLength: message.length,
          assetId,
        },
      };
    },
  });

  tools.push({
    name: "finalizeConversationTurn",
    description:
      "Finish the WhatsApp turn after you have used any needed tools and after you have already called replyToLead. You must call this exactly once for every inbound message. This tool records the qualification outcome, extracted facts, and next business action.",
    parameters: {
      type: "object",
      properties: {
        score: {
          type: "integer",
          description: "Lead score from 0 to 100.",
        },
        status: {
          type: "string",
          enum: [
            "QUALIFIED",
            "INTERESTED",
            "NOT_INTERESTED",
            "NEEDS_MORE_INFO",
          ],
          description:
            "The conversational qualification status for this turn.",
        },
        reasoning: {
          type: "string",
          description:
            "Brief internal reasoning for why this status and next action were chosen.",
        },
        extractedInfo: {
          type: "object",
          properties: {
            name: { type: "string" },
            email: { type: "string" },
            company: { type: "string" },
            budget: { type: "string" },
            timeline: { type: "string" },
            needs: {
              type: "array",
              items: { type: "string" },
            },
            objections: {
              type: "array",
              items: { type: "string" },
            },
          },
          additionalProperties: false,
        },
        nextAction: {
          type: "string",
          enum: ["BOOK_CALL", "FOLLOW_UP", "DISQUALIFY", "ASK_MORE"],
          description:
            "The next business action implied by the conversation.",
        },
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
        logger.warn(
          "createWhatsAppChatAgentTools.finalizeConversationTurnRejected",
          {
            workspaceId: input.workspaceId,
            leadId: input.leadId,
            conversationId: input.conversationId,
            reason: "reply_not_staged",
          }
        );
        return {
          result: {
            accepted: false,
            error:
              "Call replyToLead before finalizeConversationTurn so the outbound WhatsApp reply is staged.",
          },
        };
      }

      const finalPayload = normalizeFinalPayload(args, stagedReply, stagedImage);
      logger.info(
        "createWhatsAppChatAgentTools.finalizeConversationTurnCompleted",
        {
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          conversationId: input.conversationId,
          status: finalPayload.status,
          nextAction: finalPayload.nextAction,
          score: finalPayload.score,
          assetId: finalPayload.assetId || null,
          extractedInfoKeys: Object.keys(finalPayload.extractedInfo || {}),
        }
      );
      return {
        result: {
          accepted: true,
          status: finalPayload.status,
          nextAction: finalPayload.nextAction,
          assetId: finalPayload.assetId || null,
        },
        stop: true,
        finalPayload,
      } satisfies AgentToolExecutionOutcome<WhatsAppAgentFinalPayload>;
    },
  });

  return tools;
}

function normalizeFinalPayload(
  args: Record<string, unknown>,
  stagedReply: WhatsAppReplyDraft,
  stagedImage: WhatsAppImageDraft | null
): WhatsAppAgentFinalPayload {
  const status = normalizeStatus(args.status);
  const nextAction = normalizeNextAction(args.nextAction);
  const extractedInfo = normalizeExtractedInfo(args.extractedInfo);
  const assetId = stagedImage?.assetId || stagedReply.assetId;
  const assetCaption = stagedImage?.caption || stagedReply.assetCaption;

  return {
    score: clampScore(args.score),
    status,
    reasoning: String(args.reasoning || "Tool agent finalization").trim(),
    extractedInfo,
    nextAction,
    suggestedResponse: stagedReply.message,
    assetId,
    assetCaption,
  };
}

function normalizeExtractedInfo(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const extractedInfo: WhatsAppAgentFinalPayload["extractedInfo"] = {};

  if (typeof record.name === "string" && record.name.trim()) {
    extractedInfo.name = record.name.trim();
  }
  if (typeof record.email === "string" && record.email.trim()) {
    extractedInfo.email = record.email.trim();
  }
  if (typeof record.company === "string" && record.company.trim()) {
    extractedInfo.company = record.company.trim();
  }
  if (typeof record.budget === "string" && record.budget.trim()) {
    extractedInfo.budget = record.budget.trim();
  }
  if (typeof record.timeline === "string" && record.timeline.trim()) {
    extractedInfo.timeline = record.timeline.trim();
  }
  if (Array.isArray(record.needs)) {
    extractedInfo.needs = record.needs
      .map((entry) => String(entry).trim())
      .filter(Boolean);
  }
  if (Array.isArray(record.objections)) {
    extractedInfo.objections = record.objections
      .map((entry) => String(entry).trim())
      .filter(Boolean);
  }

  return extractedInfo;
}

function normalizeStatus(value: unknown): WhatsAppAgentFinalPayload["status"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "QUALIFIED" ||
    normalized === "INTERESTED" ||
    normalized === "NOT_INTERESTED"
  ) {
    return normalized;
  }

  return "NEEDS_MORE_INFO";
}

function normalizeNextAction(
  value: unknown
): WhatsAppAgentFinalPayload["nextAction"] {
  const normalized = String(value || "").toUpperCase();
  if (
    normalized === "BOOK_CALL" ||
    normalized === "FOLLOW_UP" ||
    normalized === "DISQUALIFY"
  ) {
    return normalized;
  }

  return "ASK_MORE";
}

function clampScore(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 50;
  }

  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function mapHandoffReason(reason: string) {
  switch (reason) {
    case "low_confidence":
      return "LOW_CONFIDENCE";
    case "compliance_risk":
      return "COMPLIANCE_RISK";
    case "high_value_lead":
      return "HIGH_VALUE_LEAD";
    case "customer_requested_human":
      return "CUSTOMER_REQUESTED_HUMAN";
    default:
      return "LOW_CONFIDENCE";
  }
}
