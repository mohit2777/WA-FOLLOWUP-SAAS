import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { inngest } from "@/lib/inngest/client";

/**
 * Test simulation API — bypasses WhatsApp/Retell external APIs and injects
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
 * 2) Simulate Retell call webhook
 *    { "type": "retell_call", "workspaceId", "callId", "event": "call_started"|"call_ended"|"call_analyzed", ... }
 *
 * 3) Run a full demo conversation (multiple messages)
 *    { "type": "demo_conversation", "workspaceId", "scenario": "qualified"|"not_interested"|"custom", "messages"?: [...] }
 *
 * 4) Check pipeline status for a lead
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
      case "retell_call":
        return handleRetellSimulation(body);
      case "demo_conversation":
        return handleDemoConversation(body);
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
  let inngestEventSent = false;

  if (hasAIConfig) {
    // Trigger the real Inngest pipeline
    try {
      await inngest.send({
        name: "lead/message.received",
        data: {
          workspaceId,
          leadId: lead.id,
          conversationId: conversation.id,
          messageContent: message,
          contactPhone: phone,
          contactName: name || "Test User",
        },
      });
      inngestEventSent = true;
    } catch (e: any) {
      console.warn("Inngest send failed (dev server not running?):", e.message);
    }
  }

  return NextResponse.json({
    success: true,
    simulation: "whatsapp_message",
    data: {
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      inngestEventSent,
      hasAIConfig,
      note: hasAIConfig
        ? "Message saved & Inngest event fired. The AI will qualify the lead and send a response. Check Inngest dashboard for progress."
        : "Message saved but NO AI config found. Configure an LLM provider in Settings → AI / LLM to enable auto-qualification.",
    },
  });
}

// ─── SIMULATE RETELL CALL WEBHOOK ─────────────────────────────
async function handleRetellSimulation(body: {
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
    where: { retellCallId: callId },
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
        retellCallId: callId,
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
    simulation: "retell_call",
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
    inngestEventSent: boolean;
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

    let inngestEventSent = false;

    if (aiConfig?.apiKey && !aiConfig.apiKey.includes("PLACEHOLDER")) {
      try {
        await inngest.send({
          name: "lead/message.received",
          data: {
            workspaceId,
            leadId: lead.id,
            conversationId: conversation.id,
            messageContent: messageText,
            contactPhone: demo.phone,
            contactName: demo.name,
          },
        });
        inngestEventSent = true;
      } catch (e: any) {
        console.warn("Inngest send failed (dev server not running?):", e.message);
      }
    }

    results.push({
      messageIndex: i,
      message: messageText,
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      inngestEventSent,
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
        ? `All ${results.length} messages saved & Inngest events fired. The AI will process each message and respond. Check Inngest dashboard and the Conversations page for AI responses.`
        : `Messages saved but NO AI config found. Configure an LLM provider in Settings → AI / LLM to enable auto-qualification. Messages are visible in the Conversations page.`,
      nextSteps: [
        "Visit /dashboard/conversations to see the conversation",
        "Visit /dashboard/leads to see lead qualification updates",
        aiConfig?.apiKey
          ? "Check Inngest dev dashboard (localhost:8288) for event processing"
          : "Configure AI settings first, then re-run simulation",
      ],
    },
  });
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
          retellCallId: c.retellCallId,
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
