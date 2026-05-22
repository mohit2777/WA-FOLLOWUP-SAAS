import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { processVapiServerMessage } from "@/lib/vapi-events";

// â”€â”€â”€ SIMULATE VAPI CALL WEBHOOK â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function handleVapiSimulation(body: {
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
