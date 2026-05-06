/**
 * Knowledge Document Processing Service — handles RAG document processing.
 * Extracted from pipeline.ts for module separation.
 */

import { prisma } from "@/lib/db";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import {
  processTextDocument,
  processPDFDocument,
  processCSVDocument,
  processTXTDocument,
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
    const doc = await prisma.knowledgeDocument.findUnique({
      where: { id: data.documentId },
      include: { knowledgeBase: true },
    });
    if (!doc) throw new Error("Document not found");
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

    const aiConfig = await prisma.aIConfig.findUnique({
      where: { workspaceId: data.workspaceId },
      select: {
        provider: true,
        apiKey: true,
        embeddingProvider: true,
        embeddingApiKey: true,
        embeddingModel: true,
      },
    });

    const embeddingConfig = await resolveEmbeddingConfig(data.workspaceId, aiConfig);
    logger.info("processKnowledgeDocument.embeddingConfigResolved", {
      requestId: data.requestId,
      workspaceId: data.workspaceId,
      documentId: data.documentId,
      embeddingProvider: embeddingConfig.provider,
      embeddingModel: embeddingConfig.model,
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
      await processTextDocument(doc.id, doc.content, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
      });
      return;
    }

    if (doc.sourceType === "PDF" && doc.content && !data.fileBuffer && !doc.fileUrl) {
      logger.info("processKnowledgeDocument.pdfTextFallbackStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        contentLength: doc.content.length,
        fileName: doc.fileName || null,
        mimeType: doc.mimeType || null,
      });
      await processTextDocument(doc.id, doc.content, embeddingConfig, {
        ...processOptions,
        sourceType: "PDF",
      });
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_pdf_text",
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
      await processCSVDocument(
        doc.id,
        Buffer.from(doc.content, "utf8"),
        embeddingConfig,
        processOptions
      );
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
      await processTXTDocument(
        doc.id,
        Buffer.from(doc.content, "utf8"),
        embeddingConfig,
        processOptions
      );
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        fallbackMode: "inline_txt_content",
      });
      return;
    }

    if (doc.sourceType === "PDF" && (data.fileBuffer || doc.fileUrl)) {
      const buffer =
        data.fileBuffer ||
        (doc.fileUrl ? await readKnowledgeBaseFile(doc.fileUrl) : null);
      if (!buffer) {
        throw new Error("PDF file data is missing for processing.");
      }
      logger.info("processKnowledgeDocument.pdfProcessingStart", {
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
        bufferSource: data.fileBuffer ? "inline" : "storage",
        bufferBytes: buffer.byteLength,
        fileUrl: data.fileBuffer ? null : doc.fileUrl || null,
      });
      await processPDFDocument(doc.id, buffer, embeddingConfig, processOptions);
      timer.success({
        requestId: data.requestId,
        workspaceId: data.workspaceId,
        documentId: data.documentId,
        sourceType: doc.sourceType,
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
      await processCSVDocument(doc.id, buffer, embeddingConfig, processOptions);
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
      await processTXTDocument(doc.id, buffer, embeddingConfig, processOptions);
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
      where: { id: data.documentId },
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
