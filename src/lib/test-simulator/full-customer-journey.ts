import { NextResponse } from "next/server";

import { POST as vapiBookToolPost } from "@/app/api/vapi/tools/book/route";
import { POST as vapiLeadStatusToolPost } from "@/app/api/vapi/tools/lead-status/route";
import { POST as vapiMemoryToolPost } from "@/app/api/vapi/tools/interaction-memory/route";
import { POST as vapiRagToolPost } from "@/app/api/vapi/tools/rag/route";
import { POST as vapiWebhookPost } from "@/app/api/webhooks/vapi/route";
import { prisma } from "@/lib/db";
import { startSequence } from "@/lib/services/sequences";
import {
  callVapiToolRoute,
  ensureSimulationFixture,
  resetLeadState,
} from "@/lib/test-simulator/fixtures";
import { handleWhatsAppSimulation } from "@/lib/test-simulator/whatsapp";
export async function handleFullCustomerJourney(body: { workspaceId?: string }) {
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

  let enrollment = await prisma.sequenceEnrollment.findFirst({
    where: { leadId },
    include: { sequence: true },
    orderBy: { startedAt: "desc" },
  });

  let callLog = await prisma.callLog.findFirst({
    where: { leadId },
    orderBy: { createdAt: "desc" },
  });

  if (!callLog) {
    enrollment = await prisma.sequenceEnrollment.create({
      data: {
        sequenceId: fixture.sequenceIds.aiCall,
        leadId,
        status: "ACTIVE",
        startedAt: new Date(),
      },
      include: { sequence: true },
    });

    await startSequence({
      workspaceId: workspace.id,
      sequenceId: fixture.sequenceIds.aiCall,
      enrollmentId: enrollment.id,
    });

    callLog = await prisma.callLog.findFirst({
      where: { leadId },
      orderBy: { createdAt: "desc" },
    });

    if (!callLog) {
      return NextResponse.json(
        {
          error:
            "Simulation failed before the voice step. No Vapi call log was created.",
          fixture,
          leadId,
        },
        { status: 500 }
      );
    }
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
