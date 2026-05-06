import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleIncomingMessage, startSequence } from "@/lib/services/pipeline";
import { processTextDocument } from "@/lib/ai/rag";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { resolveChatConfig } from "@/lib/ai/runtime-config";
import { POST as vapiRagToolPost } from "@/app/api/vapi/tools/rag/route";
import { POST as vapiBookToolPost } from "@/app/api/vapi/tools/book/route";
import { POST as vapiMemoryToolPost } from "@/app/api/vapi/tools/interaction-memory/route";
import { POST as vapiLeadStatusToolPost } from "@/app/api/vapi/tools/lead-status/route";
import { POST as vapiWebhookPost } from "@/app/api/webhooks/vapi/route";
import { GET as sequenceCronGet } from "@/app/api/cron/sequences/route";
import { processVapiServerMessage } from "@/lib/vapi-events";
import { getCurrentUser } from "@/lib/session";
import { hasWorkspaceRole } from "@/lib/permissions";
import { isMockValue } from "@/lib/mock-mode";
import { resolveSimulatorVapiServerSecret } from "@/lib/vapi-simulator-auth";

/**
 * Test simulation API — bypasses WhatsApp/Vapi external APIs and injects
 * events directly into the internal pipeline so you can verify the full
 * qualification→response→sequence flow without real credentials.
 *
 * POST /api/test/simulate
 *
 * Body shapes:
 *
 * 1) Simulate incoming WhatsApp message
 *    { "type": "whatsapp_message", "workspaceId", "phone", "name", "message" }
 *
 * 2) Simulate Vapi call webhook
 *    { "type": "vapi_call", "workspaceId", "callId", "event": "call_started"|"call_ended"|"call_analyzed", ... }
 *
 * 3) Run a full demo conversation (multiple messages)
 *    { "type": "demo_conversation", "workspaceId", "scenario": "qualified"|"not_interested"|"custom", "messages"?: [...] }
 *
 * 4) Run a complete simulated customer journey through WhatsApp, flow, Vapi tools, and booking
 *    { "type": "full_customer_journey", "workspaceId"?: string }
 *
 * 5) Run dedicated sequence smoke tests
 *    { "type": "sequence_smoke_test", "workspaceId"?: string, "flow"?: "send_message"|"scheduled_message"|"ai_call"|"all" }
 *
 * 6) Check pipeline status for a lead
 *    { "type": "check_status", "leadId" }
 */

type SimulationType =
  | "whatsapp_message"
  | "vapi_call"
  | "demo_conversation"
  | "full_customer_journey"
  | "sequence_smoke_test"
  | "check_status";

type SimulatorActor = {
  userId: string;
  isSuperAdmin: boolean;
};

const ADVANCED_PRODUCTION_SIMULATION_TYPES = new Set<SimulationType>([
  "full_customer_journey",
  "sequence_smoke_test",
]);

function isProduction() {
  return process.env.NODE_ENV === "production";
}

function isAdvancedProductionSimulationType(type: string): type is SimulationType {
  return ADVANCED_PRODUCTION_SIMULATION_TYPES.has(type as SimulationType);
}

function isAdvancedProductionSimulationEnabled() {
  return process.env.ENABLE_PRODUCTION_ADVANCED_SIMULATOR === "true";
}

async function requireSimulatorActor() {
  const user = await getCurrentUser();
  if (!user?.id) {
    return null;
  }

  return {
    userId: user.id,
    isSuperAdmin: Boolean((user as any).isSuperAdmin),
  } satisfies SimulatorActor;
}

async function resolveWorkspaceIdForAuthorization(body: {
  workspaceId?: string;
  leadId?: string;
}) {
  if (body.workspaceId) {
    return String(body.workspaceId);
  }

  if (body.leadId) {
    const lead = await prisma.lead.findUnique({
      where: { id: String(body.leadId) },
      select: { workspaceId: true },
    });
    return lead?.workspaceId || null;
  }

  return null;
}

async function assertSimulationAccess(
  actor: SimulatorActor,
  workspaceId: string
) {
  if (actor.isSuperAdmin) {
    return true;
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: actor.userId,
      },
    },
    select: { role: true },
  });

  return hasWorkspaceRole(membership?.role, "ADMIN");
}

async function authorizeSimulationRequest(
  actor: SimulatorActor,
  type: string,
  body: Record<string, unknown>
) {
  if (isProduction() && isAdvancedProductionSimulationType(type)) {
    if (!isAdvancedProductionSimulationEnabled()) {
      return NextResponse.json(
        {
          error:
            "Advanced simulator flows are disabled in production. Basic WhatsApp, Vapi, and status simulations remain available.",
        },
        { status: 403 }
      );
    }
  }

  const workspaceId = await resolveWorkspaceIdForAuthorization({
    workspaceId:
      typeof body.workspaceId === "string" ? String(body.workspaceId) : undefined,
    leadId: typeof body.leadId === "string" ? String(body.leadId) : undefined,
  });

  if (isProduction() && !workspaceId && type !== "check_status") {
    return NextResponse.json(
      {
        error:
          "workspaceId is required for production simulator runs so access can be verified safely.",
      },
      { status: 400 }
    );
  }

  if (workspaceId) {
    const allowed = await assertSimulationAccess(actor, workspaceId);
    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "You need admin access to the target workspace before using the protected simulator.",
        },
        { status: 403 }
      );
    }

    body.workspaceId = workspaceId;
  }

  return null;
}

export async function POST(req: NextRequest) {
  const actor = await requireSimulatorActor();
  if (!actor) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { type } = body as { type?: string };

    if (!type) {
      return NextResponse.json(
        { error: "Missing simulation type" },
        { status: 400 }
      );
    }

    const authorizationError = await authorizeSimulationRequest(
      actor,
      type,
      body as Record<string, unknown>
    );
    if (authorizationError) {
      return authorizationError;
    }

    switch (type) {
      case "whatsapp_message":
        return handleWhatsAppSimulation(body);
      case "vapi_call":
        return handleVapiSimulation(body);
      case "demo_conversation":
        return handleDemoConversation(body);
      case "full_customer_journey":
        return handleFullCustomerJourney(body);
      case "sequence_smoke_test":
        return handleSequenceSmokeTest(body);
      case "check_status":
        return handleCheckStatus(body);
      default:
        return NextResponse.json(
          { error: `Unknown simulation type: ${type}` },
          { status: 400 }
        );
    }
  } catch (error: any) {
    console.error("Simulation error:", error);
    return NextResponse.json(
      { error: error.message || "Simulation failed" },
      { status: 500 }
    );
  }
}

// ─── SIMULATE WHATSAPP INCOMING MESSAGE ──────────────────────
async function getSimulatorDeliveryReadiness(workspaceId: string) {
  const [aiConfig, waConfig] = await Promise.all([
    prisma.aIConfig.findUnique({
      where: { workspaceId },
      select: {
        provider: true,
        apiKey: true,
        model: true,
        githubModelsAccessToken: true,
        githubModelsRefreshTokenCiphertext: true,
        githubModelsTokenExpiresAt: true,
        githubModelsRefreshTokenExpiresAt: true,
      },
    }),
    prisma.whatsAppConfig.findUnique({
      where: { workspaceId },
      select: {
        isActive: true,
        accessToken: true,
        phoneNumberId: true,
      },
    }),
  ]);

  const runtimeAiConfig = aiConfig
    ? await resolveChatConfig(workspaceId, aiConfig).catch(() => null)
    : null;
  const hasAIConfig = Boolean(runtimeAiConfig?.apiKey);
  const hasWhatsAppConfig = Boolean(
    waConfig?.isActive && waConfig.accessToken && waConfig.phoneNumberId
  );
  const usingMockWhatsAppConfig = Boolean(
    waConfig &&
      (isMockValue(waConfig.accessToken) || isMockValue(waConfig.phoneNumberId))
  );

  let pipelineError: string | null = null;
  if (!hasAIConfig) {
    pipelineError =
      "No usable AI runtime was resolved. Configure the workspace provider in Settings -> AI and connect GitHub or save the matching provider key there.";
  } else if (!hasWhatsAppConfig) {
    pipelineError =
      "No active WhatsApp configuration found for this workspace.";
  } else if (isProduction() && usingMockWhatsAppConfig) {
    pipelineError =
      "This workspace is still using mock WhatsApp credentials, so production test sends cannot reach a real phone.";
  }

  return {
    hasAIConfig,
    hasWhatsAppConfig,
    usingMockWhatsAppConfig,
    pipelineError,
  };
}

async function handleWhatsAppSimulation(body: {
  workspaceId: string;
  phone: string;
  name?: string;
  message: string;
}) {
  const { workspaceId, phone, name, message } = body;

  if (!workspaceId || !phone || !message) {
    return NextResponse.json(
      { error: "Missing required fields: workspaceId, phone, message" },
      { status: 400 }
    );
  }

  // Verify workspace exists
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Upsert lead
  let lead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: { workspaceId, whatsappPhone: phone },
    },
  });

  if (!lead) {
    lead = await prisma.lead.create({
      data: {
        workspaceId,
        whatsappPhone: phone,
        whatsappName: name || "Test User",
        status: "NEW",
      },
    });
  }

  // Find or create conversation
  let conversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId: lead.id, isActive: true },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        workspaceId,
        leadId: lead.id,
        channel: "WHATSAPP",
      },
    });
  }

  // Save incoming message
  const savedMessage = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "USER",
      content: message,
      whatsappMsgId: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    },
  });

  const {
    hasAIConfig,
    hasWhatsAppConfig,
    usingMockWhatsAppConfig,
    pipelineError: readinessError,
  } = await getSimulatorDeliveryReadiness(workspaceId);
  let pipelineTriggered = false;
  let pipelineError = readinessError;

  if (hasAIConfig && !pipelineError) {
    // Trigger the AI pipeline directly
    try {
      await handleIncomingMessage({
        workspaceId,
        leadId: lead.id,
        conversationId: conversation.id,
        messageContent: message,
        contactPhone: phone,
        contactName: name || "Test User",
      });
      pipelineTriggered = true;
    } catch (e: any) {
      pipelineError = e?.message || "Pipeline trigger failed.";
      console.warn("Pipeline trigger failed:", pipelineError);
    }
  }

  // Capture post-pipeline memory state for diagnostics
  let memorySnapshot = null;
  let updatedLead = null;
  try {
    const { getLeadInteractionMemory } = await import("@/lib/lead-interaction-memory");
    const memory = await getLeadInteractionMemory({
      workspaceId,
      leadId: lead.id,
      recentMessageLimit: 5,
      oldestMessageLimit: 0,
      outboundLimit: 3,
      callLimit: 1,
      bookingLimit: 1,
      timelineLimit: 3,
    });
    memorySnapshot = {
      lastAssistantAction: memory.lastAssistantAction || null,
      durableMemorySummary: memory.durableMemory?.summary || null,
      totals: memory.totals,
      recentMessageCount: memory.recentMessages.length,
    };
    updatedLead = await prisma.lead.findUnique({
      where: { id: lead.id },
      select: { status: true, score: true, name: true },
    });
  } catch {
    // non-critical diagnostic
  }
  return NextResponse.json({
    success: true,
    simulation: "whatsapp_message",
    data: {
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      pipelineTriggered,
      hasAIConfig,
      hasWhatsAppConfig,
      usingMockWhatsAppConfig,
      pipelineError,
      deliveryNote: pipelineTriggered
        ? "Message saved and the outbound WhatsApp reply was triggered."
        : pipelineError || "Message saved, but the AI pipeline did not complete.",
      note: pipelineTriggered
        ? "Message saved and the outbound WhatsApp reply was triggered."
        : "Message saved, but no usable AI runtime was resolved for the configured provider.",
      diagnostics: {
        memorySnapshot,
        leadStateAfter: updatedLead,
        conversationContinuity: {
          isExistingLead: Boolean(lead.createdAt < savedMessage.createdAt),
          hasLastAssistantAction: Boolean(memorySnapshot?.lastAssistantAction),
          hasDurableMemory: Boolean(memorySnapshot?.durableMemorySummary),
          totalPriorMessages: memorySnapshot?.totals?.messageCount || 0,
        },
      },
    },
  });
}

// ─── SIMULATE VAPI CALL WEBHOOK ───────────────────────────────
async function handleVapiSimulation(body: {
  workspaceId: string;
  leadId?: string;
  callId?: string;
  event: "call_started" | "call_ended" | "call_analyzed";
  transcript?: string;
  summary?: string;
  sentiment?: string;
  duration?: number;
}) {
  const { workspaceId, leadId, event: callEvent } = body;
  const callId = body.callId || `sim_call_${Date.now()}`;

  if (!workspaceId) {
    return NextResponse.json(
      { error: "Missing required field: workspaceId" },
      { status: 400 }
    );
  }

  // If no existing CallLog, create one to simulate a call that was placed
  let callLog = await prisma.callLog.findFirst({
    where: { providerCallId: callId },
  });

  if (!callLog) {
    const targetLeadId =
      leadId ||
      (
        await prisma.lead.findFirst({
          where: { workspaceId },
          orderBy: { createdAt: "desc" },
        })
      )?.id;

    if (!targetLeadId) {
      return NextResponse.json(
        { error: "No leads found in workspace. Simulate a WhatsApp message first." },
        { status: 400 }
      );
    }

    callLog = await prisma.callLog.create({
      data: {
        leadId: targetLeadId,
        providerCallId: callId,
        provider: "VAPI",
        status: "INITIATED",
      },
    });
  }

  const defaultTranscript =
    body.transcript ||
    "Agent: Hi, this is a follow-up call about your inquiry. How are you today?\nCustomer: I'm doing well, thanks for calling.\nAgent: I wanted to discuss our services. Could you tell me about your needs?\nCustomer: We're looking for a solution to automate our follow-ups.\nAgent: That's exactly what we specialize in. Let me tell you about our platform.\nCustomer: That sounds interesting. Please send the next steps.\nAgent: Absolutely, I will keep the follow-up moving.";
  const outcome = body.sentiment === "Negative" ? "NOT_INTERESTED" : "INTERESTED";
  const vapiMessage =
    callEvent === "call_started"
      ? {
          type: "status-update",
          status: "in-progress",
          call: {
            id: callId,
            metadata: {
              workspaceId,
              leadId: callLog.leadId,
            },
          },
        }
      : {
          type: "end-of-call-report",
          endedReason: "completed",
          analysis: {
            summary:
              body.summary ||
              "Lead expressed interest during the simulated Vapi call and should receive the next follow-up.",
            structuredData: {
              outcome,
              booked: false,
              followUpNeeded: true,
              nextStep: "Continue follow-up after the simulated call.",
              notes: "Simulator exercised the same Vapi event processor used by production webhooks.",
            },
            successEvaluation: "pass",
          },
          call: {
            id: callId,
            endedAt: new Date().toISOString(),
            metadata: {
              workspaceId,
              leadId: callLog.leadId,
            },
          },
          artifact: {
            transcript: defaultTranscript,
            messages: [
              { role: "assistant", message: "Following up on your inquiry." },
              { role: "user", message: "Please send the next steps." },
            ],
            recording: {
              url: "https://example.com/sim-recording.mp3",
            },
          },
        };

  const processed = await processVapiServerMessage(vapiMessage);

  const updatedCallLog = await prisma.callLog.findUnique({
    where: { id: callLog.id },
    include: { lead: { select: { name: true, whatsappPhone: true, status: true } } },
  });

  return NextResponse.json({
    success: true,
    simulation: "vapi_call",
    data: {
      callLog: updatedCallLog,
      processed,
      note: `Simulated ${callEvent} event for call ${callId}`,
    },
  });
}

// ─── RUN FULL DEMO CONVERSATION ───────────────────────────────
const DEMO_SCENARIOS: Record<
  string,
  { name: string; phone: string; messages: string[] }
> = {
  qualified: {
    name: "Sarah Johnson",
    phone: "+14155550101",
    messages: [
      "Hi! I saw your ad about the follow-up system. Can you tell me more?",
      "That's interesting. We're a real estate company with about 50 agents.",
      "Our main problem is that leads come in from Zillow and we lose track of follow-ups. We probably lose 30% of deals because of it.",
      "Our budget is around $500-1000/month for a solution like this. We've been looking at a few options.",
      "Yes, I'd love to schedule a demo! My email is sarah@realtypros.com. Can we do Tuesday at 2pm?",
    ],
  },
  not_interested: {
    name: "Mike Chen",
    phone: "+14155550102",
    messages: [
      "Hey what's this about?",
      "We already have a CRM that handles follow-ups.",
      "Yeah we use HubSpot. It does everything we need.",
      "Not really interested, thanks. We're happy with what we have.",
    ],
  },
  tire_kicker: {
    name: "Alex Rivera",
    phone: "+14155550103",
    messages: [
      "How much does this cost?",
      "That's too expensive. Do you have a free version?",
      "What do I get for free? Can I just use the WhatsApp part?",
      "I'll think about it.",
    ],
  },
  warm_lead: {
    name: "Emily Park",
    phone: "+14155550104",
    messages: [
      "Hi, my friend recommended you. We run an e-commerce store.",
      "We get about 200 WhatsApp inquiries per day but can only respond to maybe 50. The rest just go unanswered.",
      "Right now we have 3 support staff but they're overwhelmed. We're growing fast.",
      "What kind of integrations do you support? We use Shopify and Klaviyo.",
    ],
  },
};

type SequenceSmokeFlow = "send_message" | "scheduled_message" | "ai_call" | "all";

type SimulationFixture = {
  workspaceId: string;
  knowledgeBaseId: string;
  documentIds: string[];
  templateIds: {
    approvedFollowUp: string;
  };
  sequenceIds: {
    defaultVoice: string;
    sendMessage: string;
    scheduledTemplate: string;
    aiCall: string;
  };
};

const SEQUENCE_SMOKE_FLOWS: Exclude<SequenceSmokeFlow, "all">[] = [
  "send_message",
  "scheduled_message",
  "ai_call",
];

async function handleDemoConversation(body: {
  workspaceId: string;
  scenario?: string;
  messages?: string[];
  name?: string;
  phone?: string;
  delayMs?: number;
}) {
  const { workspaceId, scenario = "qualified" } = body;

  if (!workspaceId) {
    return NextResponse.json(
      { error: "Missing required field: workspaceId" },
      { status: 400 }
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Use custom messages or a preset scenario
  const demo = body.messages
    ? { name: body.name || "Test Lead", phone: body.phone || "+14155550199", messages: body.messages }
    : DEMO_SCENARIOS[scenario];

  if (!demo) {
    return NextResponse.json(
      {
        error: `Unknown scenario: ${scenario}. Available: ${Object.keys(DEMO_SCENARIOS).join(", ")}`,
      },
      { status: 400 }
    );
  }

  const {
    hasAIConfig,
    hasWhatsAppConfig,
    usingMockWhatsAppConfig,
    pipelineError: readinessError,
  } = await getSimulatorDeliveryReadiness(workspaceId);

  const results: Array<{
    messageIndex: number;
    message: string;
    leadId: string;
    conversationId: string;
    messageId: string;
    pipelineTriggered: boolean;
    pipelineError: string | null;
  }> = [];

  // Upsert lead
  let lead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId,
        whatsappPhone: demo.phone,
      },
    },
  });

  if (!lead) {
    lead = await prisma.lead.create({
      data: {
        workspaceId,
        whatsappPhone: demo.phone,
        whatsappName: demo.name,
        status: "NEW",
      },
    });
  }

  // Create conversation
  let conversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId: lead.id, isActive: true },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        workspaceId,
        leadId: lead.id,
        channel: "WHATSAPP",
      },
    });
  }

  // Send each message sequentially
  for (let i = 0; i < demo.messages.length; i++) {
    const messageText = demo.messages[i];

    const savedMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "USER",
        content: messageText,
        whatsappMsgId: `sim_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 8)}`,
      },
    });

    let pipelineTriggered = false;
    let pipelineError = readinessError;

    if (hasAIConfig && !pipelineError) {
      try {
        await handleIncomingMessage({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation.id,
          messageContent: messageText,
          contactPhone: demo.phone,
          contactName: demo.name,
        });
        pipelineTriggered = true;
      } catch (e: any) {
        pipelineError = e?.message || "Pipeline trigger failed.";
        console.warn("Pipeline trigger failed:", pipelineError);
      }
    }

    results.push({
      messageIndex: i,
      message: messageText,
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      pipelineTriggered,
      pipelineError,
    });
  }

  return NextResponse.json({
    success: true,
    simulation: "demo_conversation",
    scenario: body.messages ? "custom" : scenario,
    data: {
      leadId: lead.id,
      leadName: demo.name,
      phone: demo.phone,
      conversationId: conversation.id,
      messagesProcessed: results.length,
      hasAIConfig,
      hasWhatsAppConfig,
      usingMockWhatsAppConfig,
      results,
      deliveryNote: results.every((entry) => entry.pipelineTriggered)
        ? `All ${results.length} messages saved and their outbound WhatsApp replies were triggered.`
        : results
            .map((entry) => entry.pipelineError)
            .find((value): value is string => Boolean(value)) ||
          "One or more outbound WhatsApp replies did not run.",
      note: hasAIConfig
        ? `All ${results.length} messages saved & AI pipeline triggered. The AI will process each message and respond.`
        : `Messages saved, but no usable AI runtime was resolved for the configured provider. Messages are visible in the Conversations page.`,
      nextSteps: [
        "Visit /dashboard/conversations to see the conversation",
        "Visit /dashboard/leads to see lead qualification updates",
        hasAIConfig
          ? "AI pipeline is processing messages in the background"
          : "Verify the workspace provider and the saved GitHub or provider credential in Settings -> AI, then re-run simulation",
      ],
    },
  });
}

async function handleFullCustomerJourney(body: { workspaceId?: string }) {
  const workspace = body.workspaceId
    ? await prisma.workspace.findUnique({ where: { id: body.workspaceId } })
    : await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });

  if (!workspace) {
    return NextResponse.json(
      { error: "No workspace found. Create or seed a workspace first." },
      { status: 404 }
    );
  }

  const fixture = await ensureSimulationFixture(workspace.id);

  const phone = "+14155550999";
  const name = "Jordan Miles";
  const email = "jordan.miles@example.com";

  await resetLeadState(workspace.id, phone);

  const stepOne = await handleWhatsAppSimulation({
    workspaceId: workspace.id,
    phone,
    name,
    message:
      "Hi, can you explain your visiting policy and onboarding procedure before I decide what to do next?",
  });
  const stepOneData = await stepOne.json();
  const leadId = stepOneData?.data?.leadId as string;

  const firstLeadSnapshot = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      conversations: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
        take: 1,
      },
    },
  });

  const stepTwo = await handleWhatsAppSimulation({
    workspaceId: workspace.id,
    phone,
    name,
    message: `Thanks, that helps. I'm interested, but I'd rather have someone call me tomorrow morning. My email is ${email}.`,
  });
  const stepTwoData = await stepTwo.json();

  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: { leadId },
    include: { sequence: true },
    orderBy: { startedAt: "desc" },
  });

  const callLog = await prisma.callLog.findFirst({
    where: { leadId },
    orderBy: { createdAt: "desc" },
  });

  if (!callLog) {
    return NextResponse.json(
      {
        error: "Simulation failed before the voice step. No Vapi call log was created.",
        fixture,
        leadId,
      },
      { status: 500 }
    );
  }

  const memoryResponse = await callVapiToolRoute(
    vapiMemoryToolPost,
    "/api/vapi/tools/interaction-memory",
    {
      message: {
        type: "tool-calls",
        call: {
          id: callLog.providerCallId,
          metadata: {
            workspaceId: workspace.id,
            leadId,
          },
        },
        toolCallList: [
          {
            id: "memory_tool_1",
            name: "lookupInteractionMemory",
            arguments: {
              query:
                "What WhatsApp messages and previous call context should I remember before this call?",
            },
          },
        ],
      },
    }
  );

  const ragResponse = await callVapiToolRoute(vapiRagToolPost, "/api/vapi/tools/rag", {
    message: {
      type: "tool-calls",
      call: {
        id: callLog.providerCallId,
        metadata: {
          workspaceId: workspace.id,
          leadId,
        },
      },
      toolCallList: [
        {
          id: "rag_tool_1",
          name: "lookupKnowledgeBase",
          arguments: {
            query: "What is the visiting policy and onboarding procedure?",
            labelHints: ["Policies", "Procedures"],
            maxResults: 3,
          },
        },
      ],
    },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const bookingResponse = await callVapiToolRoute(
    vapiBookToolPost,
    "/api/vapi/tools/book",
    {
      message: {
        type: "tool-calls",
        call: {
          id: callLog.providerCallId,
          metadata: {
            workspaceId: workspace.id,
            leadId,
          },
        },
        toolCallList: [
          {
            id: "book_tool_1",
            name: "bookCustomerAppointment",
            arguments: {
              preferredDate: tomorrow.toISOString().slice(0, 10),
              preferredTimeWindow: "morning",
              attendeeName: name,
              attendeeEmail: email,
              notes: "Customer prefers a short onboarding call after reviewing policies.",
            },
          },
        ],
      },
    }
  );

  const leadStatusResponse = await callVapiToolRoute(
    vapiLeadStatusToolPost,
    "/api/vapi/tools/lead-status",
    {
      message: {
        type: "tool-calls",
        call: {
          id: callLog.providerCallId,
          metadata: {
            workspaceId: workspace.id,
            leadId,
          },
        },
        toolCallList: [
          {
            id: "lead_status_tool_1",
            name: "updateLeadStatus",
            arguments: {
              status: "INTERESTED",
              note:
                "Customer requested a voice follow-up and provided booking details during the simulated journey.",
              confidence: 0.9,
            },
          },
        ],
      },
    }
  );

  const webhookResponse = await callVapiToolRoute(
    vapiWebhookPost,
    "/api/webhooks/vapi",
    {
      message: {
        type: "end-of-call-report",
        endedReason: "completed",
        analysis: {
          summary:
            "Customer asked about policies, confirmed interest, and accepted a booked onboarding call.",
          structuredData: {
            outcome: "BOOKED",
            booked: true,
            followUpNeeded: false,
            attendeeName: name,
            attendeeEmail: email,
            preferredDate: tomorrow.toISOString().slice(0, 10),
            preferredTimeWindow: "morning",
            notes: "Booked through the Vapi booking tool during simulation.",
            labelUsed: "Policies",
          },
          successEvaluation: "pass",
        },
        call: {
          id: callLog.providerCallId,
          endedAt: new Date().toISOString(),
          metadata: {
            workspaceId: workspace.id,
            leadId,
          },
        },
        artifact: {
          transcript:
            "Assistant: I checked the policy details for you. Customer: Great, let's book tomorrow morning. Assistant: Done.",
          messages: [
            { role: "assistant", message: "I checked the policy details for you." },
            { role: "user", message: "Great, let's book tomorrow morning." },
          ],
          recording: {
            url: "https://mock.local/recordings/sim-call.mp3",
          },
        },
      },
    }
  );

  const finalLead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      conversations: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
        take: 1,
      },
      bookings: {
        orderBy: { createdAt: "desc" },
      },
      callLogs: {
        orderBy: { createdAt: "desc" },
      },
      crmSyncLogs: {
        orderBy: { createdAt: "desc" },
      },
      sequenceEnrollments: {
        include: { sequence: { select: { name: true } } },
        orderBy: { startedAt: "desc" },
      },
    },
  });

  return NextResponse.json({
    success: true,
    simulation: "full_customer_journey",
    data: {
      workspaceId: workspace.id,
      fixture,
      lead: {
        id: finalLead?.id,
        name: finalLead?.name || finalLead?.whatsappName,
        status: finalLead?.status,
        score: finalLead?.score,
        email: finalLead?.email,
      },
      chatPhase: {
        firstInteraction: stepOneData,
        secondInteraction: stepTwoData,
        firstAssistantReply:
          firstLeadSnapshot?.conversations[0]?.messages.find(
            (message) => message.role === "ASSISTANT"
          )?.content || null,
      },
      flowPhase: {
        enrollment: enrollment
          ? {
              id: enrollment.id,
              sequenceName: enrollment.sequence.name,
              status: enrollment.status,
            }
          : null,
      },
      toolCalling: {
        memory: memoryResponse,
        rag: ragResponse,
        leadStatus: leadStatusResponse,
        booking: bookingResponse,
        webhook: webhookResponse,
      },
      booking: finalLead?.bookings[0] || null,
      callLog: finalLead?.callLogs[0] || null,
      crmSync: finalLead?.crmSyncLogs[0] || null,
      conversation:
        finalLead?.conversations[0]?.messages.map((message) => ({
          role: message.role,
          content: message.content,
        })) || [],
    },
  });
}

async function ensureSimulationFixture(workspaceId: string) {
  await prisma.whatsAppConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
    update: {
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
  });

  await prisma.vapiConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Simulation Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      modelProvider: "openai",
      modelName: "gpt-4o",
      voiceProvider: "vapi",
      voiceId: "Elliot",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-3",
      language: "en",
      firstMessage: "Hi, I'm following up on your WhatsApp questions.",
      systemPrompt:
        "You are a careful voice agent. Use the knowledge base tool for factual questions and the booking tool when the customer agrees to book.",
      customKeywords: ["LeadFlow", "policy", "onboarding"],
      customKeyterms: ["visiting policy", "onboarding procedure"],
      isActive: true,
    },
    update: {
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Simulation Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      modelProvider: "openai",
      modelName: "gpt-4o",
      voiceProvider: "vapi",
      voiceId: "Elliot",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-3",
      language: "en",
      firstMessage: "Hi, I'm following up on your WhatsApp questions.",
      systemPrompt:
        "You are a careful voice agent. Use the knowledge base tool for factual questions and the booking tool when the customer agrees to book.",
      customKeywords: ["LeadFlow", "policy", "onboarding"],
      customKeyterms: ["visiting policy", "onboarding procedure"],
      isActive: true,
      assistantSyncError: null,
      assistantLastSyncedAt: new Date(),
    },
  });

  await prisma.aIConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
      chatSystemPrompt: null,
      followUpPrompt: null,
    },
    update: {
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
      chatSystemPrompt: null,
      followUpPrompt: null,
    },
  });

  await prisma.calendarConfig.upsert({
    where: {
      workspaceId_provider: {
        workspaceId,
        provider: "GOOGLE",
      },
    },
    create: {
      workspaceId,
      provider: "GOOGLE",
      accessToken: "mock_calendar",
      refreshToken: "mock_calendar_refresh",
      calendarId: "mock_calendar_id",
      isActive: true,
    },
    update: {
      accessToken: "mock_calendar",
      refreshToken: "mock_calendar_refresh",
      calendarId: "mock_calendar_id",
      isActive: true,
    },
  });

  await prisma.crmConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "HUBSPOT",
      apiKey: "mock_crm",
      isActive: true,
      syncOnQualify: true,
      syncOnBooked: true,
      minScoreToSync: 50,
    },
    update: {
      provider: "HUBSPOT",
      apiKey: "mock_crm",
      isActive: true,
      syncOnQualify: true,
      syncOnBooked: true,
      minScoreToSync: 50,
    },
  });

  const kb =
    (await prisma.knowledgeBase.findFirst({
      where: { workspaceId, name: "Simulation Knowledge Base" },
    })) ||
    (await prisma.knowledgeBase.create({
      data: {
        workspaceId,
        name: "Simulation Knowledge Base",
        description: "Structured simulation documents for WhatsApp and Vapi testing.",
      },
    }));

  const embeddingConfig = await resolveEmbeddingConfig(workspaceId);
  const documents = [
    {
      title: "Visiting Policy",
      label: "Policies",
      guide:
        "Use this to answer visiting policy, access policy, and guest-entry questions.",
      content:
        "Visitors are welcome Monday to Saturday from 9 AM to 6 PM by prior confirmation. Every visit must be confirmed in advance and the team shares onboarding instructions before arrival. Pricing questions should be handled separately using the Pricing label.",
    },
    {
      title: "Pricing Guide",
      label: "Pricing",
      guide: "Use this to answer pricing, package, and plan questions.",
      content:
        "Starter plans begin at 499 USD per month for light follow-up volume. Higher tiers include more workflows, more WhatsApp throughput, and deeper CRM sync options.",
    },
    {
      title: "Onboarding Procedure",
      label: "Procedures",
      guide:
        "Use this to answer onboarding steps, setup process, and booking-prep questions.",
      content:
        "Onboarding begins with a discovery call, then WhatsApp setup, knowledge-base labeling, Vapi assistant setup, and CRM mapping. Most setups are ready for internal testing within two business days.",
    },
  ];

  const readyDocuments: string[] = [];
  for (const doc of documents) {
    const existing =
      (await prisma.knowledgeDocument.findFirst({
        where: {
          knowledgeBaseId: kb.id,
          title: doc.title,
        },
      })) ||
      (await prisma.knowledgeDocument.create({
        data: {
          knowledgeBaseId: kb.id,
          title: doc.title,
          label: doc.label,
          guide: doc.guide,
          sourceType: "TEXT",
          content: doc.content,
          status: "PROCESSING",
        },
      }));

    await processTextDocument(existing.id, doc.content, embeddingConfig, {
        title: doc.title,
        label: doc.label,
        guide: doc.guide,
      sourceType: "TEXT",
    });

    readyDocuments.push(existing.id);
  }

  const approvedTemplate = await ensureSimulationTemplate(workspaceId);
  const sequenceIds = await ensureSimulationSequences(
    workspaceId,
    approvedTemplate.id,
    approvedTemplate.displayName
  );

  return {
    workspaceId,
    knowledgeBaseId: kb.id,
    documentIds: readyDocuments,
    templateIds: {
      approvedFollowUp: approvedTemplate.id,
    },
    sequenceIds,
  };
}

async function ensureSimulationTemplate(workspaceId: string) {
  const templateName = "simulation_followup_reengagement";
  const existing = await prisma.whatsAppTemplate.findFirst({
    where: { workspaceId, name: templateName },
  });

  if (existing) {
    return prisma.whatsAppTemplate.update({
      where: { id: existing.id },
      data: {
        displayName: "Simulation Re-engagement Template",
        category: "MARKETING",
        language: "en",
        bodyText:
          "Hi {{first_name}}, this is {{business_name}}. {{follow_up_message}}",
        variables: [
          {
            name: "first_name",
            description: "Lead's first name",
            example: "Jordan",
          },
          {
            name: "business_name",
            description: "Business name",
            example: "Simulation Workspace",
          },
          {
            name: "follow_up_message",
            description: "Context-aware re-engagement message",
            example:
              "We wanted to check back in after your earlier questions and offer the next step when you're ready.",
          },
        ],
        status: "APPROVED",
        rejectionReason: null,
      },
    });
  }

  return prisma.whatsAppTemplate.create({
    data: {
      workspaceId,
      name: templateName,
      displayName: "Simulation Re-engagement Template",
      category: "MARKETING",
      language: "en",
      bodyText:
        "Hi {{first_name}}, this is {{business_name}}. {{follow_up_message}}",
      variables: [
        {
          name: "first_name",
          description: "Lead's first name",
          example: "Jordan",
        },
        {
          name: "business_name",
          description: "Business name",
          example: "Simulation Workspace",
        },
        {
          name: "follow_up_message",
          description: "Context-aware re-engagement message",
          example:
            "We wanted to check back in after your earlier questions and offer the next step when you're ready.",
        },
      ],
      status: "APPROVED",
    },
  });
}

async function ensureSimulationSequences(
  workspaceId: string,
  approvedTemplateId: string,
  approvedTemplateName: string
) {
  type SimulationSequenceNode = {
    nodeId: string;
    type:
      | "TRIGGER"
      | "WAIT"
      | "SEND_MESSAGE"
      | "SCHEDULED_MESSAGE"
      | "AI_CALL"
      | "END";
    config: Record<string, unknown>;
    position: { x: number; y: number };
    order: number;
  };

  type SimulationSequenceSeed = {
    key: keyof SimulationFixture["sequenceIds"];
    name: string;
    description: string;
    isDefault: boolean;
    flowData: Record<string, unknown>;
    nodes: SimulationSequenceNode[];
  };

  await prisma.sequence.updateMany({
    where: { workspaceId, isDefault: true },
    data: { isDefault: false },
  });

  const definitions: SimulationSequenceSeed[] = [
    {
      key: "defaultVoice" as const,
      name: "Simulation Default Voice Flow",
      description:
        "Simulation-only default flow that sends a follow-up and then places a Vapi call.",
      isDefault: true,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "send_follow_up",
            type: "sendMessage",
            data: {
              label: "Send follow-up",
              message:
                "Just checking in after your policy questions. I can also have our AI assistant call you to walk through the next step.",
            },
          },
          { id: "voice_call", type: "aiCall", data: { label: "AI call" } },
        ],
        edges: [
          { id: "trigger-send", source: "trigger", target: "send_follow_up" },
          {
            id: "send-call",
            source: "send_follow_up",
            target: "voice_call",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "send_follow_up",
          type: "SEND_MESSAGE",
          config: {
            message:
              "Just checking in after your policy questions. I can also have our AI assistant call you to walk through the next step.",
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
        {
          nodeId: "voice_call",
          type: "AI_CALL",
          config: {},
          position: { x: 440, y: 0 },
          order: 2,
        },
      ],
    },
    {
      key: "sendMessage" as const,
      name: "Simulation Send Message Flow",
      description:
        "Smoke test flow for a direct sequence follow-up message send.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "send_message",
            type: "sendMessage",
            data: {
              label: "Send message",
              message:
                "Thanks again for reaching out. This is a simulation follow-up to verify the direct sequence send path.",
            },
          },
        ],
        edges: [
          {
            id: "trigger-send",
            source: "trigger",
            target: "send_message",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "send_message",
          type: "SEND_MESSAGE",
          config: {
            message:
              "Thanks again for reaching out. This is a simulation follow-up to verify the direct sequence send path.",
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
      ],
    },
    {
      key: "scheduledTemplate" as const,
      name: "Simulation Scheduled Template Flow",
      description:
        "Smoke test flow for a scheduled WhatsApp template message sent by cron.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "scheduled_message",
            type: "scheduledMessage",
            data: {
              label: "Scheduled template",
              days: 1,
              time: "11:00",
              message:
                "Fallback scheduled message for smoke testing the cron path.",
              templateId: approvedTemplateId,
              templateStatus: "APPROVED",
              templateDisplayName: approvedTemplateName,
            },
          },
          { id: "end", type: "end", data: { label: "End" } },
        ],
        edges: [
          {
            id: "trigger-scheduled",
            source: "trigger",
            target: "scheduled_message",
          },
          {
            id: "scheduled-end",
            source: "scheduled_message",
            target: "end",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "scheduled_message",
          type: "SCHEDULED_MESSAGE",
          config: {
            days: 1,
            time: "11:00",
            message:
              "Fallback scheduled message for smoke testing the cron path.",
            templateId: approvedTemplateId,
            templateName: approvedTemplateName,
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
        {
          nodeId: "end",
          type: "END",
          config: {},
          position: { x: 440, y: 0 },
          order: 2,
        },
      ],
    },
    {
      key: "aiCall" as const,
      name: "Simulation AI Call Flow",
      description:
        "Smoke test flow for a sequence that directly triggers the Vapi calling layer.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          { id: "voice_call", type: "aiCall", data: { label: "AI call" } },
        ],
        edges: [
          { id: "trigger-call", source: "trigger", target: "voice_call" },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "voice_call",
          type: "AI_CALL",
          config: {},
          position: { x: 220, y: 0 },
          order: 1,
        },
      ],
    },
  ];

  const sequenceIds: SimulationFixture["sequenceIds"] = {
    defaultVoice: "",
    sendMessage: "",
    scheduledTemplate: "",
    aiCall: "",
  };

  for (const definition of definitions) {
    sequenceIds[definition.key] = await recreateSimulationSequence({
      workspaceId,
      name: definition.name,
      description: definition.description,
      isDefault: definition.isDefault,
      flowData: definition.flowData,
      nodes: definition.nodes,
    });
  }

  return sequenceIds;
}

async function recreateSimulationSequence(params: {
  workspaceId: string;
  name: string;
  description: string;
  isDefault: boolean;
  flowData: Record<string, unknown>;
  nodes: Array<{
    nodeId: string;
    type: "TRIGGER" | "WAIT" | "SEND_MESSAGE" | "SCHEDULED_MESSAGE" | "AI_CALL" | "END";
    config: Record<string, unknown>;
    position: { x: number; y: number };
    order: number;
  }>;
}) {
  const existing = await prisma.sequence.findFirst({
    where: { workspaceId: params.workspaceId, name: params.name },
  });

  if (existing) {
    await prisma.sequenceEnrollment.deleteMany({
      where: { sequenceId: existing.id },
    });
    await prisma.sequenceNode.deleteMany({ where: { sequenceId: existing.id } });
    await prisma.sequence.delete({ where: { id: existing.id } });
  }

  const sequence = await prisma.sequence.create({
    data: {
      workspaceId: params.workspaceId,
      name: params.name,
      description: params.description,
      isActive: true,
      isDefault: params.isDefault,
      flowData: params.flowData as any,
    },
  });

  for (const node of params.nodes) {
    await prisma.sequenceNode.create({
      data: {
        sequenceId: sequence.id,
        nodeId: node.nodeId,
        type: node.type,
        config: node.config as any,
        position: node.position,
        order: node.order,
      },
    });
  }

  return sequence.id;
}

async function resetLeadState(workspaceId: string, phone: string) {
  const existingLead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId,
        whatsappPhone: phone,
      },
    },
  });

  if (!existingLead) {
    return;
  }

  await prisma.leadTimelineEvent.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.outboundMessage.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.leadMemory.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.leadAutomationState.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.automationJob.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.crmSyncLog.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.booking.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.callLog.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.sequenceEnrollment.deleteMany({ where: { leadId: existingLead.id } });

  const conversations = await prisma.conversation.findMany({
    where: { leadId: existingLead.id },
    select: { id: true },
  });

  for (const conversation of conversations) {
    await prisma.message.deleteMany({ where: { conversationId: conversation.id } });
  }

  await prisma.conversation.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.lead.delete({ where: { id: existingLead.id } });
}

async function callVapiToolRoute(
  handler: (req: NextRequest) => Promise<NextResponse>,
  path: string,
  body: Record<string, unknown>
) {
  const vapiServerSecret = resolveSimulatorVapiServerSecret();
  const request = new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${vapiServerSecret}`,
    },
    body: JSON.stringify(body),
  });

  const response = await handler(request);
  const data = await response.json();
  return {
    status: response.status,
    data,
  };
}

async function handleSequenceSmokeTest(body: {
  workspaceId?: string;
  flow?: SequenceSmokeFlow;
}) {
  const workspace = body.workspaceId
    ? await prisma.workspace.findUnique({ where: { id: body.workspaceId } })
    : await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });

  if (!workspace) {
    return NextResponse.json(
      { error: "No workspace found. Create or seed a workspace first." },
      { status: 404 }
    );
  }

  const fixture = await ensureSimulationFixture(workspace.id);
  const requestedFlow = body.flow || "all";
  if (
    requestedFlow !== "all" &&
    !SEQUENCE_SMOKE_FLOWS.includes(
      requestedFlow as Exclude<SequenceSmokeFlow, "all">
    )
  ) {
    return NextResponse.json(
      {
        error: `Unknown sequence smoke flow: ${requestedFlow}. Available: ${SEQUENCE_SMOKE_FLOWS.join(", ")}, all`,
      },
      { status: 400 }
    );
  }
  const flows =
    requestedFlow === "all"
      ? SEQUENCE_SMOKE_FLOWS
      : [requestedFlow as Exclude<SequenceSmokeFlow, "all">];

  const results = [];
  for (const flow of flows) {
    results.push(
      await runSequenceSmokeFlow({
        workspaceId: workspace.id,
        fixture,
        flow,
      })
    );
  }

  return NextResponse.json({
    success: true,
    simulation: "sequence_smoke_test",
    data: {
      workspaceId: workspace.id,
      fixture,
      requestedFlow,
      flows: results,
    },
  });
}

async function runSequenceSmokeFlow(params: {
  workspaceId: string;
  fixture: SimulationFixture;
  flow: Exclude<SequenceSmokeFlow, "all">;
}) {
  const leadConfigs = {
    send_message: {
      phone: "+14155551001",
      name: "Taylor Brooks",
      email: "taylor.brooks@example.com",
      company: "Smoke Test Realty",
      initialMessage:
        "Hi, I wanted to understand your process before deciding on next steps.",
      hoursSinceInbound: 2,
      sequenceId: params.fixture.sequenceIds.sendMessage,
    },
    scheduled_message: {
      phone: "+14155551002",
      name: "Morgan Lee",
      email: "morgan.lee@example.com",
      company: "Timed Outreach Co",
      initialMessage:
        "We reviewed your information yesterday and may want to reconnect later.",
      hoursSinceInbound: 30,
      sequenceId: params.fixture.sequenceIds.scheduledTemplate,
    },
    ai_call: {
      phone: "+14155551003",
      name: "Jordan Patel",
      email: "jordan.patel@example.com",
      company: "Voice Follow-up Labs",
      initialMessage:
        "I'd prefer someone call me to walk through how this works.",
      hoursSinceInbound: 1,
      sequenceId: params.fixture.sequenceIds.aiCall,
    },
  } as const;

  const config = leadConfigs[params.flow];
  await resetLeadState(params.workspaceId, config.phone);

  const inboundAt = new Date(
    Date.now() - config.hoursSinceInbound * 60 * 60 * 1000
  );

  const lead = await prisma.lead.create({
    data: {
      workspaceId: params.workspaceId,
      whatsappPhone: config.phone,
      whatsappName: config.name,
      name: config.name,
      email: config.email,
      company: config.company,
      status: "NEW",
    },
  });

  const conversation = await prisma.conversation.create({
    data: {
      workspaceId: params.workspaceId,
      leadId: lead.id,
      channel: "WHATSAPP",
    },
  });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "USER",
      content: config.initialMessage,
      whatsappMsgId: `sim_in_${params.flow}_${Date.now()}`,
      createdAt: inboundAt,
    },
  });

  const enrollment = await prisma.sequenceEnrollment.create({
    data: {
      sequenceId: config.sequenceId,
      leadId: lead.id,
      status: "ACTIVE",
      startedAt: inboundAt,
    },
  });

  await startSequence({
    workspaceId: params.workspaceId,
    sequenceId: config.sequenceId,
    enrollmentId: enrollment.id,
  });

  let cronResult: { status: number; data: any } | null = null;
  let webhookResult: { status: number; data: any } | null = null;

  if (params.flow === "scheduled_message") {
    const scheduledEnrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollment.id },
    });
    const metadata = (scheduledEnrollment?.metadata || {}) as Record<string, any>;
    if (!metadata.scheduledNodeId || !metadata.executeAt) {
      throw new Error(
        "Scheduled smoke test did not stage the enrollment for cron processing."
      );
    }

    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        metadata: {
          ...metadata,
          executeAt: new Date(Date.now() - 60_000).toISOString(),
        },
      },
    });

    cronResult = await runSequenceCronSimulation();
  }

  if (params.flow === "ai_call") {
    const callLog = await prisma.callLog.findFirst({
      where: { leadId: lead.id },
      orderBy: { createdAt: "desc" },
    });

    if (!callLog) {
      throw new Error("AI call smoke test did not create a call log.");
    }
    const aiCallEnrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollment.id },
    });
    const aiCallMetadata = (aiCallEnrollment?.metadata || {}) as Record<string, any>;
    if (
      aiCallMetadata.aiCall?.providerCallId !== callLog.providerCallId ||
      !aiCallMetadata.aiCall?.callLogId
    ) {
      throw new Error(
        "AI call smoke test did not persist the Vapi call details on the sequence enrollment."
      );
    }

    webhookResult = await callVapiToolRoute(
      vapiWebhookPost,
      "/api/webhooks/vapi",
      {
        message: {
          type: "end-of-call-report",
          endedReason: "completed",
          analysis: {
            summary:
              "Lead confirmed interest in a call-based walkthrough and the follow-up was handled successfully.",
            structuredData: {
              outcome: "INTERESTED",
              booked: false,
              followUpNeeded: true,
              attendeeName: config.name,
              attendeeEmail: config.email,
              notes:
                "Sequence AI-call smoke test completed and handed back to follow-up.",
            },
            successEvaluation: "pass",
          },
          call: {
            id: callLog.providerCallId,
            endedAt: new Date().toISOString(),
            metadata: {
              workspaceId: params.workspaceId,
              leadId: lead.id,
            },
          },
          artifact: {
            transcript:
              "Assistant: Following up on your inquiry. Customer: A call overview would be helpful. Assistant: Great, I will keep the next step moving.",
            messages: [
              {
                role: "assistant",
                message: "Following up on your inquiry.",
              },
              {
                role: "user",
                message: "A call overview would be helpful.",
              },
            ],
          },
        },
      }
    );
  }

  return {
    flow: params.flow,
    leadId: lead.id,
    conversationId: conversation.id,
    enrollmentId: enrollment.id,
    sequenceId: config.sequenceId,
    cronResult,
    webhookResult,
    snapshot: await buildLeadInspectionData(lead.id),
  };
}

async function runSequenceCronSimulation() {
  const cronSecret = process.env.CRON_SECRET || "mock_cron_secret";
  if (!process.env.CRON_SECRET) {
    process.env.CRON_SECRET = cronSecret;
  }

  const request = new NextRequest("http://localhost:3000/api/cron/sequences", {
    method: "GET",
    headers: {
      authorization: `Bearer ${cronSecret}`,
    },
  });

  const response = await sequenceCronGet(request);
  const data = await response.json();

  return {
    status: response.status,
    data,
  };
}

async function buildLeadInspectionData(leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      conversations: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 50,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      callLogs: { orderBy: { createdAt: "desc" }, take: 5 },
      bookings: { orderBy: { createdAt: "desc" }, take: 5 },
      sequenceEnrollments: {
        include: { sequence: { select: { name: true } } },
        orderBy: { startedAt: "desc" },
        take: 5,
      },
    },
  });

  if (!lead) {
    return null;
  }

  const [automationState, memory, timeline, outboundMessages, automationJobs] =
    await Promise.all([
      prisma.leadAutomationState.findUnique({
        where: { leadId: lead.id },
      }),
      prisma.leadMemory.findUnique({
        where: { leadId: lead.id },
      }),
      prisma.leadTimelineEvent.findMany({
        where: { leadId: lead.id },
        orderBy: { occurredAt: "desc" },
        take: 12,
      }),
      prisma.outboundMessage.findMany({
        where: { leadId: lead.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.automationJob.findMany({
        where: { leadId: lead.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

  const externalIds = [
    ...lead.callLogs.map((call) => call.providerCallId),
    ...outboundMessages
      .map((message) => message.externalMessageId)
      .filter((value): value is string => Boolean(value)),
  ];

  const providerEvents = await prisma.providerEvent.findMany({
    where: externalIds.length
      ? {
          OR: [
            { externalEventId: { in: externalIds } },
            { workspaceId: lead.workspaceId },
          ],
        }
      : { workspaceId: lead.workspaceId },
    orderBy: { receivedAt: "desc" },
    take: 10,
  });

  return {
    lead: {
      id: lead.id,
      workspaceId: lead.workspaceId,
      name: lead.name || lead.whatsappName,
      phone: lead.whatsappPhone,
      email: lead.email,
      company: lead.company,
      status: lead.status,
      score: lead.score,
      metadata: lead.metadata,
    },
    conversation: lead.conversations[0]
      ? {
          id: lead.conversations[0].id,
          messageCount: lead.conversations[0].messages.length,
          messages: lead.conversations[0].messages.map((message) => ({
            role: message.role,
            content: message.content,
            createdAt: message.createdAt,
            metadata: message.metadata,
          })),
        }
      : null,
    calls: lead.callLogs.map((call) => ({
      id: call.id,
      providerCallId: call.providerCallId,
      status: call.status,
      duration: call.duration,
      outcome: call.outcome,
      summary: call.summary,
      createdAt: call.createdAt,
      endedAt: call.endedAt,
    })),
    bookings: lead.bookings,
    sequences: lead.sequenceEnrollments.map((enrollment) => ({
      sequenceId: enrollment.sequenceId,
      sequenceName: enrollment.sequence.name,
      status: enrollment.status,
      currentNodeId: enrollment.currentNodeId,
      startedAt: enrollment.startedAt,
      completedAt: enrollment.completedAt,
      metadata: enrollment.metadata,
    })),
    automationState,
    memory,
    outboundMessages,
    timeline,
    automationJobs,
    providerEvents,
  };
}

async function buildWorkspaceInspectionData(workspaceId: string) {
  const [
    leadCount,
    conversationCount,
    messageCount,
    callCount,
    outboundMessageCount,
    handoffCount,
    recentLeads,
    recentJobs,
    recentProviderEvents,
  ] = await Promise.all([
    prisma.lead.count({ where: { workspaceId } }),
    prisma.conversation.count({ where: { workspaceId } }),
    prisma.message.count({
      where: { conversation: { workspaceId } },
    }),
    prisma.callLog.count({ where: { lead: { workspaceId } } }),
    prisma.outboundMessage.count({ where: { workspaceId } }),
    prisma.leadAutomationState.count({
      where: { workspaceId, status: "HANDOFF_REQUIRED" },
    }),
    prisma.lead.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        whatsappName: true,
        whatsappPhone: true,
        status: true,
        score: true,
        updatedAt: true,
      },
    }),
    prisma.automationJob.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.providerEvent.findMany({
      where: { workspaceId },
      orderBy: { receivedAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    summary: {
      leadCount,
      conversationCount,
      messageCount,
      callCount,
      outboundMessageCount,
      handoffCount,
    },
    recentLeads,
    recentJobs,
    recentProviderEvents,
  };
}

// ─── CHECK PIPELINE STATUS ────────────────────────────────────
async function handleCheckStatus(body: { leadId?: string; workspaceId?: string }) {
  const { leadId, workspaceId } = body;

  if (!leadId && !workspaceId) {
    return NextResponse.json(
      { error: "Provide either leadId or workspaceId" },
      { status: 400 }
    );
  }

  if (leadId) {
    const data = await buildLeadInspectionData(leadId);
    if (!data) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data,
    });
  }

  return NextResponse.json({
    success: true,
    data: await buildWorkspaceInspectionData(workspaceId!),
  });
}
