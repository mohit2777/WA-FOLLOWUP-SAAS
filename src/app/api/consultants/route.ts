import { NextRequest, NextResponse } from "next/server";

import { normalizeConsultantPayload } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const consultants = await prisma.consultant.findMany({
    where: { workspaceId: membership.workspaceId },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          assignedLeads: true,
          bookings: true,
        },
      },
    },
  });

  return NextResponse.json({ consultants });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const payload = normalizeConsultantPayload(await req.json());
  if (!payload.name) {
    return NextResponse.json(
      { error: "Consultant name is required." },
      { status: 400 }
    );
  }

  if (payload.email) {
    const duplicateEmail = await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        email: { equals: payload.email, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (duplicateEmail) {
      return NextResponse.json(
        { error: "A consultant with this email already exists in this workspace." },
        { status: 409 }
      );
    }
  }

  if (payload.userId) {
    const duplicateUser = await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        userId: payload.userId,
      },
      select: { id: true },
    });
    if (duplicateUser) {
      return NextResponse.json(
        { error: "This user is already linked to a consultant in this workspace." },
        { status: 409 }
      );
    }
  }

  const consultant = await prisma.consultant.create({
    data: {
      workspaceId: membership.workspaceId,
      userId: payload.userId,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      title: payload.title,
      bio: payload.bio,
      isActive: payload.isActive ?? true,
      sortOrder: payload.sortOrder ?? 0,
      metadata: payload.metadata,
    },
  });

  return NextResponse.json({ consultant }, { status: 201 });
}
