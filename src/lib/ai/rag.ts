import { prisma } from "@/lib/db";
import { generateEmbedding } from "@/lib/ai/llm";
import pdf from "pdf-parse";

const CHUNK_SIZE = 500; // characters per chunk
const CHUNK_OVERLAP = 50;

export async function processTextDocument(
  documentId: string,
  text: string,
  embeddingApiKey: string
) {
  const chunks = splitIntoChunks(text, CHUNK_SIZE, CHUNK_OVERLAP);

  for (let i = 0; i < chunks.length; i++) {
    const embedding = await generateEmbedding(embeddingApiKey, chunks[i]);

    // Insert chunk with embedding using raw SQL (Prisma doesn't support vector type directly)
    await prisma.$executeRaw`
      INSERT INTO "DocumentChunk" (id, "documentId", content, embedding, metadata, "chunkIndex")
      VALUES (
        ${`chunk_${documentId}_${i}`},
        ${documentId},
        ${chunks[i]},
        ${embedding}::vector,
        ${JSON.stringify({ chunkIndex: i, totalChunks: chunks.length })}::jsonb,
        ${i}
      )
    `;
  }

  await prisma.knowledgeDocument.update({
    where: { id: documentId },
    data: { status: "READY", chunkCount: chunks.length },
  });
}

export async function processPDFDocument(
  documentId: string,
  pdfBuffer: Buffer,
  embeddingApiKey: string
) {
  try {
    const data = await pdf(pdfBuffer);
    await processTextDocument(documentId, data.text, embeddingApiKey);
  } catch (error) {
    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function searchKnowledgeBase(
  workspaceId: string,
  query: string,
  embeddingApiKey: string,
  topK: number = 5
): Promise<string> {
  const queryEmbedding = await generateEmbedding(embeddingApiKey, query);

  // Semantic search using pgvector cosine similarity
  const results = await prisma.$queryRaw<
    Array<{ content: string; similarity: number; title: string }>
  >`
    SELECT 
      dc.content,
      1 - (dc.embedding <=> ${queryEmbedding}::vector) as similarity,
      kd.title
    FROM "DocumentChunk" dc
    JOIN "KnowledgeDocument" kd ON dc."documentId" = kd.id
    JOIN "KnowledgeBase" kb ON kd."knowledgeBaseId" = kb.id
    WHERE kb."workspaceId" = ${workspaceId}
      AND kd.status = 'READY'
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> ${queryEmbedding}::vector
    LIMIT ${topK}
  `;

  if (results.length === 0) {
    return "";
  }

  return results
    .filter((r) => r.similarity > 0.7) // Only use relevant results
    .map((r) => `[Source: ${r.title}]\n${r.content}`)
    .join("\n\n---\n\n");
}

function splitIntoChunks(
  text: string,
  chunkSize: number,
  overlap: number
): string[] {
  const chunks: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let currentChunk = "";

  for (const sentence of sentences) {
    if (currentChunk.length + sentence.length > chunkSize && currentChunk) {
      chunks.push(currentChunk.trim());
      // Keep overlap from the end of previous chunk
      const words = currentChunk.split(" ");
      const overlapWords = words.slice(-Math.ceil(overlap / 5));
      currentChunk = overlapWords.join(" ") + " " + sentence;
    } else {
      currentChunk += (currentChunk ? " " : "") + sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
