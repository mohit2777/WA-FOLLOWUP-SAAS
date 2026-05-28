import { prisma } from "@/lib/db";
import {
  formatKnowledgeMatches,
  searchKnowledgeBaseDetailed,
  processCSVDocument,
  processTXTDocument,
  processTextDocument,
} from "@/lib/ai/rag";
import { readKnowledgeBaseFile } from "@/lib/knowledge-storage";
import { createLogger } from "@/lib/logging";
import { isMissingColumnError } from "@/lib/prisma-errors";

const logger = createLogger({ component: "knowledge" });

export class KnowledgeOperationError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "knowledge_operation_failed") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function listKnowledgeOperationsOverview(workspaceId: string) {
  const bases = await prisma.knowledgeBase.findMany({
    where: { workspaceId },
    orderBy: { updatedAt: "desc" },
  });
  const documents = await readKnowledgeDocumentOverviewRows(workspaceId);
  const documentsByBase = new Map<string, KnowledgeDocumentOverviewRow[]>();
  for (const document of documents) {
    const existing = documentsByBase.get(document.knowledgeBaseId) || [];
    existing.push(document);
    documentsByBase.set(document.knowledgeBaseId, existing);
  }

  return bases.map((base) => {
    const baseDocuments = documentsByBase.get(base.id) || [];
    return {
      ...base,
      documents: baseDocuments,
      readiness: summarizeKnowledgeBaseReadiness(baseDocuments),
    };
  });
}

type KnowledgeDocumentOverviewRow = {
  id: string;
  knowledgeBaseId: string;
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  status: string;
  isActive: boolean;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  lastSearchedAt: Date | null;
  lastMatchedAt: Date | null;
};

async function readKnowledgeDocumentOverviewRows(workspaceId: string) {
  try {
    return await prisma.$queryRaw<KnowledgeDocumentOverviewRow[]>`
      SELECT
        d.id,
        d."knowledgeBaseId",
        d.title,
        d.label,
        d.guide,
        d."sourceType"::text AS "sourceType",
        d.status::text AS "status",
        d."isActive",
        d."chunkCount",
        d."createdAt",
        d."updatedAt",
        d."fileName",
        d."fileSize",
        d."mimeType",
        d."lastSearchedAt",
        d."lastMatchedAt"
      FROM "KnowledgeDocument" d
      INNER JOIN "KnowledgeBase" b ON b.id = d."knowledgeBaseId"
      WHERE b."workspaceId" = ${workspaceId}
      ORDER BY d."createdAt" DESC
    `;
  } catch (error) {
    if (!isMissingColumnError(error, "isActive", "lastSearchedAt", "lastMatchedAt")) {
      throw error;
    }

    logger.warn("readKnowledgeDocumentOverviewRows.legacySchemaFallback", {
      workspaceId,
      error,
    });
    const bases = await prisma.knowledgeBase.findMany({
      where: { workspaceId },
      include: {
        documents: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return bases.flatMap((base) =>
      base.documents.map((document) => ({
        id: document.id,
        knowledgeBaseId: document.knowledgeBaseId,
        title: document.title,
        label: document.label,
        guide: document.guide,
        sourceType: String(document.sourceType),
        status: String(document.status),
        isActive: true,
        chunkCount: document.chunkCount,
        createdAt: document.createdAt,
        updatedAt: document.createdAt,
        fileName: document.fileName,
        fileSize: document.fileSize,
        mimeType: document.mimeType,
        lastSearchedAt: null,
        lastMatchedAt: null,
      }))
    );
  }
}

export async function searchKnowledgeForOperations(input: {
  workspaceId: string;
  query: string;
  labels?: string[];
  topK?: number;
}) {
  const query = input.query.trim();
  if (!query) {
    throw new KnowledgeOperationError("Search question is required.", 400, "missing_query");
  }

  const matches = await searchKnowledgeBaseDetailed(input.workspaceId, query, {
    labels: input.labels || [],
    topK: Math.max(1, Math.min(8, input.topK || 5)),
  });

  return {
    query,
    answerable: matches.length > 0,
    noMatchPolicy:
      matches.length > 0
        ? null
        : "Priya must not invent the answer. She should say the team will verify it, then ask one safe next question or request handoff.",
    matchCount: matches.length,
    context: formatKnowledgeMatches(matches),
    matches: matches.map((match) => ({
      documentId: match.documentId,
      chunkId: match.chunkId,
      chunkIndex: match.chunkIndex,
      title: match.title,
      label: match.label,
      guide: match.guide,
      sourceType: match.sourceType,
      fileName: match.fileName,
      similarity: match.similarity,
      contentPreview: match.content.replace(/\s+/g, " ").slice(0, 520),
    })),
  };
}

export async function updateKnowledgeDocument(input: {
  workspaceId: string;
  documentId: string;
  title?: string | null;
  label?: string | null;
  guide?: string | null;
  content?: string | null;
  isActive?: boolean;
  requestId?: string;
}) {
  const document = await getKnowledgeDocumentForOperation(
    input.workspaceId,
    input.documentId
  );
  const updateData: Record<string, unknown> = {};

  if (typeof input.title === "string") {
    const title = input.title.trim();
    if (!title) {
      throw new KnowledgeOperationError("Document title is required.", 400, "missing_title");
    }
    updateData.title = title;
  }

  if (input.label !== undefined) {
    updateData.label = input.label?.trim() || null;
  }
  if (input.guide !== undefined) {
    updateData.guide = input.guide?.trim() || null;
  }
  if (typeof input.isActive === "boolean") {
    updateData.isActive = input.isActive;
  }

  const content = typeof input.content === "string" ? input.content.trim() : null;
  const shouldReprocessContent = input.content !== undefined;
  if (shouldReprocessContent) {
    if (document.sourceType !== "TEXT") {
      throw new KnowledgeOperationError(
        "Only raw text documents can be edited inline. Re-upload CSV or TXT documents.",
        400,
        "file_document_content_edit_not_supported"
      );
    }
    if (!content) {
      throw new KnowledgeOperationError("Document content is required.", 400, "missing_content");
    }
    updateData.content = content;
    updateData.status = "PROCESSING";
  }

  if (Object.keys(updateData).length === 0) {
    return document;
  }

  await prisma.knowledgeDocument.update({
    where: { id: input.documentId },
    data: updateData,
  });

  if (shouldReprocessContent) {
    await processKnowledgeDocument({
      workspaceId: input.workspaceId,
      documentId: input.documentId,
      requestId: input.requestId,
      preserveExistingOnFailure: true,
    });
  }

  return getKnowledgeDocumentForOperation(input.workspaceId, input.documentId);
}

export async function reprocessKnowledgeDocument(input: {
  workspaceId: string;
  documentId: string;
  requestId?: string;
}) {
  await getKnowledgeDocumentForOperation(input.workspaceId, input.documentId);
  await prisma.knowledgeDocument.update({
    where: { id: input.documentId },
    data: { status: "PROCESSING" },
  });

  await processKnowledgeDocument({
    workspaceId: input.workspaceId,
    documentId: input.documentId,
    requestId: input.requestId,
    preserveExistingOnFailure: true,
  });

  return getKnowledgeDocumentForOperation(input.workspaceId, input.documentId);
}

export async function deleteKnowledgeDocument(input: {
  workspaceId: string;
  documentId: string;
}) {
  await getKnowledgeDocumentForOperation(input.workspaceId, input.documentId);
  await prisma.knowledgeDocument.delete({
    where: { id: input.documentId },
  });

  return { deleted: true };
}

export async function processKnowledgeDocument(data: {
  documentId: string;
  workspaceId: string;
  fileBuffer?: Buffer;
  requestId?: string;
  preserveExistingOnFailure?: boolean;
}) {
  const timer = logger.startTimer("processKnowledgeDocument", {
    requestId: data.requestId,
    workspaceId: data.workspaceId,
    documentId: data.documentId,
    hasInlineFileBuffer: Boolean(data.fileBuffer),
    inlineFileBufferBytes: data.fileBuffer?.byteLength || 0,
    preserveExistingOnFailure: Boolean(data.preserveExistingOnFailure),
  });
  let previousDocumentState: {
    status: "PROCESSING" | "READY" | "FAILED";
    chunkCount: number;
  } | null = null;

  try {
    const documentWorkspaceWhere = {
      id: data.documentId,
      knowledgeBase: { workspaceId: data.workspaceId },
    };
    const doc = await prisma.knowledgeDocument.findFirst({
      where: documentWorkspaceWhere,
      include: { knowledgeBase: true },
    });
    if (!doc) throw new Error("Document not found in workspace");

    previousDocumentState = {
      status: doc.status,
      chunkCount: doc.chunkCount,
    };
    logger.info("processKnowledgeDocument.documentLoaded", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      hasFileUrl: Boolean(doc.fileUrl),
      hasInlineContent: Boolean(doc.content),
      currentStatus: doc.status,
    });

    const processOptions = {
      title: doc.title,
      label: doc.label,
      guide: doc.guide,
      sourceType: doc.sourceType,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
    };

    if (doc.sourceType === "TEXT" && doc.content) {
      logger.info("processKnowledgeDocument.textProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        contentLength: doc.content.length,
      });
      await processTextDocument(doc.id, doc.content, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "CSV" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.csvContentFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processCSVDocument(doc.id, Buffer.from(doc.content, "utf8"), processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_csv_content",
      });
      return;
    }

    if (doc.sourceType === "TXT" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.txtContentFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processTXTDocument(doc.id, Buffer.from(doc.content, "utf8"), processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_txt_content",
      });
      return;
    }

    if (doc.sourceType === "CSV" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("CSV file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.csvProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processCSVDocument(doc.id, buffer, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "TXT" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("TXT file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.txtProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processTXTDocument(doc.id, buffer, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    throw new Error("Document content is missing or unsupported for processing.");
  } catch (error) {
    const shouldRestoreExisting =
      data.preserveExistingOnFailure &&
      previousDocumentState?.status === "READY" &&
      previousDocumentState.chunkCount > 0;
    const restoredDocumentState = shouldRestoreExisting
      ? previousDocumentState
      : null;
    await prisma.knowledgeDocument.updateMany({
      where: {
        id: data.documentId,
        knowledgeBase: { workspaceId: data.workspaceId },
      },
      data: restoredDocumentState
        ? {
            status: restoredDocumentState.status,
            chunkCount: restoredDocumentState.chunkCount,
          }
        : { status: "FAILED" },
    });
    logger.error("processKnowledgeDocument.failed", error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      preservedExistingChunks: shouldRestoreExisting,
    });
    timer.fail(error, {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
    });
    throw error;
  }
}

async function getKnowledgeDocumentForOperation(
  workspaceId: string,
  documentId: string
) {
  const document = await prisma.knowledgeDocument.findFirst({
    where: {
      id: documentId,
      knowledgeBase: { workspaceId },
    },
  });

  if (!document) {
    throw new KnowledgeOperationError(
      "Knowledge document not found.",
      404,
      "knowledge_document_not_found"
    );
  }

  return document;
}

function summarizeKnowledgeBaseReadiness(
  documents: Array<{
    status: string;
    isActive?: boolean;
    lastMatchedAt?: Date | null;
  }>
) {
  const active = documents.filter((document) => document.isActive !== false);
  const ready = active.filter((document) => document.status === "READY");
  const failed = active.filter((document) => document.status === "FAILED");
  const processing = active.filter((document) => document.status === "PROCESSING");
  const unused = ready.filter((document) => !document.lastMatchedAt);

  return {
    activeDocuments: active.length,
    readyDocuments: ready.length,
    failedDocuments: failed.length,
    processingDocuments: processing.length,
    unusedReadyDocuments: unused.length,
    searchable: ready.length > 0,
  };
}
