import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { RetellClient } from "@/lib/retell";

// GET /api/retell/numbers — list available phone numbers
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  });
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const retellConfig = await prisma.retellConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
  });
  if (!retellConfig) {
    return NextResponse.json({ error: "Retell AI not configured. Add your API key first." }, { status: 400 });
  }

  try {
    const client = new RetellClient(retellConfig.apiKey);
    const numbers = await client.listPhoneNumbers();
    return NextResponse.json({
      numbers,
      currentNumber: retellConfig.fromNumber,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to list numbers" }, { status: 500 });
  }
}

// POST /api/retell/numbers — purchase a new phone number
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const retellConfig = await prisma.retellConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
  });
  if (!retellConfig) {
    return NextResponse.json({ error: "Retell AI not configured" }, { status: 400 });
  }

  const { areaCode, nickname } = await req.json();

  try {
    const client = new RetellClient(retellConfig.apiKey);
    const number = await client.purchasePhoneNumber({
      areaCode: areaCode ? parseInt(areaCode) : undefined,
      nickname: nickname || `LeadFlow-${membership.workspaceId.slice(0, 8)}`,
    });

    // Assign to agent if one is configured
    if (retellConfig.agentId) {
      await client.assignAgentToNumber(
        (number as any).phone_number_id || (number as any).id,
        retellConfig.agentId
      );
    }

    // Save the from number
    await prisma.retellConfig.update({
      where: { workspaceId: membership.workspaceId },
      data: {
        fromNumber: (number as any).phone_number || (number as any).number,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      number,
      message: "Phone number provisioned successfully",
    });
  } catch (error: any) {
    console.error("Retell number provisioning error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to provision phone number" },
      { status: 500 }
    );
  }
}
