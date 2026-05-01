import { prisma } from "@/lib/db";
import {
  assertBusinessAssetStorageReady,
  isLocalBusinessAssetUrl,
  saveBusinessAssetFile,
} from "@/lib/business-asset-storage";
import { hasSupabaseStorageConfig } from "@/lib/knowledge-storage";
import {
  ensureManagedStorageBucket,
  getSupabaseServiceClient,
} from "@/lib/supabase-storage";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { refreshLeadMemory } from "@/lib/automation/memory";
import { createLogger } from "@/lib/logging";
import { isMissingTableError } from "@/lib/prisma-errors";
import { isStrictProductionStorageMode } from "@/lib/storage-safety";

const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024;
const logger = createLogger({ component: "businessAssets" });

function getSupabase() {
  return getSupabaseServiceClient();
}

function getAppBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

export function isSupportedBusinessAssetImage(file: File) {
  const mimeType = (file.type || "").toLowerCase();
  if (mimeType === "image/jpeg" || mimeType === "image/png" || mimeType === "image/webp") {
    return true;
  }

  const loweredName = file.name.toLowerCase();
  return (
    loweredName.endsWith(".jpg") ||
    loweredName.endsWith(".jpeg") ||
    loweredName.endsWith(".png") ||
    loweredName.endsWith(".webp")
  );
}

export async function uploadBusinessAssetFile(input: {
  workspaceId: string;
  file: File;
}) {
  assertBusinessAssetStorageReady();

  if (input.file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error("Image size must be under 10MB");
  }

  if (!isSupportedBusinessAssetImage(input.file)) {
    throw new Error("Only JPG, PNG, and WEBP images are supported.");
  }

  const fileName = sanitizeFileName(input.file.name);
  const storagePath = `${input.workspaceId}/${Date.now()}-${fileName}`;
  const mimeType = input.file.type || "application/octet-stream";
  const buffer = Buffer.from(await input.file.arrayBuffer());

  if (hasSupabaseStorageConfig()) {
    try {
      const sb = getSupabase();
      await ensureManagedStorageBucket("business-assets", sb);
      const { error } = await sb.storage.from("business-assets").upload(storagePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

      if (!error) {
        const { data } = sb.storage.from("business-assets").getPublicUrl(storagePath);
        return {
          fileUrl: data.publicUrl,
          fileName,
          fileSize: input.file.size,
          mimeType,
        };
      }

      if (isStrictProductionStorageMode()) {
        throw new Error(
          `Business-asset upload to Supabase Storage failed: ${error.message}`
        );
      }
    } catch {
      if (isStrictProductionStorageMode()) {
        throw new Error(
          "Business-asset upload could not reach Supabase Storage, and local fallback is disabled in hosted production."
        );
      }
    }
  }

  const localFile = await saveBusinessAssetFile(storagePath, buffer);
  return {
    fileUrl: localFile.fileUrl,
    fileName,
    fileSize: input.file.size,
    mimeType,
  };
}

export async function listWorkspaceAssetCatalog(workspaceId: string) {
  try {
    return await prisma.businessAsset.findMany({
      where: {
        workspaceId,
        isActive: true,
        assetType: "IMAGE",
      },
      select: {
        id: true,
        title: true,
        description: true,
        usageGuide: true,
        tags: true,
        mimeType: true,
        publicToken: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
  } catch (error) {
    if (isMissingTableError(error, "BusinessAsset")) {
      logger.warn("listWorkspaceAssetCatalog.skippedMissingTable", {
        workspaceId,
      });
      return [];
    }

    throw error;
  }
}

export function buildAssetCatalogText(
  assets: Array<{
    id: string;
    title: string;
    description: string | null;
    usageGuide: string | null;
    tags: string[];
  }>
) {
  if (assets.length === 0) {
    return "No business images are available.";
  }

  return assets
    .map((asset) => {
      const parts = [`- ${asset.id}: ${asset.title}`];
      if (asset.description) {
        parts.push(`Description: ${asset.description}`);
      }
      if (asset.usageGuide) {
        parts.push(`Usage: ${asset.usageGuide}`);
      }
      if (asset.tags.length > 0) {
        parts.push(`Tags: ${asset.tags.join(", ")}`);
      }
      return parts.join(" | ");
    })
    .join("\n");
}

export function buildBusinessAssetPublicUrl(asset: {
  fileUrl: string;
  publicToken: string;
}) {
  if (!isLocalBusinessAssetUrl(asset.fileUrl)) {
    return asset.fileUrl;
  }

  return `${getAppBaseUrl()}/api/assets/public/${asset.publicToken}`;
}

export async function sendBusinessAssetMessage(input: {
  workspaceId: string;
  leadId: string;
  conversationId?: string | null;
  assetId: string;
  to: string;
  client: {
    sendImageMessage: (to: string, imageUrl: string, caption?: string) => Promise<string>;
  };
  caption?: string | null;
  sendMode: string;
}) {
  let asset;
  try {
    asset = await prisma.businessAsset.findFirst({
      where: {
        id: input.assetId,
        workspaceId: input.workspaceId,
        isActive: true,
        assetType: "IMAGE",
      },
    });
  } catch (error) {
    if (isMissingTableError(error, "BusinessAsset")) {
      logger.warn("sendBusinessAssetMessage.missingTable", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        assetId: input.assetId,
        sendMode: input.sendMode,
      });
      throw new Error(
        "Business assets are not available yet because the latest database migration has not been applied."
      );
    }

    throw error;
  }

  if (!asset) {
    throw new Error("Business asset not found");
  }

  const publicUrl = buildBusinessAssetPublicUrl(asset);
  const externalMessageId = await input.client.sendImageMessage(
    input.to,
    publicUrl,
    input.caption || undefined
  );

  const outbound = await createOutboundMessageRecord({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    conversationId: input.conversationId || null,
    externalMessageId,
    sendMode: input.sendMode,
    content: input.caption || asset.title,
    variableData: {
      assetId: asset.id,
      assetTitle: asset.title,
      assetUrl: publicUrl,
      caption: input.caption || null,
      mediaType: "image",
    },
  });

  if (input.conversationId) {
    await prisma.message.create({
      data: {
        conversationId: input.conversationId,
        role: "ASSISTANT",
        content: input.caption || asset.title,
        whatsappMsgId: externalMessageId,
        metadata: {
          source: input.sendMode,
          assetId: asset.id,
          assetTitle: asset.title,
          assetUrl: publicUrl,
          mediaType: "image",
        },
      },
    });
  }

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "light",
  });

  return {
    asset,
    externalMessageId,
    publicUrl,
  };
}

function sanitizeFileName(fileName: string) {
  return fileName
    .replace(/[/\\]/g, "_")
    .replace(/\.\./g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
}
