import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { searchBusinessAssetsForOperations } from "@/lib/business-assets";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const body = await req.json();
  const query = String(body.query || "").trim();
  if (!query) {
    return NextResponse.json({ error: "Search query is required" }, { status: 400 });
  }

  const matches = await searchBusinessAssetsForOperations({
    workspaceId: membership.workspaceId,
    query,
    limit: Number(body.limit) || 8,
  });

  await createAuditLog({
    workspaceId: membership.workspaceId,
    userId: user.id!,
    action: "business_asset.search_test",
    resource: "business_asset",
    details: JSON.stringify({
      query,
      matchCount: matches.length,
    }),
  });

  return NextResponse.json({
    query,
    matchCount: matches.length,
    matches,
    noMatchPolicy:
      matches.length > 0
        ? null
        : "Priya cannot send an arbitrary image URL. Upload or activate a matching workspace image first.",
  });
}
