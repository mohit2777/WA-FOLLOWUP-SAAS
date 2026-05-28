import { NextRequest, NextResponse } from "next/server";

import { GET as sequenceCronGet } from "@/app/api/cron/sequences/route";
import { POST as vapiWebhookPost } from "@/app/api/webhooks/vapi/route";
import { prisma } from "@/lib/db";
import { startSequence } from "@/lib/services/sequences";
import {
  callVapiToolRoute,
  ensureSimulationFixture,
  resetLeadState,
  type SimulationFixture,
} from "@/lib/test-simulator/fixtures";
import { buildLeadInspectionData } from "@/lib/test-simulator/inspection";
export type SequenceSmokeFlow = "send_message" | "scheduled_message" | "ai_call" | "all";

const SEQUENCE_SMOKE_FLOWS: Exclude<SequenceSmokeFlow, "all">[] = [
  "send_message",
  "scheduled_message",
  "ai_call",
];

export async function handleSequenceSmokeTest(body: {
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
