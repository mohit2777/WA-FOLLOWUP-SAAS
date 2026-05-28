import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { isMissingColumnError } from "@/lib/prisma-errors";

const CHUNK_SIZE = 700;
const CHUNK_OVERLAP = 100;
const DEFAULT_MIN_SCORE = 0.08;
const MAX_SEARCH_CANDIDATES = 1000;
const logger = createLogger({ component: "knowledgeRag" });

export interface DocumentProcessingOptions {
  title?: string;
  label?: string | null;
  guide?: string | null;
  sourceType?: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface KnowledgeMatch {
  documentId: string;
  chunkId: string;
  chunkIndex: number;
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  fileName: string | null;
  content: string;
  similarity: number;
}

type RawKnowledgeChunk = {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  fileName: string | null;
};

export async function processTextDocument(
  documentId: string,
  text: string,
  options: DocumentProcessingOptions = {}
) {
  const timer = logger.startTimer("processTextDocument", {
    documentId,
    sourceType: options.sourceType || "TEXT",
    title: options.title || null,
    label: options.label || null,
    inputCharacters: text.length,
    searchMode: "keyword",
  });

  try {
    const normalized = normalizeText(text);
    const chunks = splitIntoChunks(normalized, CHUNK_SIZE, CHUNK_OVERLAP);

    logger.info("processTextDocument.chunkPlan", {
      documentId,
      sourceType: options.sourceType || "TEXT",
      normalizedCharacters: normalized.length,
      chunkCount: chunks.length,
      firstChunkCharacters: chunks[0]?.length || 0,
      lastChunkCharacters: chunks[chunks.length - 1]?.length || 0,
    });

    await prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({
        where: { documentId },
      });

      if (chunks.length > 0) {
        await tx.documentChunk.createMany({
          data: chunks.map((chunk, index) => ({
            id: `chunk_${documentId}_${index}`,
            documentId,
            content: chunk,
            metadata: buildChunkMetadata(
              index,
              chunks.length,
              options
            ) as Prisma.InputJsonValue,
            chunkIndex: index,
          })),
        });
      }

      await tx.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          status: "READY",
          chunkCount: chunks.length,
        },
      });
    });

    timer.success({
      documentId,
      sourceType: options.sourceType || "TEXT",
      chunkCount: chunks.length,
    });
  } catch (error) {
    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { status: "FAILED" },
    });
    logger.error("processTextDocument.failed", error, {
      documentId,
      sourceType: options.sourceType || "TEXT",
      title: options.title || null,
    });
    timer.fail(error, {
      documentId,
      sourceType: options.sourceType || "TEXT",
    });
    throw error;
  }
}

export async function processCSVDocument(
  documentId: string,
  csvBuffer: Buffer,
  options: DocumentProcessingOptions = {}
) {
  const timer = logger.startTimer("processCSVDocument", {
    documentId,
    fileName: options.fileName || null,
    mimeType: options.mimeType || null,
    bufferBytes: csvBuffer.byteLength,
  });
  const csvText = csvBuffer.toString("utf8");
  const rows = parseCsvRows(csvText).filter((row) =>
    row.some((cell) => cell.trim())
  );
  const header = rows[0] || [];

  const normalizedRows = rows.slice(1).map((row, index) => {
    const fields = row.map((value, fieldIndex) => {
      const label = header[fieldIndex]?.trim() || `Column ${fieldIndex + 1}`;
      return `${label}: ${value}`;
    });

    return `Row ${index + 1}: ${fields.join(" | ")}`;
  });

  if (normalizedRows.length === 0) {
    throw new Error("CSV document must contain a header row and at least one data row.");
  }

  logger.info("processCSVDocument.rowsPrepared", {
    documentId,
    rowCount: rows.length,
    textCharacters: csvText.length,
  });

  try {
    await processTextDocument(documentId, normalizedRows.join("\n"), {
      ...options,
      sourceType: options.sourceType || "CSV",
    });
    timer.success({
      documentId,
      rowCount: Math.max(rows.length - 1, 0),
    });
  } catch (error) {
    timer.fail(error, {
      documentId,
      rowCount: rows.length,
    });
    throw error;
  }
}

export async function processTXTDocument(
  documentId: string,
  textBuffer: Buffer,
  options: DocumentProcessingOptions = {}
) {
  const timer = logger.startTimer("processTXTDocument", {
    documentId,
    fileName: options.fileName || null,
    bufferBytes: textBuffer.byteLength,
  });
  const text = textBuffer.toString("utf8");

  try {
    await processTextDocument(documentId, text, {
      ...options,
      sourceType: options.sourceType || "TXT",
    });
    timer.success({
      documentId,
      textCharacters: text.length,
    });
  } catch (error) {
    timer.fail(error, {
      documentId,
      bufferBytes: textBuffer.byteLength,
    });
    throw error;
  }
}

export async function searchKnowledgeBaseDetailed(
  workspaceId: string,
  query: string,
  options: {
    topK?: number;
    minSimilarity?: number;
    labels?: string[];
  } = {}
): Promise<KnowledgeMatch[]> {
  const matches = await searchKnowledgeBaseLexical(workspaceId, query, options);
  await recordKnowledgeSearchUsage(workspaceId, matches).catch((error) => {
    logger.warn("searchKnowledgeBaseDetailed.usageUpdateFailed", {
      workspaceId,
      query,
      error,
    });
  });

  logger.info("searchKnowledgeBaseDetailed.completed", {
    workspaceId,
    query,
    searchMode: "keyword",
    topK: options.topK || 6,
    minSimilarity: options.minSimilarity ?? DEFAULT_MIN_SCORE,
    matchCount: matches.length,
    matchTitles: matches.map((match) => match.title).slice(0, 6),
    matchLabels: matches.map((match) => match.label || null).slice(0, 6),
    matchSimilarities: matches
      .map((match) => Number(match.similarity.toFixed(4)))
      .slice(0, 6),
  });

  return matches;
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
  const minScore = options.minSimilarity ?? DEFAULT_MIN_SCORE;
  const queryTokens = tokenizeForSearch(query);
  const fullQuery = query.trim().toLowerCase();

  if (!fullQuery && queryTokens.length === 0) {
    return [];
  }

  const searchableChunks = await readSearchableKnowledgeChunks(workspaceId);
  const filteredChunks =
    labels.length > 0
      ? searchableChunks.filter(
          (chunk) =>
            chunk.label &&
            labels.includes(chunk.label.trim().toLowerCase())
        )
      : searchableChunks;

  return filteredChunks
    .map((chunk): KnowledgeMatch | null => {
      const score = scoreLexicalMatch(
        {
          title: chunk.title,
          label: chunk.label || "",
          guide: chunk.guide || "",
          content: chunk.content,
        },
        fullQuery,
        queryTokens
      );

      if (score < minScore) {
        return null;
      }

      return {
        documentId: chunk.documentId,
        chunkId: chunk.chunkId,
        chunkIndex: chunk.chunkIndex,
        title: chunk.title,
        label: chunk.label,
        guide: chunk.guide,
        sourceType: String(chunk.sourceType),
        fileName: chunk.fileName,
        content: chunk.content,
        similarity: score,
      };
    })
    .filter((match): match is KnowledgeMatch => match !== null)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}

export async function searchKnowledgeBase(
  workspaceId: string,
  query: string,
  topK: number = 5
): Promise<string> {
  const matches = await searchKnowledgeBaseDetailed(workspaceId, query, {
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
        `Document ID: ${match.documentId}`,
        `Chunk: ${match.chunkIndex + 1}`,
        match.label ? `Label: ${match.label}` : null,
        match.guide ? `Guide: ${match.guide}` : null,
      ].filter(Boolean);

      return `[${headerParts.join(" | ")}]\n${match.content}`;
    })
    .join("\n\n---\n\n");
}

async function readSearchableKnowledgeChunks(workspaceId: string) {
  try {
    return await prisma.$queryRaw<RawKnowledgeChunk[]>`
      SELECT
        c.id AS "chunkId",
        c."documentId" AS "documentId",
        c."chunkIndex" AS "chunkIndex",
        c.content AS "content",
        d.title AS "title",
        d.label AS "label",
        d.guide AS "guide",
        d."sourceType"::text AS "sourceType",
        d."fileName" AS "fileName"
      FROM "DocumentChunk" c
      INNER JOIN "KnowledgeDocument" d ON d.id = c."documentId"
      INNER JOIN "KnowledgeBase" b ON b.id = d."knowledgeBaseId"
      WHERE b."workspaceId" = ${workspaceId}
        AND d.status = 'READY'
        AND d."isActive" = true
      ORDER BY c."documentId" ASC, c."chunkIndex" ASC
      LIMIT ${MAX_SEARCH_CANDIDATES}
    `;
  } catch (error) {
    if (!isMissingColumnError(error, "isActive")) {
      throw error;
    }

    logger.warn("readSearchableKnowledgeChunks.missingActiveColumnFallback", {
      workspaceId,
    });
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
            fileName: true,
          },
        },
      },
      orderBy: [{ documentId: "asc" }, { chunkIndex: "asc" }],
      take: MAX_SEARCH_CANDIDATES,
    });

    return chunks.map((chunk) => ({
      chunkId: chunk.id,
      documentId: chunk.documentId,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      title: chunk.document.title,
      label: chunk.document.label,
      guide: chunk.document.guide,
      sourceType: String(chunk.document.sourceType),
      fileName: chunk.document.fileName,
    }));
  }
}

async function recordKnowledgeSearchUsage(
  workspaceId: string,
  matches: KnowledgeMatch[]
) {
  const documentIds = [
    ...new Set(matches.map((match) => match.documentId).filter(Boolean)),
  ];

  if (documentIds.length === 0) {
    return;
  }

  await prisma.$executeRaw`
    UPDATE "KnowledgeDocument" d
    SET "lastSearchedAt" = NOW(),
        "lastMatchedAt" = NOW(),
        "updatedAt" = NOW()
    FROM "KnowledgeBase" b
    WHERE b.id = d."knowledgeBaseId"
      AND b."workspaceId" = ${workspaceId}
      AND d.id IN (${Prisma.join(documentIds)})
  `;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(current.trim());
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      row.push(current.trim());
      rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  row.push(current.trim());
  rows.push(row);
  return rows;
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
    searchMode: "keyword",
  };
}

function normalizeLabels(labels?: string[]) {
  return (labels || []).map((label) => label.trim()).filter(Boolean);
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

function scoreLexicalMatch(
  fields: {
    title: string;
    label: string;
    guide: string;
    content: string;
  },
  fullQuery: string,
  queryTokens: string[]
) {
  const title = fields.title.toLowerCase();
  const label = fields.label.toLowerCase();
  const guide = fields.guide.toLowerCase();
  const content = fields.content.toLowerCase();
  const haystack = `${title} ${label} ${guide} ${content}`;

  if (!haystack) {
    return 0;
  }

  let score = 0;
  if (fullQuery && haystack.includes(fullQuery)) {
    score += 1.2;
  }
  if (fullQuery && title.includes(fullQuery)) {
    score += 0.8;
  }
  if (fullQuery && label.includes(fullQuery)) {
    score += 0.6;
  }

  for (const token of queryTokens) {
    if (title.includes(token)) score += 0.45;
    if (label.includes(token)) score += 0.35;
    if (guide.includes(token)) score += 0.25;
    if (content.includes(token)) {
      score += 0.2 + Math.min(countTokenHits(content, token), 4) * 0.05;
    }
  }

  const denominator = Math.max(queryTokens.length, 1);
  return Number((score / denominator).toFixed(4));
}

function countTokenHits(text: string, token: string) {
  let count = 0;
  let start = 0;

  while (count < 5) {
    const index = text.indexOf(token, start);
    if (index === -1) break;
    count += 1;
    start = index + token.length;
  }

  return count;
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
