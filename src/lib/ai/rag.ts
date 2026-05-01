import { Prisma } from "@prisma/client";
import pdf from "pdf-parse";

import { prisma } from "@/lib/db";
import { generateEmbedding, generateEmbeddings } from "@/lib/ai/llm";
import type { ResolvedEmbeddingConfig } from "@/lib/ai/embeddings";
import { shouldUseMockService } from "@/lib/mock-mode";

const CHUNK_SIZE = 700;
const CHUNK_OVERLAP = 100;
const DEFAULT_MIN_SIMILARITY = 0.58;

export interface DocumentProcessingOptions {
  title?: string;
  label?: string | null;
  guide?: string | null;
  sourceType?: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface KnowledgeMatch {
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  content: string;
  similarity: number;
}

export async function processTextDocument(
  documentId: string,
  text: string,
  embeddingConfig: ResolvedEmbeddingConfig,
  options: DocumentProcessingOptions = {}
) {
  try {
    const normalized = normalizeText(text);
    const chunks = splitIntoChunks(normalized, CHUNK_SIZE, CHUNK_OVERLAP);
    const embeddings = await generateEmbeddings(embeddingConfig, chunks);

    if (embeddings.length !== chunks.length) {
      throw new Error(
        `Embedding count mismatch while processing document ${documentId}.`
      );
    }

    await prisma.documentChunk.deleteMany({
      where: { documentId },
    });

    for (let i = 0; i < chunks.length; i += 1) {
      const vectorLiteral = toVectorLiteral(embeddings[i]);

      await prisma.$executeRaw`
        INSERT INTO "DocumentChunk" (id, "documentId", content, embedding, metadata, "chunkIndex")
        VALUES (
          ${`chunk_${documentId}_${i}`},
          ${documentId},
          ${chunks[i]},
          ${vectorLiteral}::vector,
          ${JSON.stringify(buildChunkMetadata(i, chunks.length, options))}::jsonb,
          ${i}
        )
      `;
    }

    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: {
        status: "READY",
        chunkCount: chunks.length,
      },
    });
  } catch (error) {
    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function processPDFDocument(
  documentId: string,
  pdfBuffer: Buffer,
  embeddingConfig: ResolvedEmbeddingConfig,
  options: DocumentProcessingOptions = {}
) {
  const data = await pdf(pdfBuffer);
  if (!data.text || !data.text.trim()) {
    throw new Error(
      "PDF text extraction returned no readable text. Try a text-based PDF instead of an image-only scan."
    );
  }
  await processTextDocument(documentId, data.text, embeddingConfig, {
    ...options,
    sourceType: options.sourceType || "PDF",
  });
}

export async function processCSVDocument(
  documentId: string,
  csvBuffer: Buffer,
  embeddingConfig: ResolvedEmbeddingConfig,
  options: DocumentProcessingOptions = {}
) {
  const csvText = csvBuffer.toString("utf8");
  const rows = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const normalizedRows = rows.map((row, index) => `Row ${index + 1}: ${row}`);

  await processTextDocument(
    documentId,
    normalizedRows.join("\n"),
    embeddingConfig,
    {
      ...options,
      sourceType: options.sourceType || "CSV",
    }
  );
}

export async function processTXTDocument(
  documentId: string,
  textBuffer: Buffer,
  embeddingConfig: ResolvedEmbeddingConfig,
  options: DocumentProcessingOptions = {}
) {
  await processTextDocument(documentId, textBuffer.toString("utf8"), embeddingConfig, {
    ...options,
    sourceType: options.sourceType || "TXT",
  });
}

export async function searchKnowledgeBaseDetailed(
  workspaceId: string,
  query: string,
  embeddingConfig: ResolvedEmbeddingConfig,
  options: {
    topK?: number;
    minSimilarity?: number;
    labels?: string[];
  } = {}
): Promise<KnowledgeMatch[]> {
  if (shouldUseMockService(embeddingConfig.apiKey)) {
    return searchKnowledgeBaseLexical(workspaceId, query, options);
  }

  const queryEmbedding = await generateEmbedding(embeddingConfig, query);
  const vectorLiteral = toVectorLiteral(queryEmbedding);
  const labels = normalizeLabels(options.labels);
  const topK = options.topK || 6;
  const minSimilarity = options.minSimilarity ?? DEFAULT_MIN_SIMILARITY;

  const labelClause =
    labels.length > 0
      ? Prisma.sql`AND LOWER(COALESCE(kd.label, '')) IN (${Prisma.join(
          labels.map((label) => label.toLowerCase())
        )})`
      : Prisma.empty;

  const rows = await prisma.$queryRaw<
    Array<{
      title: string;
      label: string | null;
      guide: string | null;
      sourceType: string;
      content: string;
      similarity: number;
    }>
  >`
    SELECT
      kd.title,
      kd.label,
      kd.guide,
      kd."sourceType",
      dc.content,
      1 - (dc.embedding <=> ${vectorLiteral}::vector) AS similarity
    FROM "DocumentChunk" dc
    JOIN "KnowledgeDocument" kd ON dc."documentId" = kd.id
    JOIN "KnowledgeBase" kb ON kd."knowledgeBaseId" = kb.id
    WHERE kb."workspaceId" = ${workspaceId}
      AND kd.status = 'READY'
      AND dc.embedding IS NOT NULL
      ${labelClause}
    ORDER BY dc.embedding <=> ${vectorLiteral}::vector
    LIMIT ${topK}
  `;

  const filtered = rows.filter((row) => row.similarity >= minSimilarity);
  return (filtered.length > 0 ? filtered : rows.slice(0, Math.min(3, rows.length))).map(
    (row) => ({
      title: row.title,
      label: row.label,
      guide: row.guide,
      sourceType: row.sourceType,
      content: row.content,
      similarity: row.similarity,
    })
  );
}

async function searchKnowledgeBaseLexical(
  workspaceId: string,
  query: string,
  options: {
    topK?: number;
    minSimilarity?: number;
    labels?: string[];
  }
): Promise<KnowledgeMatch[]> {
  const labels = normalizeLabels(options.labels).map((label) => label.toLowerCase());
  const topK = options.topK || 6;
  const queryTokens = tokenizeForSearch(query);

  const chunks = await prisma.documentChunk.findMany({
    where: {
      document: {
        knowledgeBase: { workspaceId },
        status: "READY",
      },
    },
    include: {
      document: {
        select: {
          title: true,
          label: true,
          guide: true,
          sourceType: true,
        },
      },
    },
    take: 200,
  });

  const matches = chunks
    .map((chunk): KnowledgeMatch | null => {
      if (
        labels.length > 0 &&
        !labels.includes((chunk.document.label || "").toLowerCase())
      ) {
        return null;
      }

      const haystack = [
        chunk.document.title,
        chunk.document.label || "",
        chunk.document.guide || "",
        chunk.content,
      ]
        .join(" ")
        .toLowerCase();

      const score = scoreLexicalMatch(haystack, query.toLowerCase(), queryTokens);

      return {
        title: chunk.document.title,
        label: chunk.document.label,
        guide: chunk.document.guide,
        sourceType: String(chunk.document.sourceType),
        content: chunk.content,
        similarity: score,
      };
    })
    .filter((match): match is NonNullable<typeof match> => match !== null)
    .filter((match) => match.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);

  return matches;
}

export async function searchKnowledgeBase(
  workspaceId: string,
  query: string,
  embeddingConfig: ResolvedEmbeddingConfig,
  topK: number = 5
): Promise<string> {
  const matches = await searchKnowledgeBaseDetailed(workspaceId, query, embeddingConfig, {
    topK,
  });

  return formatKnowledgeMatches(matches);
}

export function formatKnowledgeMatches(matches: KnowledgeMatch[]) {
  if (matches.length === 0) {
    return "";
  }

  return matches
    .map((match) => {
      const headerParts = [
        `Source: ${match.title}`,
        match.label ? `Label: ${match.label}` : null,
        match.guide ? `Guide: ${match.guide}` : null,
      ].filter(Boolean);

      return `[${headerParts.join(" | ")}]\n${match.content}`;
    })
    .join("\n\n---\n\n");
}

function buildChunkMetadata(
  chunkIndex: number,
  totalChunks: number,
  options: DocumentProcessingOptions
) {
  return {
    chunkIndex,
    totalChunks,
    title: options.title || null,
    label: options.label || null,
    guide: options.guide || null,
    sourceType: options.sourceType || null,
    fileName: options.fileName || null,
    mimeType: options.mimeType || null,
  };
}

function normalizeLabels(labels?: string[]) {
  return (labels || [])
    .map((label) => label.trim())
    .filter(Boolean);
}

function normalizeText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function tokenizeForSearch(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

function scoreLexicalMatch(haystack: string, fullQuery: string, queryTokens: string[]) {
  if (!haystack) {
    return 0;
  }

  let score = 0;
  if (fullQuery && haystack.includes(fullQuery)) {
    score += 1.5;
  }

  for (const token of queryTokens) {
    if (haystack.includes(token)) {
      score += 0.35;
    }
  }

  return score;
}

function toVectorLiteral(embedding: number[]) {
  return `[${embedding.join(",")}]`;
}

function splitIntoChunks(text: string, chunkSize: number, overlap: number) {
  const chunks: string[] = [];
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  let currentChunk = "";

  for (const sentence of sentences) {
    const next = currentChunk ? `${currentChunk} ${sentence}` : sentence;

    if (next.length > chunkSize && currentChunk) {
      chunks.push(currentChunk.trim());
      const overlapSlice = currentChunk.slice(Math.max(0, currentChunk.length - overlap));
      currentChunk = `${overlapSlice} ${sentence}`.trim();
    } else {
      currentChunk = next;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter(Boolean);
}
