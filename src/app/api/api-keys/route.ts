import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { createHash, randomBytes } from "crypto";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";

function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

// GET /api/api-keys — list API keys for the workspace
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const superAdminResponse = requireSuperAdminApiAccess(user);
    if (superAdminResponse) return superAdminResponse;
    const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
    if (!membership) {
      return NextResponse.json(
        { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
        { status: error === "Forbidden" ? 403 : 404 }
      );
    }

    const keys = await prisma.apiKey.findMany({
      where: { workspaceId: membership.workspaceId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
        createdBy: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ keys });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message === "Unauthorized" || message === "No workspace found" ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

// POST /api/api-keys — create a new API key
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const superAdminResponse = requireSuperAdminApiAccess(user);
    if (superAdminResponse) return superAdminResponse;
    const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
    if (!membership) {
      return NextResponse.json(
        { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
        { status: error === "Forbidden" ? 403 : 404 }
      );
    }

    const body = await request.json();
    const { name, expiresInDays } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    // Limit to 10 keys per workspace
    const existingCount = await prisma.apiKey.count({
      where: { workspaceId: membership.workspaceId },
    });
    if (existingCount >= 10) {
      return NextResponse.json({ error: "Maximum 10 API keys per workspace" }, { status: 400 });
    }

    // Generate key: lf_live_ + 32 random hex bytes
    const rawKey = `lf_live_${randomBytes(32).toString("hex")}`;
    const keyHash = hashKey(rawKey);
    const keyPrefix = rawKey.slice(0, 12) + "...";

    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const apiKey = await prisma.apiKey.create({
      data: {
        workspaceId: membership.workspaceId,
        name: name.trim(),
        keyHash,
        keyPrefix,
        expiresAt,
        createdBy: user.id!,
      },
    });

    createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "api_key.create",
      resource: "api_key",
      resourceId: apiKey.id,
      details: `Created API key: ${name.trim()}`,
    }).catch(() => {});

    // Return the raw key ONLY on creation (never stored in plain text)
    return NextResponse.json({
      key: {
        id: apiKey.id,
        name: apiKey.name,
        keyPrefix: apiKey.keyPrefix,
        rawKey, // Only returned once
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message === "Unauthorized" || message === "No workspace found" ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

// DELETE /api/api-keys?id=xxx — revoke an API key
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const superAdminResponse = requireSuperAdminApiAccess(user);
    if (superAdminResponse) return superAdminResponse;
    const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
    if (!membership) {
      return NextResponse.json(
        { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
        { status: error === "Forbidden" ? 403 : 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const keyId = searchParams.get("id");

    if (!keyId) {
      return NextResponse.json({ error: "Key ID is required" }, { status: 400 });
    }

    // Ensure key belongs to this workspace
    const key = await prisma.apiKey.findFirst({
      where: { id: keyId, workspaceId: membership.workspaceId },
    });

    if (!key) {
      return NextResponse.json({ error: "API key not found" }, { status: 404 });
    }

    await prisma.apiKey.delete({ where: { id: keyId } });

    createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "api_key.revoke",
      resource: "api_key",
      resourceId: keyId,
      details: `Revoked API key: ${key.name}`,
    }).catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message === "Unauthorized" || message === "No workspace found" ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
