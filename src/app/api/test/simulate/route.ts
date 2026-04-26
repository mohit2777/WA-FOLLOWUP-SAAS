import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/services/pipeline";
import { processTextDocument } from "@/lib/ai/rag";
import { resolveEmbeddingApiKey } from "@/lib/ai/embeddings";
import { POST as vapiRagToolPost } from "@/app/api/vapi/tools/rag/route";
import { POST as vapiBookToolPost } from "@/app/api/vapi/tools/book/route";
import { POST as vapiWebhookPost } from "@/app/api/webhooks/vapi/route";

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
 * 5) Check pipeline status for a lead
 *    { "type": "check_status", "leadId" }
 */

// Only allow in development
function isDev() {
  return process.env.NODE_ENV !== "production";
}

export async function POST(req: NextRequest) {
  if (!isDev()) {
    return NextResponse.json(
      { error: "Test endpoints are disabled in production" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { type } = body;

    switch (type) {
      case "whatsapp_message":
        return handleWhatsAppSimulation(body);
      case "vapi_call":
        return handleVapiSimulation(body);
      case "demo_conversation":
        return handleDemoConversation(body);
      case "full_customer_journey":
        return handleFullCustomerJourney(body);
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

  // Check if AI config exists (needed for qualification)
  const aiConfig = await prisma.aIConfig.findUnique({
    where: { workspaceId },
  });

  const hasAIConfig = !!aiConfig?.apiKey && !aiConfig.apiKey.includes("PLACEHOLDER");
  let pipelineTriggered = false;

  if (hasAIConfig) {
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
      console.warn("Pipeline trigger failed:", e.message);
    }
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
      note: hasAIConfig
        ? "Message saved & AI pipeline triggered. The AI will qualify the lead and send a response."
        : "Message saved but NO AI config found. Configure an LLM provider in Settings → AI / LLM to enable auto-qualification.",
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

  // Process based on event type
  switch (callEvent) {
    case "call_started":
      await prisma.callLog.update({
        where: { id: callLog.id },
        data: { status: "IN_PROGRESS" },
      });
      break;

    case "call_ended":
      await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          status: "COMPLETED",
          endedAt: new Date(),
          duration: body.duration || 120,
          transcript:
            body.transcript ||
            "Agent: Hi, this is a follow-up call about your inquiry. How are you today?\nCustomer: I'm doing well, thanks for calling.\nAgent: I wanted to discuss our services. Could you tell me about your needs?\nCustomer: We're looking for a solution to automate our follow-ups.\nAgent: That's exactly what we specialize in. Let me tell you about our platform...\nCustomer: That sounds interesting. Can we schedule a demo?\nAgent: Absolutely! I'll send you a booking link right after this call.",
          recordingUrl: "https://example.com/sim-recording.mp3",
        },
      });
      break;

    case "call_analyzed":
      await prisma.callLog.update({
        where: { id: callLog.id },
        data: {
          summary:
            body.summary ||
            "Lead expressed strong interest in the follow-up automation platform. They are looking for WhatsApp-based lead qualification. Agreed to schedule a demo call.",
          outcome: (body.sentiment === "Negative"
            ? "NOT_INTERESTED"
            : "INTERESTED") as any,
        },
      });

      // Update lead status
      if (callLog.leadId) {
        await prisma.lead.update({
          where: { id: callLog.leadId },
          data: {
            status:
              body.sentiment === "Negative" ? "NOT_INTERESTED" : "INTERESTED",
          },
        });
      }
      break;
  }

  const updatedCallLog = await prisma.callLog.findUnique({
    where: { id: callLog.id },
    include: { lead: { select: { name: true, whatsappPhone: true, status: true } } },
  });

  return NextResponse.json({
    success: true,
    simulation: "vapi_call",
    data: {
      callLog: updatedCallLog,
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

  const aiConfig = await prisma.aIConfig.findUnique({
    where: { workspaceId },
  });

  const results: Array<{
    messageIndex: number;
    message: string;
    leadId: string;
    conversationId: string;
    messageId: string;
    pipelineTriggered: boolean;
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

    if (aiConfig?.apiKey && !aiConfig.apiKey.includes("PLACEHOLDER")) {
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
        console.warn("Pipeline trigger failed:", e.message);
      }
    }

    results.push({
      messageIndex: i,
      message: messageText,
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      pipelineTriggered,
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
      hasAIConfig: !!aiConfig?.apiKey,
      results,
      note: aiConfig?.apiKey
        ? `All ${results.length} messages saved & AI pipeline triggered. The AI will process each message and respond.`
        : `Messages saved but NO AI config found. Configure an LLM provider in Settings → AI / LLM to enable auto-qualification. Messages are visible in the Conversations page.`,
      nextSteps: [
        "Visit /dashboard/conversations to see the conversation",
        "Visit /dashboard/leads to see lead qualification updates",
        aiConfig?.apiKey
          ? "AI pipeline is processing messages in the background"
          : "Configure AI settings first, then re-run simulation",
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
        rag: ragResponse,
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
      qualificationCriteria: {
        budget: true,
        timeline: true,
        fit: true,
      },
    },
    update: {
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
      chatSystemPrompt: null,
      followUpPrompt: null,
      qualificationCriteria: {
        budget: true,
        timeline: true,
        fit: true,
      },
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

  const embeddingApiKey = await resolveEmbeddingApiKey(workspaceId);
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

    await processTextDocument(existing.id, doc.content, embeddingApiKey, {
      title: doc.title,
      label: doc.label,
      guide: doc.guide,
      sourceType: "TEXT",
    });

    readyDocuments.push(existing.id);
  }

  await ensureSimulationSequence(workspaceId);

  return {
    workspaceId,
    knowledgeBaseId: kb.id,
    documentIds: readyDocuments,
  };
}

async function ensureSimulationSequence(workspaceId: string) {
  const sequenceName = "Simulation Voice Booking Flow";
  await prisma.sequence.updateMany({
    where: { workspaceId, isDefault: true },
    data: { isDefault: false },
  });

  const existing = await prisma.sequence.findFirst({
    where: { workspaceId, name: sequenceName },
  });

  if (existing) {
    await prisma.sequenceNode.deleteMany({ where: { sequenceId: existing.id } });
    await prisma.sequence.delete({ where: { id: existing.id } });
  }

  const flowData = {
    nodes: [
      { id: "trigger", type: "TRIGGER" },
      { id: "send_follow_up", type: "SEND_MESSAGE" },
      { id: "voice_call", type: "AI_CALL" },
      { id: "end", type: "END" },
    ],
    edges: [
      { source: "trigger", target: "send_follow_up" },
      { source: "send_follow_up", target: "voice_call" },
      { source: "voice_call", target: "end" },
    ],
  };

  const sequence = await prisma.sequence.create({
    data: {
      workspaceId,
      name: sequenceName,
      description: "Simulation-only flow that sends a follow-up and then places a Vapi call.",
      isActive: true,
      isDefault: true,
      flowData,
    },
  });

  const nodes = [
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
    {
      nodeId: "end",
      type: "END",
      config: {},
      position: { x: 660, y: 0 },
      order: 3,
    },
  ] as const;

  for (const node of nodes) {
    await prisma.sequenceNode.create({
      data: {
        sequenceId: sequence.id,
        nodeId: node.nodeId,
        type: node.type,
        config: node.config,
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
  const request = new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.VAPI_SERVER_SECRET || "mock_vapi_secret"}`,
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
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        lead: {
          id: lead.id,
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
              messages: lead.conversations[0].messages.map((m) => ({
                role: m.role,
                content: m.content,
                createdAt: m.createdAt,
              })),
            }
          : null,
        calls: lead.callLogs.map((c) => ({
          id: c.id,
          providerCallId: c.providerCallId,
          status: c.status,
          duration: c.duration,
          outcome: c.outcome,
          summary: c.summary,
        })),
        bookings: lead.bookings,
        sequences: lead.sequenceEnrollments.map((e) => ({
          sequenceName: e.sequence.name,
          status: e.status,
          currentNodeId: e.currentNodeId,
        })),
      },
    });
  }

  // Workspace-wide summary
  const [leadCount, conversationCount, messageCount, callCount] =
    await Promise.all([
      prisma.lead.count({ where: { workspaceId } }),
      prisma.conversation.count({ where: { workspaceId } }),
      prisma.message.count({
        where: { conversation: { workspaceId } },
      }),
      prisma.callLog.count({ where: { lead: { workspaceId } } }),
    ]);

  const recentLeads = await prisma.lead.findMany({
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
  });

  return NextResponse.json({
    success: true,
    data: {
      summary: { leadCount, conversationCount, messageCount, callCount },
      recentLeads,
    },
  });
}
