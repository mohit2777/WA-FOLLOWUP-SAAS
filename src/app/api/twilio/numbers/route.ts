import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { purchaseNumber, listOwnedNumbers, releaseNumber } from "@/lib/twilio";
import { getWorkspacePlan, PLANS } from "@/lib/stripe";
import { RetellClient } from "@/lib/retell";

/**
 * GET /api/twilio/numbers — list phone numbers owned by this workspace
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  // Get workspace phone numbers from metadata
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspaceId },
    select: { metadata: true },
  });

  const phoneNumbers = (workspace?.metadata as any)?.twilioNumbers || [];

  return NextResponse.json({ numbers: phoneNumbers });
}

/**
 * POST /api/twilio/numbers — purchase a phone number and auto-assign to Retell
 * Body: { phoneNumber: "+1...", country: "US" }
 * Requires starter+ plan.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  // Only owners/admins can purchase
  const memberRecord = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, workspaceId: membership.workspaceId, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!memberRecord) {
    return NextResponse.json({ error: "Only workspace owners/admins can purchase numbers" }, { status: 403 });
  }

  // Plan gating
  const plan = await getWorkspacePlan(membership.workspaceId);
  if (plan === "trial" || plan === "expired") {
    return NextResponse.json(
      { error: "Phone numbers require a paid plan. Please upgrade to continue." },
      { status: 403 }
    );
  }

  // Limit numbers by plan
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspaceId },
    select: { metadata: true, name: true },
  });
  const existingNumbers = (workspace?.metadata as any)?.twilioNumbers || [];
  const maxNumbers = PLANS[plan]?.limits.phoneNumbers ?? 0;
  if (maxNumbers === 0) {
    return NextResponse.json(
      { error: "Phone numbers require a paid plan. Please upgrade to continue." },
      { status: 403 }
    );
  }
  if (existingNumbers.length >= maxNumbers) {
    return NextResponse.json(
      { error: `Your ${plan} plan allows up to ${maxNumbers} phone number(s). Please upgrade for more.` },
      { status: 403 }
    );
  }

  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    return NextResponse.json({ error: "Twilio is not configured" }, { status: 500 });
  }

  const { phoneNumber, country } = await req.json();
  if (!phoneNumber) {
    return NextResponse.json({ error: "phoneNumber is required" }, { status: 400 });
  }

  try {
    // 1. Purchase from Twilio
    const purchased = await purchaseNumber(
      phoneNumber,
      `LeadFlow-${workspace?.name || membership.workspaceId.slice(0, 8)}`
    );

    // 2. Import into Retell and assign to agent (if Retell is configured)
    const retellConfig = await prisma.retellConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
    });

    let retellImported = false;
    if (retellConfig?.apiKey) {
      try {
        const retell = new RetellClient(retellConfig.apiKey);
        // Import the Twilio number into Retell via their phone number API
        // Retell's importPhoneNumber uses the Twilio credentials
        const importedNumber = await retell.importTwilioNumber({
          phoneNumber: purchased.phoneNumber,
          twilioAccountSid: process.env.TWILIO_ACCOUNT_SID!,
          twilioAuthToken: process.env.TWILIO_AUTH_TOKEN!,
          nickname: purchased.friendlyName,
        });

        // Assign to agent if one is configured
        if (retellConfig.agentId && importedNumber) {
          const numberId = (importedNumber as any).phone_number_id || (importedNumber as any).id;
          if (numberId) {
            await retell.assignAgentToNumber(numberId, retellConfig.agentId);
          }
        }

        // Update fromNumber in retell config  
        await prisma.retellConfig.update({
          where: { workspaceId: membership.workspaceId },
          data: { fromNumber: purchased.phoneNumber, isActive: true },
        });

        retellImported = true;
      } catch (retellErr: any) {
        console.error("Retell import error (non-fatal):", retellErr.message);
        // Still save the number even if Retell import fails — user can retry
      }
    }

    // 3. Store in workspace metadata
    const updatedNumbers = [
      ...existingNumbers,
      {
        sid: purchased.sid,
        phoneNumber: purchased.phoneNumber,
        friendlyName: purchased.friendlyName,
        country: country || "US",
        purchasedAt: new Date().toISOString(),
        retellImported,
        isActive: existingNumbers.length === 0, // first number is active by default
      },
    ];

    await prisma.workspace.update({
      where: { id: membership.workspaceId },
      data: {
        metadata: {
          ...((workspace?.metadata as any) || {}),
          twilioNumbers: updatedNumbers,
        },
      },
    });

    return NextResponse.json({
      success: true,
      number: {
        phoneNumber: purchased.phoneNumber,
        friendlyName: purchased.friendlyName,
        retellImported,
      },
    });
  } catch (error: any) {
    console.error("Twilio purchase error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to purchase number" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/twilio/numbers — release a phone number
 * Body: { sid: "PN..." }
 */
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const memberRecord = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, workspaceId: membership.workspaceId, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!memberRecord) {
    return NextResponse.json({ error: "Only owners/admins can release numbers" }, { status: 403 });
  }

  const { sid } = await req.json();
  if (!sid) {
    return NextResponse.json({ error: "sid is required" }, { status: 400 });
  }

  try {
    await releaseNumber(sid);

    // Remove from workspace metadata
    const workspace = await prisma.workspace.findUnique({
      where: { id: membership.workspaceId },
      select: { metadata: true },
    });
    const existingNumbers = (workspace?.metadata as any)?.twilioNumbers || [];
    const updatedNumbers = existingNumbers.filter((n: any) => n.sid !== sid);

    // If we removed the active number, clear retell fromNumber  
    const removedNumber = existingNumbers.find((n: any) => n.sid === sid);
    if (removedNumber?.isActive) {
      const retellConfig = await prisma.retellConfig.findUnique({
        where: { workspaceId: membership.workspaceId },
      });
      if (retellConfig?.fromNumber === removedNumber.phoneNumber) {
        // Set next number as active, or clear
        const nextActive = updatedNumbers[0];
        await prisma.retellConfig.update({
          where: { workspaceId: membership.workspaceId },
          data: { fromNumber: nextActive?.phoneNumber || "" },
        });
        if (nextActive) nextActive.isActive = true;
      }
    }

    await prisma.workspace.update({
      where: { id: membership.workspaceId },
      data: {
        metadata: {
          ...((workspace?.metadata as any) || {}),
          twilioNumbers: updatedNumbers,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to release number" },
      { status: 500 }
    );
  }
}
