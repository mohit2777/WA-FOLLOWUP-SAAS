import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { verifyVapiRequest } from "@/lib/vapi";
import { prisma } from "@/lib/db";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

type VapiToolCall = {
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
};

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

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

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const workspaceId = message.call?.metadata?.workspaceId;
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId missing from call metadata" }, { status: 400 });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  if (!architecture.vapiVoice.allowKnowledgeBaseTool) {
    return NextResponse.json({
      results: toolCallsToDisabledResults(message.toolCallList, "lookupKnowledgeBase", "Knowledge lookup tool is disabled for this workspace."),
    });
  }

  const embeddingConfig = await resolveEmbeddingConfig(workspaceId);
  const toolCalls: VapiToolCall[] = Array.isArray(message.toolCallList)
    ? message.toolCallList
    : [];

  const results = [];

  for (const toolCall of toolCalls) {
    const name = toolCall.name;
    if (name !== "lookupKnowledgeBase") {
      continue;
    }

    const args =
      (toolCall.arguments as Record<string, unknown>) ||
      (toolCall.parameters as Record<string, unknown>) ||
      {};
    const query = String(args.query || "").trim();
    const labelHints = Array.isArray(args.labelHints)
      ? args.labelHints.map((value) => String(value))
      : [];
    const maxResults = Number(args.maxResults) || 4;

    const matches = query
      ? await searchKnowledgeBaseDetailed(workspaceId, query, embeddingConfig, {
          labels: labelHints,
          topK: maxResults,
        })
      : [];

    results.push({
      name: "lookupKnowledgeBase",
      toolCallId: toolCall.id,
      result: {
        matches,
        context: formatKnowledgeMatches(matches),
      },
    });
  }

  return NextResponse.json({ results });
}

function toolCallsToDisabledResults(
  input: unknown,
  toolName: string,
  message: string
) {
  const toolCalls: VapiToolCall[] = Array.isArray(input) ? input : [];
  return toolCalls
    .filter((toolCall) => toolCall.name === toolName)
    .map((toolCall) => ({
      name: toolName,
      toolCallId: toolCall.id,
      result: {
        matches: [],
        context: "",
        error: message,
      },
    }));
}
