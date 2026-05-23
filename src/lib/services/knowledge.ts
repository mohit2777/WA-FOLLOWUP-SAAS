import { prisma } from "@/lib/db";
import {
  processCSVDocument,
  processTXTDocument,
  processTextDocument,
} from "@/lib/ai/rag";
import { readKnowledgeBaseFile } from "@/lib/knowledge-storage";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "knowledge" });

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

    if (doc.sourceType === "PDF") {
      throw new Error(
        "PDF knowledge uploads are no longer supported. Upload TXT or CSV content instead."
      );
    }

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
