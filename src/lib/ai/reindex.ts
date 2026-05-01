import { prisma } from "@/lib/db";
import { processKnowledgeDocument } from "@/lib/services/pipeline";

type ReindexFailure = {
  documentId: string;
  title: string;
  error: string;
};

export async function reindexWorkspaceKnowledgeBase(workspaceId: string) {
  const documents = await prisma.knowledgeDocument.findMany({
    where: {
      knowledgeBase: { workspaceId },
    },
    select: {
      id: true,
      title: true,
    },
    orderBy: { createdAt: "asc" },
  });

  if (documents.length === 0) {
    return {
      total: 0,
      succeeded: 0,
      failed: 0,
      failures: [] as ReindexFailure[],
    };
  }

  const documentIds = documents.map((document) => document.id);

  await prisma.documentChunk.deleteMany({
    where: {
      documentId: {
        in: documentIds,
      },
    },
  });

  await prisma.knowledgeDocument.updateMany({
    where: {
      id: {
        in: documentIds,
      },
    },
    data: {
      status: "PROCESSING",
      chunkCount: 0,
    },
  });

  const failures: ReindexFailure[] = [];
  let succeeded = 0;

  for (const document of documents) {
    try {
      await processKnowledgeDocument({
        documentId: document.id,
        workspaceId,
      });
      succeeded += 1;
    } catch (error) {
      failures.push({
        documentId: document.id,
        title: document.title,
        error: error instanceof Error ? error.message : "Unknown reindex error",
      });
    }
  }

  return {
    total: documents.length,
    succeeded,
    failed: failures.length,
    failures,
  };
}
