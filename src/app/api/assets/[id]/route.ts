import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  deleteBusinessAsset,
  disableBusinessAsset,
  parseBusinessAssetTags,
  updateBusinessAsset,
} from "@/lib/business-assets";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await resolveAssetAccess();
  if (access.error) return access.error;
  const { id } = await params;

  try {
    const contentType = req.headers.get("content-type") || "";
    const payload = contentType.includes("multipart/form-data")
      ? await readMultipartPayload(req)
      : await readJsonPayload(req);
    const action = payload.action || "update";

    const asset =
      action === "disable"
        ? await disableBusinessAsset({
            workspaceId: access.workspaceId,
            assetId: id,
          })
        : await updateBusinessAsset({
            workspaceId: access.workspaceId,
            assetId: id,
            title: payload.title,
            description: payload.description,
            usageGuide: payload.usageGuide,
            tags: payload.tags,
            isActive: payload.isActive,
            replacementFile: payload.file,
          });

    await createAuditLog({
      workspaceId: access.workspaceId,
      userId: access.userId,
      action: action === "disable" ? "business_asset.disable" : "business_asset.update",
      resource: "business_asset",
      resourceId: id,
      details: JSON.stringify({
        action,
        changedFields: payload.changedFields,
      }),
    });

    return NextResponse.json({ asset });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Asset update failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await resolveAssetAccess();
  if (access.error) return access.error;
  const { id } = await params;

  try {
    const result = await deleteBusinessAsset({
      workspaceId: access.workspaceId,
      assetId: id,
    });

    await createAuditLog({
      workspaceId: access.workspaceId,
      userId: access.userId,
      action: "business_asset.delete",
      resource: "business_asset",
      resourceId: id,
      details: JSON.stringify({ action: "delete" }),
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Asset delete failed" },
      { status: 400 }
    );
  }
}

async function resolveAssetAccess() {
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

async function readJsonPayload(req: NextRequest) {
  const body = await req.json();
  const changedFields = Object.keys(body);
  return {
    action: readOptionalString(body.action),
    title: has(body, "title") ? readOptionalString(body.title) : undefined,
    description: has(body, "description") ? readOptionalString(body.description) : undefined,
    usageGuide: has(body, "usageGuide") ? readOptionalString(body.usageGuide) : undefined,
    tags: has(body, "tags") ? parseBusinessAssetTags(body.tags) : undefined,
    isActive: has(body, "isActive") ? Boolean(body.isActive) : undefined,
    file: null as File | null,
    changedFields,
  };
}

async function readMultipartPayload(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  const changedFields = Array.from(formData.keys());
  return {
    action: readOptionalString(formData.get("action")),
    title: formData.has("title") ? readOptionalString(formData.get("title")) : undefined,
    description: formData.has("description")
      ? readOptionalString(formData.get("description"))
      : undefined,
    usageGuide: formData.has("usageGuide")
      ? readOptionalString(formData.get("usageGuide"))
      : undefined,
    tags: formData.has("tags") ? parseBusinessAssetTags(formData.get("tags")) : undefined,
    isActive: formData.has("isActive")
      ? readOptionalString(formData.get("isActive")) === "true"
      : undefined,
    file: file instanceof File ? file : null,
    changedFields,
  };
}

function has(record: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function readOptionalString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
