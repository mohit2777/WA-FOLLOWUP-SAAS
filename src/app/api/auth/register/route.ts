import { NextRequest, NextResponse } from "next/server";

// Public registration is disabled — accounts are created by the super admin
export async function POST(req: NextRequest) {
  return NextResponse.json(
    { error: "Registration is currently disabled. Please contact the administrator." },
    { status: 403 }
  );
}
