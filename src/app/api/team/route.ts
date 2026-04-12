import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { sendInviteEmail } from "@/lib/email";
import { createAuditLog } from "@/lib/audit";
import { checkPlanLimit } from "@/lib/stripe";
import crypto from "crypto";

// GET /api/team — list workspace members + pending invitations
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const [members, invitations] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId: membership.workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.workspaceInvitation.findMany({
      where: {
        workspaceId: membership.workspaceId,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({ members, invitations });
}

// POST /api/team — invite a new member
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });
  if (!["OWNER", "ADMIN"].includes(membership.role)) {
    return NextResponse.json({ error: "Only owners and admins can invite members" }, { status: 403 });
  }

  const body = await req.json();
  const { email, role = "MEMBER" } = body;

  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  // SECURITY: Validate role is a valid enum value and prevent privilege escalation
  const ALLOWED_ROLES = ["MEMBER", "ADMIN"] as const;
  if (!ALLOWED_ROLES.includes(role)) {
    return NextResponse.json({ error: "Invalid role. Allowed: MEMBER, ADMIN" }, { status: 400 });
  }
  // Only OWNER can invite as ADMIN
  if (role === "ADMIN" && membership.role !== "OWNER") {
    return NextResponse.json({ error: "Only workspace owners can invite admins" }, { status: 403 });
  }

  // SECURITY: Enforce plan seat limit server-side
  const currentMemberCount = await prisma.workspaceMember.count({
    where: { workspaceId: membership.workspaceId },
  });
  const seatCheck = await checkPlanLimit(membership.workspaceId, "teamMembers", currentMemberCount);
  if (!seatCheck.allowed) {
    return NextResponse.json(
      { error: `Team member limit reached (${seatCheck.limit}). Upgrade your plan to add more members.` },
      { status: 403 }
    );
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Check if already a member
  const existingMember = await prisma.workspaceMember.findFirst({
    where: {
      workspaceId: membership.workspaceId,
      user: { email: normalizedEmail },
    },
  });
  if (existingMember) {
    return NextResponse.json({ error: "User is already a member" }, { status: 409 });
  }

  // Check for existing pending invite
  const existingInvite = await prisma.workspaceInvitation.findUnique({
    where: {
      workspaceId_email: {
        workspaceId: membership.workspaceId,
        email: normalizedEmail,
      },
    },
  });
  if (existingInvite && existingInvite.status === "PENDING" && existingInvite.expiresAt > new Date()) {
    return NextResponse.json({ error: "An invitation is already pending for this email" }, { status: 409 });
  }

  // Generate secure token and hash it for storage
  const token = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  // Upsert invitation (handles previously expired/revoked invites)
  // S14: Store hashed token, send raw token via email
  const invitation = await prisma.workspaceInvitation.upsert({
    where: {
      workspaceId_email: {
        workspaceId: membership.workspaceId,
        email: normalizedEmail,
      },
    },
    create: {
      workspaceId: membership.workspaceId,
      email: normalizedEmail,
      role: role as any,
      token: hashedToken,
      invitedBy: user.id!,
      expiresAt,
    },
    update: {
      role: role as any,
      token: hashedToken,
      invitedBy: user.id,
      status: "PENDING",
      expiresAt,
    },
  });

  // Get workspace name and inviter name for email
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspaceId },
  });
  const inviter = await prisma.user.findUnique({
    where: { id: user.id },
  });

  // Send invite email
  try {
    await sendInviteEmail({
      to: normalizedEmail,
      inviterName: inviter?.name || "A team member",
      workspaceName: workspace?.name || "a workspace",
      token,
      role,
    });
  } catch (error) {
    console.error("Failed to send invite email:", error);
    // Still return success — invite is created, email delivery is best-effort
  }

  createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "team.invite",
    resource: "invitation",
    resourceId: invitation.id,
    details: `Invited ${normalizedEmail} as ${role}`,
  }).catch(() => {});

  return NextResponse.json({ invitation }, { status: 201 });
}
