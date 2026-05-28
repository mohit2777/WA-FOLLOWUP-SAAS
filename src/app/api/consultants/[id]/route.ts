import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { createAuditLog } from "@/lib/audit";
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

  const updateData: Prisma.ConsultantUncheckedUpdateInput = {
    ...(payload.name ? { name: payload.name } : {}),
    ...(has("email") ? { email: payload.email } : {}),
    ...(has("phone") ? { phone: payload.phone } : {}),
    ...(has("title") ? { title: payload.title } : {}),
    ...(has("bio") ? { bio: payload.bio } : {}),
    ...(has("userId") ? { userId: payload.userId } : {}),
    ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    ...(payload.sortOrder !== undefined ? { sortOrder: payload.sortOrder } : {}),
    ...(payload.metadata !== undefined
      ? { metadata: mergeConsultantMetadata(existing.metadata, payload.metadata) }
      : {}),
  };

  const consultant = await prisma.consultant.update({
    where: { id },
    data: updateData,
  });

  await createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "consultant.update",
    resource: "consultant",
    resourceId: id,
    details: JSON.stringify({
      changedFields: Object.keys(updateData),
    }),
  });

  return NextResponse.json({ consultant });
}

function mergeConsultantMetadata(
  existing: unknown,
  update: Record<string, unknown>
) {
  const current = asRecord(existing);
  return {
    ...current,
    ...update,
    routingCapacity: {
      ...asRecord(current.routingCapacity),
      ...asRecord(update.routingCapacity),
    },
  } as Prisma.InputJsonObject;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
