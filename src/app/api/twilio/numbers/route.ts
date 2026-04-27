import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";

/**
 * GET /api/twilio/numbers — list phone numbers owned by this workspace
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { numbers: [], message: "Twilio number purchasing has been removed from this deployment." },
    { status: 410 }
  );
}

/**
 * POST /api/twilio/numbers — purchase a Twilio number and store it on the workspace
 * Body: { phoneNumber: "+1...", country: "US" }
 * Requires starter+ plan.
 */
export async function POST(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { error: "Twilio number purchasing has been removed from this deployment." },
    { status: 410 }
  );
}

/**
 * DELETE /api/twilio/numbers — release a phone number
 * Body: { sid: "PN..." }
 */
export async function DELETE(_req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { error: "Twilio number purchasing has been removed from this deployment." },
    { status: 410 }
  );
}
