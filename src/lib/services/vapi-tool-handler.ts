import { NextRequest, NextResponse } from "next/server";

import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiContextValue,
  getVapiToolArgs,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
  type VapiToolCall,
} from "@/lib/vapi-tooling";

type VapiToolHandlerMode = "direct" | "tool-calls";

export type VapiToolContextInput = {
  body: any;
  message: any;
  mode: VapiToolHandlerMode;
  toolCalls: VapiToolCall[];
  workspaceId: string;
  leadId: string;
  providerCallId: string | null;
};

export type VapiDirectBodyInput<TPreparedContext> = {
  body: any;
  context: TPreparedContext;
  workspaceId: string;
  leadId: string;
};

export type VapiToolCallInput<TPreparedContext> = {
  body: any;
  message: any;
  toolCall: VapiToolCall;
  args: Record<string, any>;
  context: TPreparedContext;
  toolCalls: VapiToolCall[];
  workspaceId: string;
  leadId: string;
  providerCallId: string | null;
};

export type VapiPreToolBodyInput = {
  req: NextRequest;
  body: any;
  isAuthorized: boolean;
};

export type VapiPreparedToolContextInput<TPreparedContext> = {
  body: any;
  message: any;
  context: TPreparedContext;
  toolCalls: VapiToolCall[];
  workspaceId: string;
  leadId: string;
  providerCallId: string | null;
};

export type VapiToolHandlerConfig<TPreparedContext> = {
  rateLimitKey: string;
  toolName: string;
  allowDirectBody?: boolean;
  disabledMessage?: string;
  useBodyFallbackForToolContext?: boolean;
  prepareContext: (
    input: VapiToolContextInput
  ) => Promise<TPreparedContext>;
  isToolEnabled?: (context: TPreparedContext) => boolean;
  prepareToolExecution?: (
    input: VapiPreparedToolContextInput<TPreparedContext>
  ) => Promise<TPreparedContext>;
  toolExecutionErrorMessage?: (error: unknown) => string;
  contextErrorMessage?: (
    error: unknown,
    mode: VapiToolHandlerMode
  ) => string;
  directContextErrorStatus?: number;
  handlePreToolBody?: (
    input: VapiPreToolBodyInput
  ) => Promise<NextResponse | null>;
  handleDirectBody?: (
    input: VapiDirectBodyInput<TPreparedContext>
  ) => Promise<unknown>;
  handleToolCall: (
    input: VapiToolCallInput<TPreparedContext>
  ) => Promise<unknown>;
  toolErrorPrefix: string;
  toolErrorMessage?: (error: unknown) => string;
};

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

function getContextErrorMessage<TPreparedContext>(
  config: VapiToolHandlerConfig<TPreparedContext>,
  error: unknown,
  mode: VapiToolHandlerMode
) {
  if (config.contextErrorMessage) {
    return config.contextErrorMessage(error, mode);
  }

  return error instanceof Error ? error.message : "Lead not found in workspace.";
}

function disabledToolResults(
  toolCalls: VapiToolCall[],
  toolName: string,
  message: string
) {
  return toolCalls
    .filter((toolCall) => getVapiToolName(toolCall) === toolName)
    .map((toolCall) => vapiToolError(toolCall, message));
}

export async function handleVapiToolRequest<TPreparedContext>(
  req: NextRequest,
  config: VapiToolHandlerConfig<TPreparedContext>
) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    config.rateLimitKey,
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const body = await req.json();
  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const isAuthorized = verifyVapiRequest(getAuthHeader(req), expectedSecret);

  const preToolResponse =
    (await config.handlePreToolBody?.({ req, body, isAuthorized })) || null;
  if (preToolResponse) {
    return preToolResponse;
  }

  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (
    config.allowDirectBody !== false &&
    body &&
    body.message?.type !== "tool-calls"
  ) {
    const workspaceId = getVapiContextValue(null, [], ["workspaceId"], body);
    const leadId = getVapiContextValue(null, [], ["leadId"], body);
    if (!workspaceId || !leadId) {
      return NextResponse.json(
        { error: "workspaceId or leadId missing from request body" },
        { status: 400 }
      );
    }

    let context: TPreparedContext;
    try {
      context = await config.prepareContext({
        body,
        message: null,
        mode: "direct",
        toolCalls: [],
        workspaceId,
        leadId,
        providerCallId: null,
      });
    } catch (error) {
      return NextResponse.json(
        { error: getContextErrorMessage(config, error, "direct") },
        { status: config.directContextErrorStatus || 404 }
      );
    }

    if (config.isToolEnabled && !config.isToolEnabled(context)) {
      return NextResponse.json(
        { error: config.disabledMessage || "Tool is disabled for this workspace." },
        { status: 403 }
      );
    }

    if (!config.handleDirectBody) {
      return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
    }

    const directResult = await config.handleDirectBody({
      body,
      context,
      workspaceId,
      leadId,
    });
    return directResult instanceof NextResponse
      ? directResult
      : NextResponse.json(directResult);
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const toolCalls = getVapiToolCalls(message);
  const contextFallbackBody =
    config.useBodyFallbackForToolContext === false ? undefined : body;
  const workspaceId = getVapiContextValue(
    message,
    toolCalls,
    ["workspaceId"],
    contextFallbackBody
  );
  const leadId = getVapiContextValue(
    message,
    toolCalls,
    ["leadId"],
    contextFallbackBody
  );
  const providerCallId =
    typeof message?.call?.id === "string" ? message.call.id : null;

  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      config.toolName,
      "workspaceId or leadId missing from call metadata"
    );
  }

  let context: TPreparedContext;
  try {
    context = await config.prepareContext({
      body,
      message,
      mode: "tool-calls",
      toolCalls,
      workspaceId,
      leadId,
      providerCallId,
    });
  } catch (error) {
    return vapiToolErrorResponse(
      toolCalls,
      config.toolName,
      getContextErrorMessage(config, error, "tool-calls")
    );
  }

  if (config.isToolEnabled && !config.isToolEnabled(context)) {
    return vapiToolResultsResponse(
      disabledToolResults(
        toolCalls,
        config.toolName,
        config.disabledMessage || "Tool is disabled for this workspace."
      )
    );
  }

  if (config.prepareToolExecution) {
    try {
      context = await config.prepareToolExecution({
        body,
        message,
        context,
        toolCalls,
        workspaceId,
        leadId,
        providerCallId,
      });
    } catch (error) {
      return vapiToolErrorResponse(
        toolCalls,
        config.toolName,
        config.toolExecutionErrorMessage
          ? config.toolExecutionErrorMessage(error)
          : error instanceof Error
            ? error.message
            : "Tool execution failed."
      );
    }
  }

  const results = [];
  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== config.toolName) {
      continue;
    }

    try {
      const result = await config.handleToolCall({
        body,
        message,
        toolCall,
        args: getVapiToolArgs(toolCall),
        context,
        toolCalls,
        workspaceId,
        leadId,
        providerCallId,
      });
      results.push(vapiToolResult(toolCall, result));
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          config.toolErrorMessage
            ? config.toolErrorMessage(error)
            : error instanceof Error
              ? `${config.toolErrorPrefix}: ${error.message}`
              : `${config.toolErrorPrefix}.`
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}
