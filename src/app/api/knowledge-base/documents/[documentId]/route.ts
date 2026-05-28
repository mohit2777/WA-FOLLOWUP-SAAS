import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  deleteKnowledgeDocument,
  KnowledgeOperationError,
  reprocessKnowledgeDocument,
  updateKnowledgeDocument,
} from "@/lib/services/knowledge";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  const access = await resolveKnowledgeAccess();
  if (access.error) return access.error;
  const { documentId } = await params;

  try {
    const body = await req.json();
    const action = readOptionalString(body.action) || "update";

    if (action === "reprocess") {
      const document = await reprocessKnowledgeDocument({
        workspaceId: access.workspaceId,
        documentId,
        requestId: req.headers.get("x-request-id") || undefined,
      });

      await createAuditLog({
        workspaceId: access.workspaceId,
        userId: access.userId,
        action: "knowledge_document.reprocess",
        resource: "knowledge_document",
        resourceId: documentId,
        details: JSON.stringify({ status: document.status }),
      });

      return NextResponse.json({ document });
    }

    const document = await updateKnowledgeDocument({
      workspaceId: access.workspaceId,
      documentId,
      title: has(body, "title") ? readOptionalString(body.title) : undefined,
      label: has(body, "label") ? readOptionalString(body.label) : undefined,
      guide: has(body, "guide") ? readOptionalString(body.guide) : undefined,
      content: has(body, "content") ? readOptionalString(body.content) : undefined,
      isActive: has(body, "isActive") ? Boolean(body.isActive) : undefined,
      requestId: req.headers.get("x-request-id") || undefined,
    });

    await createAuditLog({
      workspaceId: access.workspaceId,
      userId: access.userId,
      action: "knowledge_document.update",
      resource: "knowledge_document",
      resourceId: documentId,
      details: JSON.stringify({
        changedFields: Object.keys(body).filter((key) => key !== "action"),
      }),
    });

    return NextResponse.json({ document });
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

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  const access = await resolveKnowledgeAccess();
  if (access.error) return access.error;
  const { documentId } = await params;

  try {
    const result = await deleteKnowledgeDocument({
      workspaceId: access.workspaceId,
      documentId,
    });

    await createAuditLog({
      workspaceId: access.workspaceId,
      userId: access.userId,
      action: "knowledge_document.delete",
      resource: "knowledge_document",
      resourceId: documentId,
      details: JSON.stringify(result),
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

async function resolveKnowledgeAccess() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      workspaceId: "",
      userId: "",
    };
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return {
      error: NextResponse.json(
        { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
        { status: error === "Forbidden" ? 403 : 404 }
      ),
      workspaceId: "",
      userId: "",
    };
  }

  return {
    error: null,
    workspaceId: membership.workspaceId,
    userId: user.id!,
  };
}

function has(record: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function readOptionalString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
