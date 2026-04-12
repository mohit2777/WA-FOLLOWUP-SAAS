import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { WhatsAppClient, WhatsAppWebhookPayload } from "@/lib/whatsapp";
import { handleIncomingMessage, cancelSequencesOnReply } from "@/lib/services/pipeline";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";
import { checkPlanLimit, getWorkspacePlan } from "@/lib/stripe";

// Webhook verification (GET)
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && challenge) {
    // 1. Check app-level verify token (env var — for initial Meta app setup)
    const appVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
    if (appVerifyToken && token === appVerifyToken) {
      return new NextResponse(challenge, { status: 200 });
    }

    // 2. Check per-workspace verify tokens (DB — for Embedded Signup flows)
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

    // Collect unique phone number IDs to verify signature once per config
    const signature = req.headers.get("x-hub-signature-256");
    const verifiedPhoneIds = new Set<string>();
    const rejectedPhoneIds = new Set<string>();

    for (const parsed of parsedMessages) {
      if (!parsed.message || parsed.message.type !== "text") continue;

      // Skip if already verified or rejected for this phone number ID
      if (rejectedPhoneIds.has(parsed.phoneNumberId)) continue;

      // Find workspace by phone number ID
      const waConfig = await prisma.whatsAppConfig.findFirst({
        where: {
          phoneNumberId: parsed.phoneNumberId,
          isActive: true,
        },
        include: { workspace: true },
      });

      if (!waConfig) continue;

      // SECURITY: Mandatory webhook signature verification
      // Reject if no webhookSecret is configured — admin must set it up
      if (!waConfig.webhookSecret) {
        console.error(`WhatsApp webhook rejected: no webhookSecret configured for workspace ${waConfig.workspaceId}`);
        rejectedPhoneIds.add(parsed.phoneNumberId);
        continue;
      }

      if (!verifiedPhoneIds.has(parsed.phoneNumberId)) {
        if (!signature) {
          console.error("Missing WhatsApp webhook signature");
          rejectedPhoneIds.add(parsed.phoneNumberId);
          continue;
        }
        const isValid = WhatsAppClient.verifyWebhookSignature(
          rawBody,
          signature,
          waConfig.webhookSecret
        );
        if (!isValid) {
          console.error("Invalid WhatsApp webhook signature");
          rejectedPhoneIds.add(parsed.phoneNumberId);
          continue;
        }
        verifiedPhoneIds.add(parsed.phoneNumberId);
      }

      const workspaceId = waConfig.workspaceId;
      const contactPhone = parsed.contactPhone!;
      const messageText = parsed.message.text?.body || "";

      const waClient = new WhatsAppClient(waConfig.accessToken, waConfig.phoneNumberId);

      // Find or create lead
      let lead = await prisma.lead.findUnique({
        where: {
          workspaceId_whatsappPhone: { workspaceId, whatsappPhone: contactPhone },
        },
      });

      if (!lead) {
        // Check plan limits before creating a new lead
        const wsPlan = await getWorkspacePlan(workspaceId);
        if (wsPlan === "expired") {
          console.warn(`Skipping lead creation for workspace ${workspaceId}: trial expired`);
          continue;
        }
        const currentLeadCount = await prisma.lead.count({ where: { workspaceId } });
        const leadLimitCheck = await checkPlanLimit(workspaceId, "leads", currentLeadCount);
        if (!leadLimitCheck.allowed) {
          console.warn(`Lead limit reached for workspace ${workspaceId} (${leadLimitCheck.current}/${leadLimitCheck.limit})`);
          continue;
        }

        // Try to fetch WhatsApp profile picture
        let profilePictureUrl: string | null = null;
        try {
          profilePictureUrl = await waClient.getProfilePictureUrl(contactPhone);
        } catch { /* non-critical */ }

        lead = await prisma.lead.create({
          data: {
            workspaceId,
            whatsappPhone: contactPhone,
            whatsappName: parsed.contactName,
            profilePictureUrl,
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
      await waClient.markAsRead(parsed.message.id);

      // Cancel any active follow-up sequence if lead replied
      await cancelSequencesOnReply(workspaceId, lead.id);

      // Only trigger AI if conversation has AI enabled (not in human handover mode)
      if (conversation.isAiEnabled) {
        handleIncomingMessage({
          workspaceId,
          leadId: lead.id,
          conversationId: conversation.id,
          messageContent: messageText,
          contactPhone,
          contactName: parsed.contactName,
        }).catch((e) => console.error("Message handling error:", e));
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
