import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  KnowledgeOperationError,
  searchKnowledgeForOperations,
} from "@/lib/services/knowledge";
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

  try {
    const body = await req.json();
    const result = await searchKnowledgeForOperations({
      workspaceId: membership.workspaceId,
      query: String(body.query || ""),
      labels: Array.isArray(body.labels)
        ? body.labels.map((label: unknown) => String(label))
        : [],
      topK: Number(body.topK) || 5,
    });

    await createAuditLog({
      workspaceId: membership.workspaceId,
      userId: user.id!,
      action: "knowledge.search_test",
      resource: "knowledge_base",
      details: JSON.stringify({
        query: result.query,
        matchCount: result.matchCount,
        answerable: result.answerable,
      }),
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof KnowledgeOperationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    throw error;
  }
}
