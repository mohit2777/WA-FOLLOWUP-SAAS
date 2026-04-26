import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { formatKnowledgeMatches, searchKnowledgeBaseDetailed } from "@/lib/ai/rag";
import { resolveEmbeddingApiKey } from "@/lib/ai/embeddings";
import { verifyVapiRequest } from "@/lib/vapi";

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

    const embeddingApiKey = await resolveEmbeddingApiKey(membership.workspaceId);
    const matches = await searchKnowledgeBaseDetailed(
      membership.workspaceId,
      String(body.query),
      embeddingApiKey,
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

  const embeddingApiKey = await resolveEmbeddingApiKey(workspaceId);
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
      ? await searchKnowledgeBaseDetailed(workspaceId, query, embeddingApiKey, {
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
