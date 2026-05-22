import { NextRequest, NextResponse } from "next/server";

import { normalizeConsultantPayload } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const existing = await prisma.consultant.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Consultant not found" }, { status: 404 });
  }

  const body = await req.json();
  const payload = normalizeConsultantPayload(body);
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (has("email") && payload.email) {
    const duplicateEmail = await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        email: { equals: payload.email, mode: "insensitive" },
        NOT: { id },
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

  if (has("userId") && payload.userId) {
    const duplicateUser = await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        userId: payload.userId,
        NOT: { id },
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

  const consultant = await prisma.consultant.update({
    where: { id },
    data: {
      ...(payload.name ? { name: payload.name } : {}),
      ...(has("email") ? { email: payload.email } : {}),
      ...(has("phone") ? { phone: payload.phone } : {}),
      ...(has("title") ? { title: payload.title } : {}),
      ...(has("bio") ? { bio: payload.bio } : {}),
      ...(has("userId") ? { userId: payload.userId } : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      ...(payload.sortOrder !== undefined ? { sortOrder: payload.sortOrder } : {}),
      ...(payload.metadata !== undefined ? { metadata: payload.metadata } : {}),
    },
  });

  return NextResponse.json({ consultant });
}
