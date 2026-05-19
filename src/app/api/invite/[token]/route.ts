import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import crypto from "crypto";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// GET /api/invite/[token] — get invite details (public, no auth needed for display)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const hashedToken = hashToken(token);
  const invite = await prisma.workspaceInvitation.findUnique({
    where: { token: hashedToken },
    include: {
      workspace: { select: { id: true, name: true } },
    },
  });

  if (!invite) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: `Invitation has been ${invite.status.toLowerCase()}` }, { status: 410 });
  }
  if (invite.expiresAt < new Date()) {
    await prisma.workspaceInvitation.update({
      where: { id: invite.id },
      data: { status: "EXPIRED" },
    });
    return NextResponse.json({ error: "Invitation has expired" }, { status: 410 });
  }

  return NextResponse.json({
    email: invite.email,
    role: invite.role,
    workspace: invite.workspace,
    expiresAt: invite.expiresAt,
  });
}

// POST /api/invite/[token] — accept the invitation (requires auth)
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to accept this invitation" }, { status: 401 });
  }

  const hashedToken = hashToken(token);
  const invite = await prisma.workspaceInvitation.findUnique({
    where: { token: hashedToken },
  });

  if (!invite) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }
  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: `Invitation has been ${invite.status.toLowerCase()}` }, { status: 410 });
  }
  if (invite.expiresAt < new Date()) {
    await prisma.workspaceInvitation.update({
      where: { id: invite.id },
      data: { status: "EXPIRED" },
    });
    return NextResponse.json({ error: "Invitation has expired" }, { status: 410 });
  }

  // Verify the logged-in user's email matches the invite
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser || dbUser.email.toLowerCase() !== invite.email.toLowerCase()) {
    return NextResponse.json(
      { error: `This invitation was sent to ${invite.email}. Please log in with that email.` },
      { status: 403 }
    );
  }

  // Check if already a member
  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: invite.workspaceId,
        userId: user.id!,
      },
    },
  });
  if (existing) {
    // Already a member, just mark invite as accepted
    await prisma.workspaceInvitation.update({
      where: { id: invite.id },
      data: { status: "ACCEPTED" },
    });
    return NextResponse.json({ workspaceId: invite.workspaceId, alreadyMember: true });
  }

  // Accept: create membership + update invite status
  await prisma.$transaction([
    prisma.workspaceMember.create({
      data: {
        workspaceId: invite.workspaceId,
        userId: user.id!,
        role: invite.role,
      },
    }),
    prisma.workspaceInvitation.update({
      where: { id: invite.id },
      data: { status: "ACCEPTED" },
    }),
  ]);

  return NextResponse.json({ workspaceId: invite.workspaceId, accepted: true });
}
