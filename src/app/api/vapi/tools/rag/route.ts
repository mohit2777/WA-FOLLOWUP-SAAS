import { NextRequest, NextResponse } from "next/server";

import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";
import { assertLeadBelongsToWorkspace } from "@/lib/voice-tool-security";

type RagContext = {
  allowKnowledgeBaseTool: boolean;
  embeddingConfig?: Awaited<ReturnType<typeof resolveEmbeddingConfig>>;
};

function normalizeVapiMaxResults(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 3;
  }

  return Math.max(1, Math.min(3, Math.round(numeric)));
}

async function handlePreToolBody(input: {
  body: any;
  isAuthorized: boolean;
}) {
  const { body, isAuthorized } = input;
  if (body?.query && isAuthorized && body?.workspaceId) {
    const workspaceId = String(body.workspaceId);
    const leadId = typeof body.leadId === "string" ? body.leadId : "";
    if (!leadId) {
      return NextResponse.json(
        { error: "leadId is required for voice knowledge lookup." },
        { status: 400 }
      );
    }
    try {
      await assertLeadBelongsToWorkspace(workspaceId, leadId);
    } catch {
      return NextResponse.json(
        { error: "Lead not found in workspace." },
        { status: 404 }
      );
    }
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { metadata: true },
    });
    const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
    if (!architecture.vapiVoice.allowKnowledgeBaseTool) {
      return NextResponse.json(
        { error: "Knowledge lookup tool is disabled for this workspace." },
        { status: 403 }
      );
    }

    const embeddingConfig = await resolveEmbeddingConfig(workspaceId);
    const matches = await searchKnowledgeBaseDetailed(
      workspaceId,
      String(body.query),
      embeddingConfig,
      {
        labels: Array.isArray(body.labelHints) ? body.labelHints : [],
        topK: normalizeVapiMaxResults(body.maxResults),
      }
    );

    return NextResponse.json({
      matches,
      context: formatKnowledgeMatches(matches),
    });
  }

  if (body?.query) {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) {
      return NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const embeddingConfig = await resolveEmbeddingConfig(membership.workspaceId);
    const matches = await searchKnowledgeBaseDetailed(
      membership.workspaceId,
      String(body.query),
      embeddingConfig,
      {
        labels: Array.isArray(body.labelHints) ? body.labelHints : [],
        topK: Number(body.maxResults) || 5,
      }
    );

    return NextResponse.json({
      matches,
      context: formatKnowledgeMatches(matches),
    });
  }

  return null;
}

export async function POST(req: NextRequest) {
  return handleVapiToolRequest<RagContext>(req, {
    rateLimitKey: "vapi-tool:rag",
    toolName: "lookupKnowledgeBase",
    allowDirectBody: false,
    disabledMessage: "Knowledge lookup tool is disabled for this workspace.",
    handlePreToolBody: ({ body, isAuthorized }) =>
      handlePreToolBody({ body, isAuthorized }),
    prepareContext: async ({ workspaceId, leadId }) => {
      await assertLeadBelongsToWorkspace(workspaceId, leadId);
      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { metadata: true },
      });
      const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
      return {
        allowKnowledgeBaseTool: architecture.vapiVoice.allowKnowledgeBaseTool,
      };
    },
    contextErrorMessage: (error) =>
      error instanceof Error ? error.message : "Lead not found in workspace.",
    isToolEnabled: (context) => context.allowKnowledgeBaseTool,
    prepareToolExecution: async ({ context, workspaceId }) => ({
      ...context,
      embeddingConfig: await resolveEmbeddingConfig(workspaceId),
    }),
    toolExecutionErrorMessage: (error) =>
      error instanceof Error
        ? `Knowledge-base embedding configuration failed: ${error.message}`
        : "Knowledge-base embedding configuration failed.",
    handleToolCall: async ({ args, context, workspaceId }) => {
      const query = String(args.query || "").trim();
      const labelHints = Array.isArray(args.labelHints)
        ? args.labelHints.map((value) => String(value))
        : [];
      const maxResults = normalizeVapiMaxResults(args.maxResults);

      const matches = query
        ? await searchKnowledgeBaseDetailed(
            workspaceId,
            query,
            context.embeddingConfig!,
            {
              labels: labelHints,
              topK: maxResults,
            }
          )
        : [];

      return {
        matches,
        context: formatKnowledgeMatches(matches),
      };
    },
    toolErrorPrefix: "Knowledge lookup failed",
  });
}
