import type { MemberRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { getWorkspaceForAPI } from "@/lib/session";

const ROLE_LEVEL: Record<MemberRole, number> = {
  MEMBER: 1,
  ADMIN: 2,
  OWNER: 3,
};

export function hasWorkspaceRole(
  role: MemberRole | string | null | undefined,
  minimum: MemberRole
) {
  if (!role) return false;
  return ROLE_LEVEL[role as MemberRole] >= ROLE_LEVEL[minimum];
}

export function isSuperAdminUser(user: unknown) {
  return Boolean((user as { isSuperAdmin?: unknown } | null)?.isSuperAdmin);
}

export function requireSuperAdminApiAccess(user: unknown) {
  if (isSuperAdminUser(user)) {
    return null;
  }

  return NextResponse.json(
    { error: "Super admin access required" },
    { status: 403 }
  );
}

export async function getWorkspaceMembershipWithRole(
  userId: string,
  minimum: MemberRole = "MEMBER"
) {
  const membership = await getWorkspaceForAPI(userId);
  if (!membership) {
    return { membership: null, error: "No workspace" as const };
  }

  if (!hasWorkspaceRole(membership.role, minimum)) {
    return { membership: null, error: "Forbidden" as const };
  }

  return { membership, error: null };
}
