import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { readBusinessAssetFile } from "@/lib/business-asset-storage";
import { isMissingTableError } from "@/lib/prisma-errors";
import { safeContentDispositionInline } from "@/lib/upload-validation";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  let asset;
  try {
    asset = await prisma.businessAsset.findUnique({
      where: { publicToken: token },
      select: {
        fileUrl: true,
        mimeType: true,
        fileName: true,
        isActive: true,
      },
    });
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

  if (!asset || !asset.isActive) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  try {
    const buffer = await readBusinessAssetFile(asset.fileUrl);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType || "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": safeContentDispositionInline(asset.fileName),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to read asset file",
      },
      { status: 500 }
    );
  }
}
