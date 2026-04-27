import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import bcrypt from "bcryptjs";
import { deleteWorkspaceCascade } from "@/lib/workspace-admin";

// DELETE /api/account — delete user account and all owned data
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { password, confirmation } = body;

  if (confirmation !== "DELETE MY ACCOUNT") {
    return NextResponse.json(
      { error: "Please type 'DELETE MY ACCOUNT' to confirm" },
      { status: 400 }
    );
  }

  // Verify password for credential users
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (dbUser.isSuperAdmin) {
    return NextResponse.json(
      { error: "The admin login is managed through environment variables and cannot be deleted from the app." },
      { status: 403 }
    );
  }

  if (dbUser.hashedPassword) {
    if (!password) {
      return NextResponse.json({ error: "Password required" }, { status: 400 });
    }
    const isValid = await bcrypt.compare(password, dbUser.hashedPassword);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
  }

  // Find all workspaces owned by this user
  const ownedWorkspaces = await prisma.workspaceMember.findMany({
    where: { userId: user.id!, role: "OWNER" },
    select: { workspaceId: true },
  });

  const ownedWorkspaceIds = ownedWorkspaces.map((m) => m.workspaceId);

  // Delete all data in owned workspaces within a transaction
  await prisma.$transaction(async (tx) => {
    for (const wsId of ownedWorkspaceIds) {
      await deleteWorkspaceCascade(tx, wsId);
    }

    // Remove memberships from non-owned workspaces
    await tx.workspaceMember.deleteMany({ where: { userId: user.id! } });

    // Delete auth tokens
    await tx.emailVerificationToken.deleteMany({ where: { email: dbUser.email } });
    await tx.passwordResetToken.deleteMany({ where: { email: dbUser.email } });

    // Delete user account
    await tx.account.deleteMany({ where: { userId: user.id! } });
    await tx.session.deleteMany({ where: { userId: user.id! } });
    await tx.user.delete({ where: { id: user.id! } });
  });

  return NextResponse.json({ message: "Account deleted successfully" });
}

// GET /api/account — export all user data (GDPR)
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const leads = await prisma.lead.findMany({
    where: { workspaceId: membership.workspaceId },
    include: {
      conversations: {
        include: { messages: true },
      },
      bookings: true,
      callLogs: true,
    },
  });

  const sequences = await prisma.sequence.findMany({
    where: { workspaceId: membership.workspaceId },
    include: { nodes: true },
  });

  return NextResponse.json({
    exportDate: new Date().toISOString(),
    user: dbUser,
    workspace: {
      id: membership.workspaceId,
      name: membership.workspace.name,
    },
    leads,
    sequences,
  });
}
