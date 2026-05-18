import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import {
  exchangeEmbeddedSignupCode,
  saveEmbeddedSignupResult,
} from "@/lib/whatsapp-embedded";

// POST /api/whatsapp/embedded-signup — handle the embedded signup callback
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No active workspace" }, { status: 404 });
  }
  if (!["OWNER", "ADMIN"].includes(membership.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { code, metaAppId, appSecret } = await req.json();
  if (!code) {
    return NextResponse.json({ error: "Authorization code is required" }, { status: 400 });
  }
  if (!metaAppId || !appSecret) {
    return NextResponse.json(
      {
        error:
          "Meta App ID and App Secret must be saved in this workspace before embedded signup can run.",
      },
      { status: 400 }
    );
  }

  try {
    // Exchange the code for access token and WABA info
    const result = await exchangeEmbeddedSignupCode(code, {
      metaAppId,
      appSecret,
    });

    // Save to database
    const saved = await saveEmbeddedSignupResult(
      membership.workspaceId,
      result,
      { metaAppId, appSecret }
    );

    return NextResponse.json({
      success: true,
      phoneNumberId: result.phoneNumberId,
      wabaId: result.wabaId,
      businessAccountId: result.businessAccountId,
      phoneNumber: saved.displayPhoneNumber,
      displayPhoneNumber: saved.displayPhoneNumber,
      verifyToken: saved.verifyToken,
      message: "WhatsApp Business account connected successfully",
    });
  } catch (error: any) {
    console.error("Embedded signup error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to complete WhatsApp setup" },
      { status: 500 }
    );
  }
}

// GET /api/whatsapp/embedded-signup — get config for the embedded signup widget
export async function GET() {
  return NextResponse.json({
    metaAppId: null,
    appId: null,
    configId: null,
  });
}
