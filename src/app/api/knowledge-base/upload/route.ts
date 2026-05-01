import { NextRequest, NextResponse } from "next/server";

import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { prisma } from "@/lib/db";
import {
  assertKnowledgeBaseStorageReady,
  hasSupabaseStorageConfig,
  saveKnowledgeBaseFile,
} from "@/lib/knowledge-storage";
import {
  ensureManagedStorageBucket,
  getSupabaseServiceClient,
} from "@/lib/supabase-storage";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { processKnowledgeDocument } from "@/lib/services/pipeline";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";
import { isStrictProductionStorageMode } from "@/lib/storage-safety";
import { MAX_KNOWLEDGE_BASE_FILE_BYTES } from "@/lib/knowledge-base/upload-limits";

export const maxDuration = 300;

const MAX_FILE_SIZE = MAX_KNOWLEDGE_BASE_FILE_BYTES;
const FILE_SOURCE_TYPES = new Map<string, "PDF" | "CSV" | "TXT">([
  ["application/pdf", "PDF"],
  ["text/csv", "CSV"],
  ["application/csv", "CSV"],
  ["application/vnd.ms-excel", "CSV"],
  ["text/plain", "TXT"],
]);

const logger = createLogger({ component: "knowledgeBaseUpload" });

function getSupabase() {
  return getSupabaseServiceClient();
}

export async function POST(req: NextRequest) {
  const requestId =
    req.headers.get("x-request-id") ||
    req.headers.get("x-vercel-id") ||
    createCorrelationId("kb_upload");
  const timer = logger.startTimer("knowledgeBaseUpload.post", {
    requestId,
    method: req.method,
    contentType: req.headers.get("content-type") || "",
    hasForwardedIp: Boolean(
      req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip")
    ),
  });

  try {
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = await checkRateLimit(getRateLimitKey(ip, "upload"), RATE_LIMITS.upload);
    if (!rl.allowed) {
      logger.warn("knowledgeBaseUpload.rateLimited", {
        requestId,
        resetAt: new Date(rl.resetAt).toISOString(),
      });
      return NextResponse.json(
        { error: "Too many uploads. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
            "x-request-id": requestId,
          },
        }
      );
    }

    const user = await getCurrentUser();
    if (!user) {
      logger.warn("knowledgeBaseUpload.unauthorized", { requestId });
      return NextResponse.json(
        { error: "Unauthorized", requestId },
        { status: 401, headers: { "x-request-id": requestId } }
      );
    }

    const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
    if (!membership) {
      logger.warn("knowledgeBaseUpload.workspaceAccessDenied", {
        requestId,
        userId: user.id,
        accessError: error,
      });
      return NextResponse.json(
        {
          error: error === "Forbidden" ? "Insufficient permissions" : "No workspace",
          requestId,
        },
        { status: error === "Forbidden" ? 403 : 404, headers: { "x-request-id": requestId } }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
      ? await readJsonPayload(req)
      : await readMultipartPayload(req);

    logger.info("knowledgeBaseUpload.payloadParsed", {
      requestId,
      workspaceId: membership.workspaceId,
      userId: user.id,
      uploadMode: payload.file ? "file" : "text",
      knowledgeBaseId: payload.knowledgeBaseId,
      title: payload.title,
      label: payload.label || null,
      guideLength: payload.guide?.length || 0,
      sourceType: payload.sourceType || null,
      hasInlineContent: Boolean(payload.content),
      inlineContentLength: payload.content?.length || 0,
      fileName: payload.file?.name || null,
      fileSize: payload.file?.size || null,
      fileType: payload.file?.type || null,
      declaredFileName: payload.fileName || null,
      declaredFileSize: payload.fileSize || null,
      declaredMimeType: payload.mimeType || null,
    });

    if (!payload.knowledgeBaseId || !payload.title) {
      logger.warn("knowledgeBaseUpload.invalidPayload", {
        requestId,
        hasKnowledgeBaseId: Boolean(payload.knowledgeBaseId),
        hasTitle: Boolean(payload.title),
      });
      return NextResponse.json(
        { error: "knowledgeBaseId and title are required", requestId },
        { status: 400, headers: { "x-request-id": requestId } }
      );
    }

    const kb = await prisma.knowledgeBase.findFirst({
      where: {
        id: payload.knowledgeBaseId,
        workspaceId: membership.workspaceId,
      },
    });
    if (!kb) {
      logger.warn("knowledgeBaseUpload.knowledgeBaseNotFound", {
        requestId,
        workspaceId: membership.workspaceId,
        knowledgeBaseId: payload.knowledgeBaseId,
      });
      return NextResponse.json(
        { error: "Knowledge base not found", requestId },
        { status: 404, headers: { "x-request-id": requestId } }
      );
    }

    const aiConfig = await prisma.aIConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
      select: {
        provider: true,
        apiKey: true,
        embeddingProvider: true,
        embeddingApiKey: true,
        embeddingModel: true,
      },
    });

    try {
      const embeddingConfig = await resolveEmbeddingConfig(
        membership.workspaceId,
        aiConfig
      );
      logger.info("knowledgeBaseUpload.embeddingConfigResolved", {
        requestId,
        workspaceId: membership.workspaceId,
        embeddingProvider: embeddingConfig.provider,
        embeddingModel: embeddingConfig.model,
      });
    } catch (error) {
      logger.error("knowledgeBaseUpload.embeddingConfigFailed", error, {
        requestId,
        workspaceId: membership.workspaceId,
      });
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Embeddings are not configured for this workspace.",
          requestId,
        },
        { status: 400, headers: { "x-request-id": requestId } }
      );
    }

    let fileUrl: string | undefined;
    let fileSize: number | undefined =
      typeof payload.fileSize === "number" ? payload.fileSize : undefined;
    let fileName: string | undefined = payload.fileName
      ? sanitizeFileName(payload.fileName)
      : undefined;
    let mimeType: string | undefined = payload.mimeType || undefined;
    let uploadedBuffer: Buffer | undefined;

    if (payload.file) {
      if (payload.file.size > MAX_FILE_SIZE) {
        logger.warn("knowledgeBaseUpload.fileTooLarge", {
          requestId,
          fileName: payload.file.name,
          fileSize: payload.file.size,
          maxFileSize: MAX_FILE_SIZE,
        });
        return NextResponse.json(
          { error: "File size must be under 10MB", requestId },
          { status: 400, headers: { "x-request-id": requestId } }
        );
      }

      const detectedSourceType = detectFileSourceType(payload.file);
      if (!detectedSourceType) {
        logger.warn("knowledgeBaseUpload.unsupportedFileType", {
          requestId,
          fileName: payload.file.name,
          fileType: payload.file.type || null,
        });
        return NextResponse.json(
          {
            error: "Only PDF, CSV, and TXT files are supported in this prototype.",
            requestId,
          },
          { status: 400, headers: { "x-request-id": requestId } }
        );
      }

      payload.sourceType = payload.sourceType || detectedSourceType;
      mimeType = payload.file.type || "application/octet-stream";
      fileName = sanitizeFileName(payload.file.name);
      const storagePath = `${membership.workspaceId}/${payload.knowledgeBaseId}/${Date.now()}-${fileName}`;

      const buffer = Buffer.from(await payload.file.arrayBuffer());
      uploadedBuffer = buffer;
      logger.info("knowledgeBaseUpload.fileBuffered", {
        requestId,
        workspaceId: membership.workspaceId,
        sourceType: payload.sourceType,
        fileName,
        fileSize: payload.file.size,
        mimeType,
        storagePath,
        bufferBytes: buffer.byteLength,
      });
      const uploadResult = await uploadKnowledgeFile({
        requestId,
        workspaceId: membership.workspaceId,
        knowledgeBaseId: payload.knowledgeBaseId,
        storagePath,
        buffer,
        mimeType,
        sourceType: payload.sourceType,
      });
      fileUrl = uploadResult.fileUrl;
      fileSize = payload.file.size;
      logger.info("knowledgeBaseUpload.fileStored", {
        requestId,
        workspaceId: membership.workspaceId,
        storage: uploadResult.storage,
        storagePath,
        fileUrl,
      });
    }

    if (!payload.sourceType) {
      logger.warn("knowledgeBaseUpload.missingSourceType", {
        requestId,
        workspaceId: membership.workspaceId,
      });
      return NextResponse.json(
        { error: "sourceType is required for raw text documents", requestId },
        { status: 400, headers: { "x-request-id": requestId } }
      );
    }

    const doc = await prisma.knowledgeDocument.create({
      data: {
        knowledgeBaseId: payload.knowledgeBaseId,
        title: payload.title,
        label: payload.label || null,
        guide: payload.guide || null,
        sourceType: payload.sourceType as any,
        content: payload.content || undefined,
        fileUrl,
        fileName,
        fileSize,
        mimeType,
        status: "PROCESSING",
      },
    });
    logger.info("knowledgeBaseUpload.documentCreated", {
      requestId,
      workspaceId: membership.workspaceId,
      documentId: doc.id,
      sourceType: doc.sourceType,
      hasFileUrl: Boolean(doc.fileUrl),
      fileName: doc.fileName,
      fileSize: doc.fileSize,
    });

    try {
      await processKnowledgeDocument({
        documentId: doc.id,
        workspaceId: membership.workspaceId,
        fileBuffer: uploadedBuffer,
        requestId,
      });
    } catch (error) {
      logger.error("knowledgeBaseUpload.documentProcessingFailed", error, {
        requestId,
        workspaceId: membership.workspaceId,
        documentId: doc.id,
        sourceType: doc.sourceType,
        fileName: doc.fileName,
        fileUrl: doc.fileUrl || null,
      });
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Document processing failed.",
          requestId,
        },
        { status: 500, headers: { "x-request-id": requestId } }
      );
    }

    const processedDoc = await prisma.knowledgeDocument.findUnique({
      where: { id: doc.id },
    });
    logger.info("knowledgeBaseUpload.documentProcessed", {
      requestId,
      workspaceId: membership.workspaceId,
      documentId: doc.id,
      finalStatus: processedDoc?.status || doc.status,
      chunkCount: processedDoc?.chunkCount || 0,
    });
    timer.success({
      requestId,
      workspaceId: membership.workspaceId,
      documentId: doc.id,
      sourceType: doc.sourceType,
      status: processedDoc?.status || doc.status,
    });

    return NextResponse.json(processedDoc || doc, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    logger.error("knowledgeBaseUpload.requestFailed", error, { requestId });
    const message =
      error instanceof Error
        ? error.message
        : "Knowledge base upload failed. Check storage configuration and try again.";
    const status =
      typeof message === "string" &&
      (message.includes("durable object storage") ||
        message.includes("Supabase Storage"))
        ? 503
        : 500;
    timer.fail(error, { requestId, status });
    return NextResponse.json(
      { error: message, requestId },
      { status, headers: { "x-request-id": requestId } }
    );
  }
}

async function readJsonPayload(req: NextRequest) {
  const body = await req.json();
  return {
    knowledgeBaseId: String(body.knowledgeBaseId || ""),
    title: String(body.title || ""),
    label: body.label ? String(body.label) : "",
    guide: body.guide ? String(body.guide) : "",
    sourceType: String(body.sourceType || "TEXT"),
    content: body.content ? String(body.content) : "",
    fileName: body.fileName ? String(body.fileName) : "",
    fileSize:
      typeof body.fileSize === "number" && Number.isFinite(body.fileSize)
        ? body.fileSize
        : null,
    mimeType: body.mimeType ? String(body.mimeType) : "",
    file: null as File | null,
  };
}

async function readMultipartPayload(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");

  return {
    knowledgeBaseId: String(formData.get("knowledgeBaseId") || ""),
    title: String(formData.get("title") || ""),
    label: String(formData.get("label") || ""),
    guide: String(formData.get("guide") || ""),
    sourceType: String(formData.get("sourceType") || ""),
    content: String(formData.get("content") || ""),
    fileName: "",
    fileSize: null as number | null,
    mimeType: "",
    file: file instanceof File ? file : null,
  };
}

function detectFileSourceType(file: File) {
  const byMimeType = FILE_SOURCE_TYPES.get(file.type);
  if (byMimeType) return byMimeType;

  const loweredName = file.name.toLowerCase();
  if (loweredName.endsWith(".pdf")) return "PDF";
  if (loweredName.endsWith(".csv")) return "CSV";
  if (loweredName.endsWith(".txt")) return "TXT";

  return null;
}

function sanitizeFileName(fileName: string) {
  return fileName
    .replace(/[/\\]/g, "_")
    .replace(/\.\./g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
}

async function uploadKnowledgeFile(input: {
  requestId: string;
  workspaceId: string;
  knowledgeBaseId: string;
  storagePath: string;
  buffer: Buffer;
  mimeType?: string;
  sourceType: string;
}) {
  assertKnowledgeBaseStorageReady();

  if (hasSupabaseStorageConfig()) {
    try {
      const sb = getSupabase();
      logger.debug("knowledgeBaseUpload.storageEnsureBucketStart", {
        requestId: input.requestId,
        workspaceId: input.workspaceId,
        bucket: "knowledge-base",
      });
      await ensureManagedStorageBucket("knowledge-base", sb);
      logger.debug("knowledgeBaseUpload.storageUploadStart", {
        requestId: input.requestId,
        workspaceId: input.workspaceId,
        knowledgeBaseId: input.knowledgeBaseId,
        bucket: "knowledge-base",
        storagePath: input.storagePath,
        mimeType: input.mimeType || "application/octet-stream",
        bufferBytes: input.buffer.byteLength,
        sourceType: input.sourceType,
      });
      const { error } = await sb.storage.from("knowledge-base").upload(input.storagePath, input.buffer, {
        contentType: input.mimeType || "application/octet-stream",
        upsert: false,
      });

      if (!error) {
        const { data: urlData } = sb.storage.from("knowledge-base").getPublicUrl(input.storagePath);
        logger.info("knowledgeBaseUpload.storageUploadSuccess", {
          requestId: input.requestId,
          workspaceId: input.workspaceId,
          bucket: "knowledge-base",
          storagePath: input.storagePath,
          fileUrl: urlData.publicUrl,
        });
        return { fileUrl: urlData.publicUrl, storage: "supabase" as const };
      }

      logger.error("knowledgeBaseUpload.storageUploadFailed", error, {
        requestId: input.requestId,
        workspaceId: input.workspaceId,
        bucket: "knowledge-base",
        storagePath: input.storagePath,
      });
      if (isStrictProductionStorageMode()) {
        throw new Error(
          `Knowledge-base upload to Supabase Storage failed: ${error.message}`
        );
      }

      logger.warn("knowledgeBaseUpload.storageFallbackLocal", {
        requestId: input.requestId,
        workspaceId: input.workspaceId,
        reason: error.message,
        storagePath: input.storagePath,
      });
    } catch (error) {
      if (isStrictProductionStorageMode()) {
        throw error;
      }
      logger.warn("knowledgeBaseUpload.storageUnavailableFallbackLocal", {
        requestId: input.requestId,
        workspaceId: input.workspaceId,
        storagePath: input.storagePath,
        error,
      });
    }
  }

  const localFile = await saveKnowledgeBaseFile(input.storagePath, input.buffer);
  logger.info("knowledgeBaseUpload.localStorageSaved", {
    requestId: input.requestId,
    workspaceId: input.workspaceId,
    storagePath: input.storagePath,
    fileUrl: localFile.fileUrl,
  });
  return {
    fileUrl: localFile.fileUrl,
    storage: "local" as const,
  };
}
