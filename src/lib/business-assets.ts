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
import crypto from "crypto";
import {
  inspectImageFileBuffer,
  normalizeFileNameExtension,
} from "@/lib/upload-validation";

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

export async function uploadBusinessAssetFile(input: {
  workspaceId: string;
  file: File;
}) {
  assertBusinessAssetStorageReady();

  if (input.file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error("Image size must be under 10MB");
  }

  const buffer = Buffer.from(await input.file.arrayBuffer());
  const inspectedImage = inspectImageFileBuffer(buffer);

  if (!inspectedImage) {
    throw new Error("Image content must be a valid JPG, PNG, or WEBP file.");
  }

  const fileName = normalizeFileNameExtension(
    input.file.name,
    inspectedImage.extension,
    "asset"
  );
  const storagePath = `${input.workspaceId}/${Date.now()}-${fileName}`;
  const mimeType = inspectedImage.mimeType;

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

export function generateBusinessAssetPublicToken() {
  return crypto.randomBytes(24).toString("base64url");
}

export async function listWorkspaceAssetCatalog(
  workspaceId: string,
  options: {
    query?: string;
    tagHints?: string[];
    limit?: number;
  } = {}
) {
  const query = normalizeAssetSearchText(options.query);
  const tagHints = (options.tagHints || [])
    .map((tag) => normalizeAssetSearchText(tag))
    .filter(Boolean);
  const hasSearch = Boolean(query || tagHints.length > 0);
  const limit = Math.max(1, Math.min(50, options.limit || (hasSearch ? 12 : 20)));

  try {
    const assets = await prisma.businessAsset.findMany({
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
      take: hasSearch ? 100 : limit,
    });

    if (!hasSearch) {
      return assets;
    }

    return assets
      .map((asset) => ({
        asset,
        score: scoreAssetSearchMatch(asset, query, tagHints),
      }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, limit)
      .map((entry) => entry.asset);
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

export async function getWorkspaceAssetCatalogItem(
  workspaceId: string,
  assetId: string
) {
  try {
    return await prisma.businessAsset.findFirst({
      where: {
        id: assetId,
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
    });
  } catch (error) {
    if (isMissingTableError(error, "BusinessAsset")) {
      logger.warn("getWorkspaceAssetCatalogItem.skippedMissingTable", {
        workspaceId,
        assetId,
      });
      return null;
    }

    throw error;
  }
}

function normalizeAssetSearchText(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function scoreAssetSearchMatch(
  asset: {
    title: string;
    description: string | null;
    usageGuide: string | null;
    tags: string[];
  },
  query: string,
  tagHints: string[]
) {
  const normalizedTitle = normalizeAssetSearchText(asset.title);
  const normalizedTags = asset.tags.map((tag) => normalizeAssetSearchText(tag));
  const haystack = normalizeAssetSearchText(
    [
      asset.title,
      asset.description || "",
      asset.usageGuide || "",
      ...asset.tags,
    ].join(" ")
  );

  let score = 0;

  if (query) {
    if (normalizedTitle === query) score += 8;
    if (normalizedTitle.includes(query)) score += 5;
    if (normalizedTags.some((tag) => tag === query)) score += 4;
    if (haystack.includes(query)) score += 3;

    for (const token of query.split(" ").filter((part) => part.length > 2)) {
      if (normalizedTitle.includes(token)) score += 2;
      if (normalizedTags.some((tag) => tag.includes(token))) score += 1.5;
      if (haystack.includes(token)) score += 1;
    }
  }

  for (const hint of tagHints) {
    if (normalizedTags.some((tag) => tag === hint)) score += 4;
    if (normalizedTitle.includes(hint)) score += 3;
    if (haystack.includes(hint)) score += 2;
  }

  return score;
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

  await createOutboundMessageRecord({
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
