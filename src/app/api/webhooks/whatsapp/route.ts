import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { WhatsAppClient, WhatsAppWebhookPayload } from "@/lib/whatsapp";
import { inngest } from "@/lib/inngest/client";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

// Webhook verification (GET)
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token) {
    // Find workspace with matching verify token
    const config = await prisma.whatsAppConfig.findFirst({
      where: { verifyToken: token },
    });

    if (config) {
      return new NextResponse(challenge, { status: 200 });
    }
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// Message handler (POST)
export async function POST(req: NextRequest) {
  try {
    // Rate limit webhook
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = checkRateLimit(getRateLimitKey(ip, "wh-whatsapp"), RATE_LIMITS.webhook);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }

    const rawBody = await req.text();
    const body: WhatsAppWebhookPayload = JSON.parse(rawBody);

    // Verify it's a WhatsApp webhook
    if (body.object !== "whatsapp_business_account") {
      return NextResponse.json({ status: "ignored" });
    }

    const parsedMessages = WhatsAppClient.parseWebhook(body);

    for (const parsed of parsedMessages) {
      if (!parsed.message || parsed.message.type !== "text") continue;

      // Find workspace by phone number ID
      const waConfig = await prisma.whatsAppConfig.findFirst({
        where: {
          phoneNumberId: parsed.phoneNumberId,
          isActive: true,
        },
        include: { workspace: true },
      });

      if (!waConfig) continue;

      // S3 FIX: Verify webhook signature BEFORE any DB writes
      const signature = req.headers.get("x-hub-signature-256");
      if (waConfig.webhookSecret) {
        if (!signature) {
          console.error("Missing WhatsApp webhook signature");
          continue;
        }
        const isValid = WhatsAppClient.verifyWebhookSignature(
          rawBody,
          signature,
          waConfig.webhookSecret
        );
        if (!isValid) {
          console.error("Invalid WhatsApp webhook signature");
          continue;
        }
      }

      const workspaceId = waConfig.workspaceId;
      const contactPhone = parsed.contactPhone!;
      const messageText = parsed.message.text?.body || "";

      // Find or create lead
      let lead = await prisma.lead.findUnique({
        where: {
          workspaceId_whatsappPhone: { workspaceId, whatsappPhone: contactPhone },
        },
      });

      if (!lead) {
        lead = await prisma.lead.create({
          data: {
            workspaceId,
            whatsappPhone: contactPhone,
            whatsappName: parsed.contactName,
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
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: "USER",
          content: messageText,
          whatsappMsgId: parsed.message.id,
        },
      });

      // Mark as read
      const waClient = new WhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);
      await waClient.markAsRead(parsed.message.id);

      // Cancel any active follow-up sequence if lead replied
      const activeEnrollments = await prisma.sequenceEnrollment.findMany({
        where: { leadId: lead.id, status: "ACTIVE" },
      });
      
      for (const enrollment of activeEnrollments) {
        // Check if the current node is a "waiting for reply" condition
        // If so, we continue the sequence on the "replied" path
        // Otherwise just let it continue normally
      }

      // Trigger AI qualification via Inngest
      await inngest.send({
        name: "lead/message.received",
        data: {
          workspaceId,
          leadId: lead.id,
          conversationId: conversation.id,
          messageContent: messageText,
          contactPhone,
          contactName: parsed.contactName,
        },
      });
    }

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
