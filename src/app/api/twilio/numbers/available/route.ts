import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";

/**
 * GET /api/twilio/numbers/available?country=US&areaCode=415&type=local
 * Search for available phone numbers in a given country.
 * Requires starter+ plan.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { numbers: [], error: "Twilio number search has been removed from this deployment." },
    { status: 410 }
  );
}
