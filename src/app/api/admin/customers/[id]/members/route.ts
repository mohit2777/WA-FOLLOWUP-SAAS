import { NextRequest, NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import {
  decryptAdminVisiblePassword,
  encryptAdminVisiblePassword,
} from "@/lib/admin-visible-credentials";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isReservedAdminLoginId } from "@/lib/admin-user";
import {
  hashPassword,
  validateEmailAddress,
  validateLoginId,
  validatePasswordStrength,
} from "@/lib/user-credentials";

// GET /api/admin/customers/[id]/members — list customer access accounts
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      name: true,
      slug: true,
      members: {
        orderBy: { createdAt: "asc" },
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
      },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  return NextResponse.json({
    workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
    members: workspace.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      role: member.role,
      createdAt: member.createdAt,
      user: {
        id: member.user.id,
        name: member.user.name,
        email: member.user.email,
        loginId: member.user.loginId,
        isSuperAdmin: member.user.isSuperAdmin,
        hasPassword: Boolean(member.user.hashedPassword),
        password: decryptAdminVisiblePassword(member.user.adminPasswordCiphertext),
      },
    })),
  });
}

// POST /api/admin/customers/[id]/members — create a customer login account
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error, user } = await requireSuperAdmin();
  if (error) return error;

  const body = await req.json();
  const name =
    typeof body.name === "string" && body.name.trim() ? body.name.trim() : null;
  const role = body.role === "ADMIN" ? "ADMIN" : "MEMBER";
  const password = typeof body.password === "string" ? body.password : "";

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

  const passwordResult = validatePasswordStrength(password);
  if (!passwordResult.valid) {
    return NextResponse.json({ error: passwordResult.error }, { status: 400 });
  }

  const emailResult = validateEmailAddress(String(body.email || ""));
  if (!emailResult.valid) {
    return NextResponse.json({ error: emailResult.error }, { status: 400 });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: params.id },
    select: { id: true, name: true },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const loginId = loginIdResult.loginId;
  const email = emailResult.email;

  const [existingByLoginId, existingByEmail] = await Promise.all([
    prisma.user.findUnique({ where: { loginId } }),
    prisma.user.findUnique({ where: { email } }),
  ]);

  if (existingByLoginId) {
    return NextResponse.json(
      { error: "That login ID is already in use." },
      { status: 409 }
    );
  }

  if (existingByEmail) {
    return NextResponse.json(
      { error: "That email is already in use." },
      { status: 409 }
    );
  }

  const hashedPassword = await hashPassword(password);
  const adminPasswordCiphertext = encryptAdminVisiblePassword(password);

  const created = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name,
        email,
        loginId,
        hashedPassword,
        adminPasswordCiphertext,
        emailVerified: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        loginId: true,
        adminPasswordCiphertext: true,
      },
    });

    const member = await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: createdUser.id,
        role,
      },
      select: {
        id: true,
        role: true,
        createdAt: true,
      },
    });

    return { createdUser, member };
  });

  createAuditLog({
    workspaceId: workspace.id,
    userId: user!.id,
    action: "team.create_account",
    resource: "workspace_member",
    resourceId: created.member.id,
    details: `Created customer account ${loginId} for workspace "${workspace.name}" with role ${role}.`,
  }).catch(() => {});

  return NextResponse.json(
    {
      member: {
        id: created.member.id,
        role: created.member.role,
        createdAt: created.member.createdAt,
        user: {
          ...created.createdUser,
          isSuperAdmin: false,
          hasPassword: true,
          password: decryptAdminVisiblePassword(created.createdUser.adminPasswordCiphertext),
        },
      },
    },
    { status: 201 }
  );
}
