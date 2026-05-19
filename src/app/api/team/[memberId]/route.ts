import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// PATCH /api/team/[memberId] — update member role
export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> }
) {
  await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { error: "Client member management is disabled in single-admin mode." },
    { status: 403 }
  );
}

// DELETE /api/team/[memberId] — remove member
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> }
) {
  await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { error: "Client member management is disabled in single-admin mode." },
    { status: 403 }
  );
}
