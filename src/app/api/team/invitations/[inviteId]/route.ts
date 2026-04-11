import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// DELETE /api/team/invitations/[inviteId] — revoke an invitation
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { inviteId: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "ADMIN"] } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const invite = await prisma.workspaceInvitation.findUnique({
    where: { id: params.inviteId },
  });
  if (!invite || invite.workspaceId !== membership.workspaceId) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }

  await prisma.workspaceInvitation.update({
    where: { id: params.inviteId },
    data: { status: "REVOKED" },
  });

  return NextResponse.json({ status: "revoked" });
}
