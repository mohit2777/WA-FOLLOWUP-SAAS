import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// PATCH /api/team/[memberId] — update member role
export async function PATCH(
  req: NextRequest,
  { params }: { params: { memberId: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: "OWNER" },
  });
  if (!membership) {
    return NextResponse.json({ error: "Only the workspace owner can change roles" }, { status: 403 });
  }

  const target = await prisma.workspaceMember.findUnique({
    where: { id: params.memberId },
  });
  if (!target || target.workspaceId !== membership.workspaceId) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Cannot change own role
  if (target.userId === user.id) {
    return NextResponse.json({ error: "Cannot change your own role" }, { status: 400 });
  }

  const { role } = await req.json();
  if (!["ADMIN", "MEMBER"].includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const updated = await prisma.workspaceMember.update({
    where: { id: params.memberId },
    data: { role },
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
  });

  return NextResponse.json(updated);
}

// DELETE /api/team/[memberId] — remove member
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { memberId: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const target = await prisma.workspaceMember.findUnique({
    where: { id: params.memberId },
    include: { user: true },
  });
  if (!target || target.workspaceId !== membership.workspaceId) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Cannot remove yourself (owner)
  if (target.userId === user.id) {
    return NextResponse.json({ error: "Cannot remove yourself" }, { status: 400 });
  }
  // Members can't remove admins
  if (target.role === "OWNER") {
    return NextResponse.json({ error: "Cannot remove the workspace owner" }, { status: 400 });
  }
  if (target.role === "ADMIN" && membership.role !== "OWNER") {
    return NextResponse.json({ error: "Only owners can remove admins" }, { status: 403 });
  }

  await prisma.workspaceMember.delete({ where: { id: params.memberId } });

  return NextResponse.json({ status: "removed" });
}
