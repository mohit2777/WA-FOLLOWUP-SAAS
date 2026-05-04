import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import {
  buildBusinessAssetPublicUrl,
  generateBusinessAssetPublicToken,
  uploadBusinessAssetFile,
} from "@/lib/business-assets";
import { isMissingTableError } from "@/lib/prisma-errors";

function parseTags(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function GET() {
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
    const assets = await prisma.businessAsset.findMany({
      where: { workspaceId: membership.workspaceId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      assets.map((asset) => ({
        ...asset,
        previewUrl: buildBusinessAssetPublicUrl(asset),
      }))
    );
  } catch (error) {
    if (isMissingTableError(error, "BusinessAsset")) {
      return NextResponse.json(
        {
          error:
            "Business assets are not available yet because the latest database migration has not been applied.",
        },
        { status: 503 }
      );
    }

    throw error;
  }
}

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

  const formData = await req.formData();
  const file = formData.get("file");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const usageGuide = String(formData.get("usageGuide") || "").trim();
  const tags = parseTags(formData.get("tags"));

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 });
  }

  try {
    const uploaded = await uploadBusinessAssetFile({
      workspaceId: membership.workspaceId,
      file,
    });

    const asset = await prisma.businessAsset.create({
      data: {
        workspaceId: membership.workspaceId,
        title,
        description: description || null,
        usageGuide: usageGuide || null,
        assetType: "IMAGE",
        fileUrl: uploaded.fileUrl,
        fileName: uploaded.fileName,
        fileSize: uploaded.fileSize,
        mimeType: uploaded.mimeType,
        publicToken: generateBusinessAssetPublicToken(),
        tags,
      },
    });

    return NextResponse.json(
      {
        ...asset,
        previewUrl: buildBusinessAssetPublicUrl(asset),
      },
      { status: 201 }
    );
  } catch (uploadError) {
    if (isMissingTableError(uploadError, "BusinessAsset")) {
      return NextResponse.json(
        {
          error:
            "Business assets are not available yet because the latest database migration has not been applied.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error:
          uploadError instanceof Error
            ? uploadError.message
            : "Asset upload failed",
      },
      {
        status:
          uploadError instanceof Error &&
          (uploadError.message.includes("durable object storage") ||
            uploadError.message.includes("Supabase Storage"))
            ? 503
            : 400,
      }
    );
  }
}
