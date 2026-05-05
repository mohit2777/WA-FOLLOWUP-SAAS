import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { verifyVapiRequest } from "@/lib/vapi";
import { prisma } from "@/lib/db";
import {
  getVapiToolArgs,
  getVapiContextValue,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
  type VapiToolCall,
} from "@/lib/vapi-tooling";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

function normalizeVapiMaxResults(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 3;
  }

  return Math.max(1, Math.min(3, Math.round(numeric)));
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();
  const isVapiAuthorized = verifyVapiRequest(getAuthHeader(req), expectedSecret);

  if (body?.query && isVapiAuthorized && body?.workspaceId) {
    const workspaceId = String(body.workspaceId);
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

  if (!isVapiAuthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const toolCalls = getVapiToolCalls(message);
  const workspaceId = getVapiContextValue(message, toolCalls, ["workspaceId"], body);
  if (!workspaceId) {
    return vapiToolErrorResponse(
      toolCalls,
      "lookupKnowledgeBase",
      "workspaceId missing from call metadata"
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  if (!architecture.vapiVoice.allowKnowledgeBaseTool) {
    return vapiToolResultsResponse(
      toolCallsToDisabledResults(
        toolCalls,
        "lookupKnowledgeBase",
        "Knowledge lookup tool is disabled for this workspace."
      )
    );
  }

  let embeddingConfig;
  try {
    embeddingConfig = await resolveEmbeddingConfig(workspaceId);
  } catch (error) {
    return vapiToolErrorResponse(
      toolCalls,
      "lookupKnowledgeBase",
      error instanceof Error
        ? `Knowledge-base embedding configuration failed: ${error.message}`
        : "Knowledge-base embedding configuration failed."
    );
  }

  const results = [];

  for (const toolCall of toolCalls) {
    const name = getVapiToolName(toolCall);
    if (name !== "lookupKnowledgeBase") {
      continue;
    }

    const args = getVapiToolArgs(toolCall);
    const query = String(args.query || "").trim();
    const labelHints = Array.isArray(args.labelHints)
      ? args.labelHints.map((value) => String(value))
      : [];
    const maxResults = normalizeVapiMaxResults(args.maxResults);

    try {
      const matches = query
        ? await searchKnowledgeBaseDetailed(workspaceId, query, embeddingConfig, {
            labels: labelHints,
            topK: maxResults,
          })
        : [];

      results.push(
        vapiToolResult(
          toolCall,
          {
            matches,
            context: formatKnowledgeMatches(matches),
          },
          "lookupKnowledgeBase"
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Knowledge lookup failed: ${error.message}`
            : "Knowledge lookup failed.",
          "lookupKnowledgeBase"
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}

function toolCallsToDisabledResults(
  toolCalls: VapiToolCall[],
  toolName: string,
  message: string
) {
  return toolCalls
    .filter((toolCall) => getVapiToolName(toolCall) === toolName)
    .map((toolCall) => vapiToolError(toolCall, message, toolName));
}
