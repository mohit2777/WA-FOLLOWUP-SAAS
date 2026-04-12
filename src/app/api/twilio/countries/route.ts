import { NextResponse } from "next/server";
import { getSupportedCountries } from "@/lib/twilio";

/**
 * GET /api/twilio/countries — list supported countries for phone number purchase
 */
export async function GET() {
  const countries = getSupportedCountries();
  return NextResponse.json({ countries });
}
