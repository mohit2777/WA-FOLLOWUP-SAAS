import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { ignored: true, message: "Stripe billing has been removed from this deployment." },
    { status: 410 }
  );
}
