import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { searchAvailableNumbers } from "@/lib/twilio";
import { getWorkspacePlan } from "@/lib/stripe";

/**
 * GET /api/twilio/numbers/available?country=US&areaCode=415&type=local
 * Search for available phone numbers in a given country.
 * Requires starter+ plan.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  // Plan gating: starter+ only
  const plan = await getWorkspacePlan(membership.workspaceId);
  if (plan === "trial" || plan === "expired") {
    return NextResponse.json(
      { error: "Phone numbers require a paid plan. Please upgrade to continue." },
      { status: 403 }
    );
  }

  const searchParams = req.nextUrl.searchParams;
  const country = searchParams.get("country") || "US";
  const areaCode = searchParams.get("areaCode");
  const type = (searchParams.get("type") || "local") as "local" | "tollFree" | "mobile";

  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    return NextResponse.json(
      { error: "Twilio is not configured. Contact support." },
      { status: 500 }
    );
  }

  try {
    const numbers = await searchAvailableNumbers(country, {
      areaCode: areaCode ? parseInt(areaCode) : undefined,
      type,
      limit: 10,
    });
    return NextResponse.json({ numbers });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to search numbers" },
      { status: 500 }
    );
  }
}
