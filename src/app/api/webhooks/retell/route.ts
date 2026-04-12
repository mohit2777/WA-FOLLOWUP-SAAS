import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { RetellClient, RetellWebhookEvent } from "@/lib/retell";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    // Rate limit webhook
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = checkRateLimit(getRateLimitKey(ip, "wh-retell"), RATE_LIMITS.webhook);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }

    const rawBody = await req.text();
    const event: RetellWebhookEvent = JSON.parse(rawBody);

    const { call } = event;

    // S4 FIX: Derive workspaceId from CallLog, not untrusted metadata
    const callLog = await prisma.callLog.findFirst({
      where: { retellCallId: call.call_id },
      include: { lead: { select: { workspaceId: true } } },
    });

    if (!callLog) {
      return NextResponse.json({ error: "Unknown call" }, { status: 404 });
    }

    const workspaceId = callLog.lead.workspaceId;

    // Verify webhook signature (mandatory)
    const retellConfig = await prisma.retellConfig.findUnique({
      where: { workspaceId },
    });

    if (!retellConfig) {
      console.error(`Retell webhook rejected: no retellConfig for workspace ${workspaceId}`);
      return NextResponse.json({ error: "No Retell config" }, { status: 403 });
    }

    const signature = req.headers.get("x-retell-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 401 });
    }
    const isValid = RetellClient.verifyWebhook(rawBody, retellConfig.apiKey, signature);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    switch (event.event) {
      case "call_started":
        await prisma.callLog.updateMany({
          where: { retellCallId: call.call_id },
          data: { status: "IN_PROGRESS" },
        });
        break;

      case "call_ended":
        await prisma.callLog.updateMany({
          where: { retellCallId: call.call_id },
          data: {
            status: call.call_status === "ended" ? "COMPLETED" : "FAILED",
            endedAt: call.end_timestamp
              ? new Date(call.end_timestamp)
              : new Date(),
            duration: call.start_timestamp && call.end_timestamp
              ? Math.round((call.end_timestamp - call.start_timestamp) / 1000)
              : null,
            transcript: call.transcript,
            recordingUrl: call.recording_url,
          },
        });
        break;

      case "call_analyzed":
        const analysis = call.call_analysis;
        let outcome: string | undefined;

        if (analysis?.custom_analysis_data?.booked === true) {
          outcome = "BOOKED";
        } else if (analysis?.user_sentiment === "Positive") {
          outcome = "INTERESTED";
        } else if (analysis?.user_sentiment === "Negative") {
          outcome = "NOT_INTERESTED";
        }

        await prisma.callLog.updateMany({
          where: { retellCallId: call.call_id },
          data: {
            summary: analysis?.call_summary,
            outcome: outcome as any,
          },
        });

        // Update lead status based on call outcome
        if (callLog.leadId && outcome) {
          const statusMap: Record<string, string> = {
            BOOKED: "BOOKED",
            INTERESTED: "INTERESTED",
            NOT_INTERESTED: "NOT_INTERESTED",
          };

          if (statusMap[outcome]) {
            await prisma.lead.update({
              where: { id: callLog.leadId },
              data: { status: statusMap[outcome] as any },
            });
          }
        }

        // If call resulted in booking, handle the enrollment
        if (outcome === "BOOKED") {
          // Find active enrollment for this lead's sequence
          const enrollment = await prisma.sequenceEnrollment.findFirst({
            where: { leadId: callLog.leadId, status: "ACTIVE" },
          });
          if (enrollment) {
            await prisma.sequenceEnrollment.update({
              where: { id: enrollment.id },
              data: { status: "COMPLETED", completedAt: new Date() },
            });
          }
        }

        break;
    }

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("Retell webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
