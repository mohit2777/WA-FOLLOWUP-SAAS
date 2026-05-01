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
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { processKnowledgeDocument } from "@/lib/services/pipeline";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";
import { isStrictProductionStorageMode } from "@/lib/storage-safety";

export const maxDuration = 300;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const FILE_SOURCE_TYPES = new Map<string, "PDF" | "CSV" | "TXT">([
  ["application/pdf", "PDF"],
  ["text/csv", "CSV"],
  ["application/csv", "CSV"],
  ["application/vnd.ms-excel", "CSV"],
  ["text/plain", "TXT"],
]);

function getSupabase() {
  return getSupabaseServiceClient();
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const rl = await checkRateLimit(getRateLimitKey(ip, "upload"), RATE_LIMITS.upload);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
          },
        }
      );
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
    if (!membership) {
      return NextResponse.json(
        { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
        { status: error === "Forbidden" ? 403 : 404 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
      ? await readJsonPayload(req)
      : await readMultipartPayload(req);

    if (!payload.knowledgeBaseId || !payload.title) {
      return NextResponse.json(
        { error: "knowledgeBaseId and title are required" },
        { status: 400 }
      );
    }

    const kb = await prisma.knowledgeBase.findFirst({
      where: {
        id: payload.knowledgeBaseId,
        workspaceId: membership.workspaceId,
      },
    });
    if (!kb) {
      return NextResponse.json({ error: "Knowledge base not found" }, { status: 404 });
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
      await resolveEmbeddingConfig(membership.workspaceId, aiConfig);
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Embeddings are not configured for this workspace.",
        },
        { status: 400 }
      );
    }

    let fileUrl: string | undefined;
    let fileSize: number | undefined;
    let fileName: string | undefined;
    let mimeType: string | undefined;
    let uploadedBuffer: Buffer | undefined;

    if (payload.file) {
      if (payload.file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: "File size must be under 10MB" }, { status: 400 });
      }

      const detectedSourceType = detectFileSourceType(payload.file);
      if (!detectedSourceType) {
        return NextResponse.json(
          { error: "Only PDF, CSV, and TXT files are supported in this prototype." },
          { status: 400 }
        );
      }

      payload.sourceType = payload.sourceType || detectedSourceType;
      mimeType = payload.file.type || "application/octet-stream";
      fileName = sanitizeFileName(payload.file.name);
      const storagePath = `${membership.workspaceId}/${payload.knowledgeBaseId}/${Date.now()}-${fileName}`;

      const buffer = Buffer.from(await payload.file.arrayBuffer());
      uploadedBuffer = buffer;
      const uploadResult = await uploadKnowledgeFile(storagePath, buffer, mimeType);
      fileUrl = uploadResult.fileUrl;
      fileSize = payload.file.size;
    }

    if (!payload.sourceType) {
      return NextResponse.json(
        { error: "sourceType is required for raw text documents" },
        { status: 400 }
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

    try {
      await processKnowledgeDocument({
        documentId: doc.id,
        workspaceId: membership.workspaceId,
        fileBuffer: uploadedBuffer,
      });
    } catch (error) {
      console.error("Document processing error:", error);
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Document processing failed.",
        },
        { status: 500 }
      );
    }

    const processedDoc = await prisma.knowledgeDocument.findUnique({
      where: { id: doc.id },
    });

    return NextResponse.json(processedDoc || doc, { status: 201 });
  } catch (error) {
    console.error("Knowledge base upload error:", error);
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
    return NextResponse.json(
      { error: message },
      { status }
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

async function uploadKnowledgeFile(
  storagePath: string,
  buffer: Buffer,
  mimeType?: string
) {
  assertKnowledgeBaseStorageReady();

  if (hasSupabaseStorageConfig()) {
    try {
      const sb = getSupabase();
      await ensureManagedStorageBucket("knowledge-base", sb);
      const { error } = await sb.storage.from("knowledge-base").upload(storagePath, buffer, {
        contentType: mimeType || "application/octet-stream",
        upsert: false,
      });

      if (!error) {
        const { data: urlData } = sb.storage.from("knowledge-base").getPublicUrl(storagePath);
        return { fileUrl: urlData.publicUrl, storage: "supabase" as const };
      }

      if (isStrictProductionStorageMode()) {
        throw new Error(
          `Knowledge-base upload to Supabase Storage failed: ${error.message}`
        );
      }

      console.warn("Supabase upload failed, falling back to local storage:", error.message);
    } catch (error) {
      if (isStrictProductionStorageMode()) {
        throw error;
      }
      console.warn("Supabase upload unavailable, falling back to local storage:", error);
    }
  }

  const localFile = await saveKnowledgeBaseFile(storagePath, buffer);
  return {
    fileUrl: localFile.fileUrl,
    storage: "local" as const,
  };
}
