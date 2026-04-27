import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Account creation is disabled. Create and manage clients from the admin dashboard." },
    { status: 403 }
  );
}
