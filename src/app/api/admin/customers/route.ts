import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { generateSlug } from "@/lib/utils";
import { createTrialSubscription } from "@/lib/stripe";

// GET /api/admin/customers — list all workspaces with owners and stats
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspaces = await prisma.workspace.findMany({
    include: {
      owner: { select: { id: true, name: true, email: true, createdAt: true } },
      subscription: { select: { plan: true, status: true, trialEndsAt: true } },
      _count: {
        select: {
          leads: true,
          conversations: true,
          sequences: true,
          members: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const customers = workspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    createdAt: ws.createdAt,
    owner: ws.owner,
    subscription: ws.subscription,
    stats: {
      leads: ws._count.leads,
      conversations: ws._count.conversations,
      sequences: ws._count.sequences,
      members: ws._count.members,
    },
  }));

  return NextResponse.json({ customers });
}

// POST /api/admin/customers — create a new customer account
export async function POST(req: NextRequest) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const { name, email, password, workspaceName } = await req.json();

  if (!name || !email || !password) {
    return NextResponse.json(
      { error: "Name, email, and password are required" },
      { status: 400 }
    );
  }

  const normalizedEmail = (email as string).toLowerCase().trim();

  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 }
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return NextResponse.json(
      { error: "A user with this email already exists" },
      { status: 409 }
    );
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        hashedPassword,
        emailVerified: new Date(), // Admin-created accounts are pre-verified
      },
    });

    const wsName = workspaceName || `${name}'s Workspace`;
    const workspace = await tx.workspace.create({
      data: {
        name: wsName,
        slug: generateSlug(wsName) + "-" + Date.now().toString(36),
        ownerId: user.id,
        members: {
          create: { userId: user.id, role: "OWNER" },
        },
      },
    });

    return { user, workspace };
  });

  await createTrialSubscription(result.workspace.id);

  return NextResponse.json(
    {
      message: "Customer account created successfully",
      customer: {
        userId: result.user.id,
        email: result.user.email,
        name: result.user.name,
        workspaceId: result.workspace.id,
        workspaceName: result.workspace.name,
      },
    },
    { status: 201 }
  );
}
