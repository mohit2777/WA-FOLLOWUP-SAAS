import { NextRequest, NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import {
  decryptAdminVisiblePassword,
  encryptAdminVisiblePassword,
} from "@/lib/admin-visible-credentials";
import { isReservedAdminLoginId } from "@/lib/admin-user";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import {
  hashPassword,
  validateEmailAddress,
  validateLoginId,
  validatePasswordStrength,
} from "@/lib/user-credentials";

// PATCH /api/admin/customers/[id]/members/[memberId] — update role or rotate credentials
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; memberId: string } }
) {
  const { error, user } = await requireSuperAdmin();
  if (error) return error;

  const body = await req.json();

  const member = await prisma.workspaceMember.findFirst({
    where: {
      id: params.memberId,
      workspaceId: params.id,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          loginId: true,
          isSuperAdmin: true,
          adminPasswordCiphertext: true,
        },
      },
      workspace: {
        select: { id: true, name: true },
      },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (member.role === "OWNER" || member.user.isSuperAdmin) {
    return NextResponse.json(
      { error: "Owner and super-admin access cannot be modified here." },
      { status: 403 }
    );
  }

  const membershipData: Record<string, unknown> = {};
  const userData: Record<string, unknown> = {};

  if (body.role !== undefined) {
    if (!["MEMBER", "ADMIN"].includes(String(body.role))) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    membershipData.role = body.role;
  }

  if (typeof body.name === "string") {
    userData.name = body.name.trim() || null;
  }

  if (body.email !== undefined) {
    const emailResult = validateEmailAddress(String(body.email || ""));
    if (!emailResult.valid) {
      return NextResponse.json({ error: emailResult.error }, { status: 400 });
    }
    const email = emailResult.email;

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing && existing.id !== member.userId) {
      return NextResponse.json({ error: "That email is already in use." }, { status: 409 });
    }
    userData.email = email;
  }

  if (body.loginId !== undefined) {
    const loginIdResult = validateLoginId(String(body.loginId || ""));
    if (!loginIdResult.valid) {
      return NextResponse.json({ error: loginIdResult.error }, { status: 400 });
    }
    if (isReservedAdminLoginId(loginIdResult.loginId)) {
      return NextResponse.json(
        { error: "That login ID is reserved for the platform admin." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { loginId: loginIdResult.loginId },
      select: { id: true },
    });
    if (existing && existing.id !== member.userId) {
      return NextResponse.json(
        { error: "That login ID is already in use." },
        { status: 409 }
      );
    }
    userData.loginId = loginIdResult.loginId;
  }

  if (body.password !== undefined) {
    const password = String(body.password || "");
    const passwordResult = validatePasswordStrength(password);
    if (!passwordResult.valid) {
      return NextResponse.json({ error: passwordResult.error }, { status: 400 });
    }
    userData.hashedPassword = await hashPassword(password);
    userData.adminPasswordCiphertext = encryptAdminVisiblePassword(password);
    userData.emailVerified = new Date();
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(membershipData).length > 0) {
      await tx.workspaceMember.update({
        where: { id: member.id },
        data: membershipData,
      });
    }

    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: member.userId },
        data: userData,
      });
    }

    return tx.workspaceMember.findUnique({
      where: { id: member.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            loginId: true,
            isSuperAdmin: true,
            hashedPassword: true,
            adminPasswordCiphertext: true,
          },
        },
      },
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Failed to load updated member" }, { status: 500 });
  }

  const changes = [
    body.role !== undefined ? `role=${body.role}` : null,
    body.loginId !== undefined ? `loginId=${String(body.loginId).trim()}` : null,
    body.password !== undefined ? "password-rotated" : null,
    body.email !== undefined ? `email=${String(body.email).trim()}` : null,
    body.name !== undefined ? "name-updated" : null,
  ]
    .filter(Boolean)
    .join(", ");

  createAuditLog({
    workspaceId: member.workspace.id,
    userId: user!.id,
    action: body.password !== undefined ? "team.password_reset" : "team.role_change",
    resource: "workspace_member",
    resourceId: member.id,
    details: `Updated customer account ${updated.user.loginId || updated.user.email}: ${changes}`,
  }).catch(() => {});

  return NextResponse.json({
    member: {
      id: updated.id,
      role: updated.role,
      createdAt: updated.createdAt,
      user: {
        id: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        loginId: updated.user.loginId,
        isSuperAdmin: updated.user.isSuperAdmin,
        hasPassword: Boolean(updated.user.hashedPassword),
        password: decryptAdminVisiblePassword(updated.user.adminPasswordCiphertext),
      },
    },
  });
}

// DELETE /api/admin/customers/[id]/members/[memberId] — revoke workspace access
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; memberId: string } }
) {
  const { error, user } = await requireSuperAdmin();
  if (error) return error;

  const member = await prisma.workspaceMember.findFirst({
    where: {
      id: params.memberId,
      workspaceId: params.id,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          loginId: true,
          isSuperAdmin: true,
        },
      },
      workspace: {
        select: { id: true, name: true },
      },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (member.role === "OWNER" || member.user.isSuperAdmin) {
    return NextResponse.json(
      { error: "Owner and super-admin access cannot be removed here." },
      { status: 403 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.notificationPreference.deleteMany({
      where: {
        userId: member.user.id,
        workspaceId: member.workspace.id,
      },
    });

    await tx.workspaceMember.delete({
      where: { id: member.id },
    });

    const remainingMemberships = await tx.workspaceMember.count({
      where: { userId: member.user.id },
    });

    if (remainingMemberships === 0) {
      await tx.session.deleteMany({ where: { userId: member.user.id } });
      await tx.account.deleteMany({ where: { userId: member.user.id } });
      await tx.emailVerificationToken.deleteMany({ where: { email: member.user.email } });
      await tx.passwordResetToken.deleteMany({ where: { email: member.user.email } });
      await tx.user.delete({ where: { id: member.user.id } });
    }
  });

  createAuditLog({
    workspaceId: member.workspace.id,
    userId: user!.id,
    action: "team.remove",
    resource: "workspace_member",
    resourceId: member.id,
    details: `Removed customer account ${member.user.loginId || member.user.email} from workspace "${member.workspace.name}"`,
  }).catch(() => {});

  return NextResponse.json({ success: true });
}
