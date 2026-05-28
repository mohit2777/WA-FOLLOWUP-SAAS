import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/services/whatsapp-agent";
import { getSimulatorDeliveryReadiness } from "@/lib/test-simulator/whatsapp";
// â”€â”€â”€ RUN FULL DEMO CONVERSATION â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

export async function handleDemoConversation(body: {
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
