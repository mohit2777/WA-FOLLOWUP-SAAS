import { prisma } from "@/lib/db";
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
import { cancelDeterministicRoutingJobsForLead } from "@/lib/services/lead-routing";
import { createLogger } from "@/lib/logging";
import { normalizeRealEstateProfile } from "@/lib/real-estate/profile";
import {
  buildStructuredQualificationFields,
  REAL_ESTATE_DATA_POINT_KEYS,
  REAL_ESTATE_INTENTS,
} from "@/lib/real-estate/qualification-contract";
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
  const blocks: string[] = [
    "GENERAL TOOL RULES:",
    "- Use tools only when they are actually needed. Never claim a tool result unless you called that tool.",
    "- Real-estate advisory loop: identify intent → use memory/knowledge/assets/action tools → give a short curated answer → ask one next-step question or complete the booking.",
    "- A lead asking about a project, budget, BHK, location, property options, a logo, an image, a brochure, a site visit, or a call has given actionable intent. Do not answer with a generic 'tell me more' message.",
    "- App-owned routing decides WhatsApp follow-ups, AI callback timing, and consultant assignment. Your job is to answer, collect useful facts, and persist the turn; do not promise a callback unless a booking or handoff tool confirms it.",
  ];

  if (availableTools.has("lookupKnowledgeBase")) {
    blocks.push(
      "",
      "TOOL: lookupKnowledgeBase",
      "USE WHEN: Lead asks about pricing, inventory, projects, configurations, amenities, possession timeline, availability, buying process, property-management, or business policies. For 'available properties', 'options', budget, BHK, or area requests, use it to shortlist 2-3 suitable projects with one reason each.",
      "DO NOT USE WHEN: Lead is just greeting, asking about prior conversation history, asking for an image/logo, or requesting a booking. Those have their own tools.",
      "RESPONSE ACTION: Ground your reply in the returned context only. If the tool does not give enough support, say that briefly instead of inventing facts."
    );
  }

  if (availableTools.has("lookupInteractionMemory")) {
    blocks.push(
      "",
      "TOOL: lookupInteractionMemory",
      "USE WHEN: Lead asks what was just sent, what happened earlier, whether you remember past conversations, old preferences, prior follow-ups, previous WhatsApp messages, previous call summaries/transcripts, or booking history. Also use before asking the lead to repeat details they may have already given.",
      "DO NOT USE WHEN: Lead asks a new factual question about pricing or projects (use lookupKnowledgeBase instead), or when they are making a booking request.",
      "RESPONSE ACTION: Summarize the relevant memory in your reply. Reference specific prior interactions to show awareness."
    );
  }

  if (availableTools.has("listBusinessAssets")) {
    blocks.push(
      "",
      "TOOL: listBusinessAssets",
      "USE WHEN: Lead asks for an image, logo, brand photo, company photo, brochure, floor plan, map, ad, or creative asset. Also use proactively after a property-specific answer when the user mentions ads, brochure, floor plan, logo, map, or wants to see the company or project. Search by both exact words and likely business terms (e.g. 'brand logo' for company photo requests).",
      "DO NOT USE WHEN: Lead is asking a text-only question about pricing or availability. Do not search for assets unless a visual was requested or would clearly help.",
      "RESPONSE ACTION: After finding assets, use sendBusinessImage to deliver the best match, then confirm via replyToLead."
    );
  }

  if (availableTools.has("sendBusinessImage")) {
    blocks.push(
      "",
      "TOOL: sendBusinessImage",
      "USE WHEN: After listBusinessAssets returns a matching asset and the lead asked for or would benefit from receiving it. Stages the selected image for WhatsApp delivery.",
      "DO NOT USE WHEN: No asset was found by listBusinessAssets. Never fabricate an asset ID.",
      "RESPONSE ACTION: Call replyToLead with a separate confirmation text such as 'I sent the logo above.' Never only describe an image when a matching asset is available."
    );
  }

  if (availableTools.has("bookCustomerAppointment")) {
    blocks.push(
      "",
      "TOOL: bookCustomerAppointment",
      "USE WHEN: Lead clearly agrees to book a call, speak to the owner/team, arrange a site visit, or gives a preferred call time. Pass preferredDate if known, preferredTime if the lead gave an exact time, and preferredTimeWindow when they only gave morning/afternoon/evening.",
      "DO NOT USE WHEN: Lead is still exploring, hasn't confirmed interest in meeting, is asking general questions, or you don't have enough info (date/time). If missing, ask one concise slot question instead of pretending the meeting is booked.",
      "RESPONSE ACTION: If booking succeeds, confirm the exact time and any meeting link. If it fails, explain briefly and ask for an alternative."
    );
  }

  if (availableTools.has("requestHumanHandoff")) {
    blocks.push(
      "",
      "TOOL: requestHumanHandoff",
      "USE WHEN: Lead explicitly asks for a human/person/manager, compliance or confidence risk appears, the lead is frustrated, a premium lead should be personally handled, or the conversation should stop autonomous handling.",
      "DO NOT USE WHEN: The conversation is proceeding normally, the lead is satisfied with AI responses, or you can handle the request with available tools.",
      "RESPONSE ACTION: Acknowledge the handoff, briefly explain that a team member will follow up, and set expectations."
    );
  }

  if (availableTools.has("enrollDefaultFollowUpSequence")) {
    blocks.push(
      "",
      "TOOL: enrollDefaultFollowUpSequence",
      "USE WHEN: Lead is interested but not ready to book now and long-term nurture is the correct next step. The lead should have shown some level of interest first.",
      "DO NOT USE WHEN: Lead is actively booking, already booked, not interested, or requesting human handoff.",
      "RESPONSE ACTION: Confirm that you'll stay in touch and mention what kind of updates they can expect."
    );
  }

  if (availableTools.has("replyToLead")) {
    blocks.push(
      "",
      "TOOL: replyToLead (REQUIRED)",
      "USE WHEN: Every single inbound message, including simple greetings. Call this with the exact WhatsApp reply to send after any retrieval or business-action tools.",
      "DO NOT USE WHEN: Never skip this tool. Every turn must produce a reply.",
      "RESPONSE ACTION: The message must be normal human text, never JSON. If you want to send an image, pass the assetId from listBusinessAssets here. For real-estate questions, answer the lead's specific ask first, then ask one next-step question."
    );
  }

  if (availableTools.has("finalizeConversationTurn")) {
    blocks.push(
      "",
      "TOOL: finalizeConversationTurn (REQUIRED)",
      "USE WHEN: After replyToLead, once per inbound message. Saves score, status, reasoning, extractedInfo, realEstateProfilePatch, nextAction, intent, summary, dataPoints, missingDataPoints, askedFor, consultantNextBestAction, and shouldTriggerCall.",
      "DO NOT USE WHEN: Before replyToLead has been called. Never call this first.",
      "RESPONSE ACTION: Do not repeat the reply text here. Put structured evaluation fields only; the server mirrors replyToLead.message into the final JSON message field. For real-estate leads, include only newly captured or corrected fields in realEstateProfilePatch.",
      "DATA POINTS: budget, timeline, location, propertyType, purpose, loanApproval. Use an empty string for unknown values in the tool call; the server stores those as null in final JSON. missingDataPoints must list every unknown key. askedFor must list only the one or two keys Priya asked about in the WhatsApp reply.",
      "CALL DECISION: shouldTriggerCall means the app should call this lead only if WhatsApp follow-up gets no reply. Set false for not-interested, resolved, booked, or already-human-handled leads."
    );
  }

  blocks.push(
    "",
    "CALL-ORDER PATTERNS:",
    "- Latency rule: reduce model round trips. When you already know the reply, call replyToLead and finalizeConversationTurn in the same tool-call response.",
    "- After a retrieval or action tool returns, batch replyToLead and finalizeConversationTurn together in the next response.",
    "- Simple greeting: replyToLead → finalizeConversationTurn (same response).",
    "- Factual question: lookupKnowledgeBase → [wait] → replyToLead + finalizeConversationTurn.",
    "- Property shortlist: lookupKnowledgeBase → [wait] → replyToLead with 2-3 options + finalizeConversationTurn.",
    "- Booking intent: bookCustomerAppointment → [wait] → replyToLead + finalizeConversationTurn.",
    "- Image request: listBusinessAssets → sendBusinessImage → replyToLead confirmation → finalizeConversationTurn.",
    "- Brand visual: listBusinessAssets('brand logo') → sendBusinessImage → replyToLead → finalizeConversationTurn.",
    "- Project visual: lookupKnowledgeBase → listBusinessAssets → sendBusinessImage → replyToLead → finalizeConversationTurn."
  );

  return blocks.join("\n");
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
          const matches = await searchKnowledgeBaseDetailed(
            input.workspaceId,
            query,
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
              searchMode: "keyword",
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
        await cancelDeterministicRoutingJobsForLead({
          workspaceId: input.workspaceId,
          leadId: input.leadId,
          reason: "whatsapp_tool_handoff",
        }).catch((error) => {
          logger.warn(
            "createWhatsAppChatAgentTools.requestHumanHandoffCancelJobsFailed",
            {
              workspaceId: input.workspaceId,
              leadId: input.leadId,
              conversationId: input.conversationId,
              error,
            }
          );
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
        intent: {
          type: "string",
          enum: [...REAL_ESTATE_INTENTS],
          description:
            "The lead's current real-estate intent inferred from this turn.",
        },
        summary: {
          type: "string",
          description:
            "One or two internal sentences summarizing the lead intent, known facts, and current state for memory and consultants.",
        },
        dataPoints: {
          type: "object",
          description:
            "The six deterministic real-estate data points. Use empty string for fields not known yet; the server stores empty values as null.",
          properties: {
            budget: { type: "string" },
            timeline: { type: "string" },
            location: { type: "string" },
            propertyType: { type: "string" },
            purpose: { type: "string" },
            loanApproval: { type: "string" },
          },
          required: [...REAL_ESTATE_DATA_POINT_KEYS],
          additionalProperties: false,
        },
        missingDataPoints: {
          type: "array",
          description:
            "Every data point key that is still unknown after this turn.",
          items: {
            type: "string",
            enum: [...REAL_ESTATE_DATA_POINT_KEYS],
          },
        },
        askedFor: {
          type: "array",
          description:
            "The data point keys Priya explicitly asked the lead for in this WhatsApp reply. Keep this to one or two keys.",
          items: {
            type: "string",
            enum: [...REAL_ESTATE_DATA_POINT_KEYS],
          },
        },
        consultantNextBestAction: {
          type: "string",
          description:
            "Short, operator-facing next best action for the assigned consultant.",
        },
        shouldTriggerCall: {
          type: "boolean",
          description:
            "True when the app should trigger an AI call if the lead does not reply after the WhatsApp follow-up.",
        },
        realEstateProfilePatch: {
          type: "object",
          description:
            "Optional real-estate qualification fields captured or corrected in this turn. Include only fields supported by the schema.",
          properties: {
            leadType: {
              type: "string",
              enum: [
                "BUYER",
                "INVESTOR",
                "TENANT",
                "SELLER",
                "LANDLORD",
                "UNKNOWN",
              ],
            },
            purpose: {
              type: "string",
              enum: [
                "SELF_USE",
                "INVESTMENT",
                "RENTAL",
                "SELL",
                "LEASE",
                "PROPERTY_MANAGEMENT",
                "UNKNOWN",
              ],
            },
            propertyType: { type: "string" },
            configuration: { type: "string" },
            budgetMin: { type: "number" },
            budgetMax: { type: "number" },
            budgetCurrency: { type: "string" },
            preferredLocations: {
              type: "array",
              items: { type: "string" },
            },
            projectInterest: {
              type: "array",
              items: { type: "string" },
            },
            timeline: {
              type: "string",
              enum: [
                "IMMEDIATE",
                "THIS_MONTH",
                "ONE_TO_THREE_MONTHS",
                "THREE_TO_SIX_MONTHS",
                "SIX_PLUS_MONTHS",
                "BROWSING",
                "UNKNOWN",
              ],
            },
            financing: { type: "string" },
            decisionMaker: { type: "string" },
            siteVisitInterest: {
              type: "string",
              enum: ["YES", "NO", "MAYBE", "UNKNOWN"],
            },
            preferredCallbackTime: { type: "string" },
            preferredLanguage: { type: "string" },
            objections: {
              type: "array",
              items: { type: "string" },
            },
            sourceCampaign: { type: "string" },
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
        "intent",
        "summary",
        "dataPoints",
        "missingDataPoints",
        "askedFor",
        "consultantNextBestAction",
        "shouldTriggerCall",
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
  const realEstateProfilePatch = normalizeRealEstateProfile(
    args.realEstateProfilePatch
  );
  const structuredFields = buildStructuredQualificationFields({
    source: args,
    message: stagedReply.message,
    status,
    nextAction,
    reasoning:
      typeof args.reasoning === "string" ? args.reasoning.trim() : null,
    extractedInfo,
    realEstateProfilePatch,
  });
  const assetId = stagedImage?.assetId || stagedReply.assetId;
  const assetCaption = stagedImage?.caption || stagedReply.assetCaption;

  return {
    score: clampScore(args.score),
    status,
    reasoning: String(args.reasoning || "Tool agent finalization").trim(),
    extractedInfo,
    nextAction,
    ...structuredFields,
    suggestedResponse: stagedReply.message,
    assetId,
    assetCaption,
    ...(Object.keys(realEstateProfilePatch).length > 0
      ? { realEstateProfilePatch }
      : {}),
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
