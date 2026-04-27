import { NextResponse } from "next/server";

/**
 * GET /api/twilio/countries — list supported countries for phone number purchase
 */
export async function GET() {
  return NextResponse.json(
    { countries: [], message: "Twilio number purchasing has been removed from this deployment." },
    { status: 410 }
  );
}
