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
      status: true,
      chunkCount: true,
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

  const failures: ReindexFailure[] = [];
  let succeeded = 0;

  for (const document of documents) {
    try {
      if (document.status !== "READY" || document.chunkCount === 0) {
        await prisma.knowledgeDocument.update({
          where: { id: document.id },
          data: {
            status: "PROCESSING",
            chunkCount: 0,
          },
        });
      }

      await processKnowledgeDocument({
        documentId: document.id,
        workspaceId,
        preserveExistingOnFailure:
          document.status === "READY" && document.chunkCount > 0,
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
