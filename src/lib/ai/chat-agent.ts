import Anthropic from "@anthropic-ai/sdk";
import {
  FunctionCallingMode,
  GoogleGenerativeAI,
  SchemaType,
} from "@google/generative-ai";
import OpenAI from "openai";

import {
  buildGitHubCopilotDynamicHeaders,
  type GitHubRuntimeConfig,
  isGitHubCopilotAnthropicModel,
  normalizeGitHubRuntimeModelId,
  resolveGitHubRuntime,
} from "@/lib/ai/github-runtime";
import type {
  AgentConversationMessage,
  AgentToolDefinition,
  AgentToolExecutionRecord,
  ToolAgentRunInput,
  ToolAgentRunResult,
  ToolJsonSchema,
} from "@/lib/ai/chat-agent-types";
import type { LLMProvider } from "@/lib/ai/llm";
import { createLogger } from "@/lib/logging";
import { shouldUseMockService } from "@/lib/mock-mode";

const logger = createLogger({ component: "toolChatAgent" });

export async function runToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const timer = logger.startTimer("runToolAgent", {
    provider: input.provider,
    model: input.model,
    toolCount: input.tools.length,
    conversationLength: input.conversationHistory.length,
    hasReferenceContext: Boolean(input.referenceContext?.trim()),
  });

  try {
    const result = shouldUseMockService(input.apiKey)
      ? await runMockToolAgent(input)
      : await runProviderToolAgent(input);

    timer.success({
      provider: result.provider,
      model: result.model,
      executedToolCount: result.executedTools.length,
      finalTextLength: result.finalText.length,
    });
    return result;
  } catch (error) {
    timer.fail(error, {
      provider: input.provider,
      model: input.model,
      toolNames: input.tools.map((tool) => tool.name),
    });
    throw error;
  }
}

async function runProviderToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
) {
  switch (input.provider) {
    case "GITHUB":
      if (isGitHubCopilotAnthropicModel(input.model)) {
        return runGitHubCopilotAnthropicToolAgent(input);
      }
      return runGitHubCopilotResponsesToolAgent(input);
    case "OPENAI":
    case "OPENROUTER":
    case "GITHUB_MODELS":
      return runOpenAICompatibleToolAgent(input);
    case "ANTHROPIC":
      return runAnthropicToolAgent(input);
    case "GEMINI":
      return runGeminiToolAgent(input);
    default:
      throw new Error(`Unsupported tool agent provider: ${input.provider}`);
  }
}

async function runOpenAICompatibleToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const client =
    input.provider === "GITHUB" || input.provider === "GITHUB_MODELS"
      ? null
      : createOpenAICompatibleClient(input.provider, input.apiKey);
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: input.systemPrompt },
    ...(input.referenceContext?.trim()
      ? [
          {
            role: "system",
            content: buildReferenceContextEnvelope(input.referenceContext),
          },
        ]
      : []),
    ...input.conversationHistory.map((message) => ({
      role: message.role,
      content: message.content,
    })),
  ];
  const tools = input.tools.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
  const executedTools: AgentToolExecutionRecord[] = [];
  let lastAssistantText = "";
  let usedRepairTurn = false;

  for (let round = 0; round < (input.maxToolRounds || 8); round += 1) {
    logger.info("runToolAgent.roundRequest", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      maxRounds: input.maxToolRounds || 8,
      protocol: "openai_compatible",
      messageCount: messages.length,
      latestUserMessage: previewLatestUserMessage(messages),
      availableTools: input.tools.map((tool) => tool.name),
      systemPromptLength: input.systemPrompt.length,
      hasReferenceContext: Boolean(input.referenceContext?.trim()),
      usedRepairTurn,
    });
    const response =
      input.provider === "GITHUB_MODELS"
        ? await createGitHubModelsToolChatCompletion({
            apiKey: input.apiKey,
            model: input.model,
            messages,
            tools,
            temperature: input.temperature ?? 0.2,
          })
        : await client!.chat.completions.create({
            model: input.model,
            messages: messages as any,
            tools,
            tool_choice: "auto",
            parallel_tool_calls: false,
            temperature: input.temperature ?? 0.2,
            max_tokens: 900,
          });

    const assistantMessage = response.choices[0]?.message;
    const assistantText = readOpenAIMessageContent(assistantMessage?.content);
    if (assistantText) {
      lastAssistantText = assistantText;
    }

    const toolCalls = (assistantMessage?.tool_calls || []) as Array<{
      id?: string;
      function?: {
        name?: string;
        arguments?: unknown;
      };
    }>;
    logger.info("runToolAgent.roundResponse", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      protocol: "openai_compatible",
      toolCallCount: toolCalls.length,
      toolNames: toolCalls.map(
        (toolCall: { function?: { name?: string } }) =>
          toolCall.function?.name || ""
      ),
      assistantTextPreview: previewText(assistantText),
      finishReason: response.choices[0]?.finish_reason || null,
    });
    if (toolCalls.length === 0) {
      if (!usedRepairTurn) {
        usedRepairTurn = true;
        messages.push({
          role: "user",
          content: buildToolRepairNotice(input.tools),
        });
        logger.warn("runToolAgent.noToolCallsRepairing", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "openai_compatible",
          assistantTextPreview: previewText(lastAssistantText),
        });
        continue;
      }
      logger.warn("runToolAgent.noToolCallsFallback", {
        provider: input.provider,
        model: input.model,
        round: round + 1,
        protocol: "openai_compatible",
        assistantTextPreview: previewText(lastAssistantText),
      });
      return buildFallbackAgentResult(input, executedTools, lastAssistantText);
    }

    messages.push({
      role: "assistant",
      content: assistantMessage?.content || "",
      tool_calls: toolCalls as any,
    });

    for (const toolCall of toolCalls) {
      const args = safeParseToolArguments(toolCall.function?.arguments);
      const execution = await executeTool(
        input.tools,
        toolCall.function?.name || "",
        args,
        executedTools
      );

      if (execution.stop) {
        const finalPayload = requireFinalPayload(execution.finalPayload, toolCall.function?.name || "");
        logger.info("runToolAgent.finalized", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "openai_compatible",
          terminalToolName: toolCall.function?.name || "",
          executedToolCount: executedTools.length,
          finalTextPreview: previewText(
            extractSuggestedResponse(finalPayload) || lastAssistantText
          ),
        });
        return buildFinalAgentResult(
          input,
          executedTools,
          finalPayload,
          extractSuggestedResponse(finalPayload) || lastAssistantText
        );
      }

      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(execution.result),
      });
    }
  }

  return buildFallbackAgentResult(input, executedTools, lastAssistantText);
}

async function runGitHubCopilotResponsesToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const conversationMessages: AgentConversationMessage[] = [
    ...input.conversationHistory,
  ];
  const tools = input.tools.map((tool) => ({
    type: "function" as const,
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    strict: true,
  }));
  const executedTools: AgentToolExecutionRecord[] = [];
  const effectiveInstructions = input.referenceContext?.trim()
    ? `${input.systemPrompt}\n\n${buildReferenceContextEnvelope(
        input.referenceContext
      )}`
    : input.systemPrompt;
  let lastAssistantText = "";
  let usedRepairTurn = false;
  let previousResponseId: string | null = null;
  let pendingInput: Array<Record<string, unknown>> =
    buildGitHubCopilotResponsesInput(conversationMessages);

  for (let round = 0; round < (input.maxToolRounds || 8); round += 1) {
    logger.info("runToolAgent.roundRequest", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      maxRounds: input.maxToolRounds || 8,
      protocol: "github_copilot_responses",
      messageCount: conversationMessages.length,
      latestUserMessage: previewLatestConversationUserMessage(
        conversationMessages
      ),
      availableTools: input.tools.map((tool) => tool.name),
      hasReferenceContext: Boolean(input.referenceContext?.trim()),
      usedRepairTurn,
      hasPreviousResponseId: Boolean(previousResponseId),
    });

    const runtime = await resolveGitHubRuntime(input.apiKey, "copilot");
    const client: OpenAI = new OpenAI({
      apiKey: runtime.token,
      baseURL: runtime.apiBaseUrl,
      defaultHeaders: {
        ...runtime.headers,
        ...buildGitHubCopilotDynamicHeaders(
          previousResponseId ? [{ role: "tool", content: "" }] : conversationMessages
        ),
      },
      timeout: 25000,
    });

    const response: any = await client.responses.create({
      model: normalizeGitHubRuntimeModelId(input.model, runtime, "chat"),
      instructions: effectiveInstructions,
      input: pendingInput as any,
      ...(previousResponseId ? { previous_response_id: previousResponseId } : {}),
      tools: tools as any,
      tool_choice: "auto",
      parallel_tool_calls: false,
      temperature: input.temperature ?? 0.2,
      max_output_tokens: 900,
    } as any);

    if (response.error?.message) {
      throw new Error(response.error.message);
    }

    const assistantText = readResponsesOutputText(response);
    if (assistantText) {
      lastAssistantText = assistantText;
    }

    const toolCalls = Array.isArray((response as any).output)
      ? ((response as any).output as Array<Record<string, unknown>>).filter(
          (item) => item?.type === "function_call"
        )
      : [];
    logger.info("runToolAgent.roundResponse", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      protocol: "github_copilot_responses",
      toolCallCount: toolCalls.length,
      toolNames: toolCalls.map((toolCall) =>
        typeof toolCall.name === "string" ? toolCall.name : ""
      ),
      assistantTextPreview: previewText(assistantText),
    });

    if (toolCalls.length === 0) {
      if (!usedRepairTurn) {
        usedRepairTurn = true;
        previousResponseId = null;
        conversationMessages.push({
          role: "user",
          content: buildToolRepairNotice(input.tools),
        });
        pendingInput = buildGitHubCopilotResponsesInput(conversationMessages);
        logger.warn("runToolAgent.noToolCallsRepairing", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "github_copilot_responses",
          assistantTextPreview: previewText(lastAssistantText),
        });
        continue;
      }
      logger.warn("runToolAgent.noToolCallsFallback", {
        provider: input.provider,
        model: input.model,
        round: round + 1,
        protocol: "github_copilot_responses",
        assistantTextPreview: previewText(lastAssistantText),
      });
      return buildFallbackAgentResult(input, executedTools, lastAssistantText);
    }

    const nextPendingInput: Array<Record<string, unknown>> = [];
    for (const toolCall of toolCalls) {
      const toolName =
        typeof toolCall.name === "string" ? toolCall.name : "";
      const args = safeParseToolArguments(toolCall.arguments);
      const execution = await executeTool(
        input.tools,
        toolName,
        args,
        executedTools
      );

      if (execution.stop) {
        const finalPayload = requireFinalPayload(
          execution.finalPayload,
          toolName
        );
        logger.info("runToolAgent.finalized", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "github_copilot_responses",
          terminalToolName: toolName,
          executedToolCount: executedTools.length,
          finalTextPreview: previewText(
            extractSuggestedResponse(finalPayload) || lastAssistantText
          ),
        });
        return buildFinalAgentResult(
          input,
          executedTools,
          finalPayload,
          extractSuggestedResponse(finalPayload) || lastAssistantText
        );
      }

      nextPendingInput.push({
        type: "function_call_output",
        call_id:
          typeof toolCall.call_id === "string" ? toolCall.call_id : "",
        output: JSON.stringify(execution.result),
      });
    }

    previousResponseId =
      typeof (response as any).id === "string" ? (response as any).id : null;
    pendingInput = nextPendingInput;
  }

  return buildFallbackAgentResult(input, executedTools, lastAssistantText);
}

async function runAnthropicToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const client = new Anthropic({ apiKey: input.apiKey });
  const effectiveSystemPrompt = input.referenceContext?.trim()
    ? `${input.systemPrompt}\n\n${buildReferenceContextEnvelope(
        input.referenceContext
      )}`
    : input.systemPrompt;
  const messages = input.conversationHistory.map((message) => ({
    role: message.role === "assistant" ? "assistant" : "user",
    content: message.content,
  }));
  const tools = input.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  }));
  const executedTools: AgentToolExecutionRecord[] = [];
  let lastAssistantText = "";
  let usedRepairTurn = false;

  for (let round = 0; round < (input.maxToolRounds || 8); round += 1) {
    logger.info("runToolAgent.roundRequest", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      maxRounds: input.maxToolRounds || 8,
      protocol: "anthropic",
      messageCount: messages.length,
      latestUserMessage: previewLatestAnthropicUserMessage(messages),
      availableTools: input.tools.map((tool) => tool.name),
      hasReferenceContext: Boolean(input.referenceContext?.trim()),
      usedRepairTurn,
    });
    const response = await client.messages.create({
      model: input.model,
      system: effectiveSystemPrompt,
      messages: messages as any,
      tools: tools as any,
      max_tokens: 1400,
      temperature: input.temperature ?? 0.2,
    });

    const responseBlocks = response.content || [];
    const toolUses = responseBlocks.filter((block) => block.type === "tool_use");
    const text = responseBlocks
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (text) {
      lastAssistantText = text;
    }

    logger.info("runToolAgent.roundResponse", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      protocol: "anthropic",
      toolCallCount: toolUses.length,
      toolNames: toolUses.map((toolUse) => toolUse.name),
      assistantTextPreview: previewText(text),
      stopReason: response.stop_reason || null,
    });
    if (toolUses.length === 0) {
      if (!usedRepairTurn) {
        usedRepairTurn = true;
        messages.push({
          role: "user",
          content: buildToolRepairNotice(input.tools) as any,
        });
        logger.warn("runToolAgent.noToolCallsRepairing", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "anthropic",
          assistantTextPreview: previewText(lastAssistantText),
        });
        continue;
      }
      logger.warn("runToolAgent.noToolCallsFallback", {
        provider: input.provider,
        model: input.model,
        round: round + 1,
        protocol: "anthropic",
        assistantTextPreview: previewText(lastAssistantText),
      });
      return buildFallbackAgentResult(input, executedTools, lastAssistantText);
    }

    messages.push({
      role: "assistant",
      content: responseBlocks as any,
    });

    const toolResults: Array<Record<string, unknown>> = [];
    for (const toolUse of toolUses) {
      const args = safeObject(toolUse.input);
      const execution = await executeTool(
        input.tools,
        toolUse.name,
        args,
        executedTools
      );

      if (execution.stop) {
        const finalPayload = requireFinalPayload(execution.finalPayload, toolUse.name);
        logger.info("runToolAgent.finalized", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "anthropic",
          terminalToolName: toolUse.name,
          executedToolCount: executedTools.length,
          finalTextPreview: previewText(
            extractSuggestedResponse(finalPayload) || lastAssistantText
          ),
        });
        return buildFinalAgentResult(
          input,
          executedTools,
          finalPayload,
          extractSuggestedResponse(finalPayload) || lastAssistantText
        );
      }

      toolResults.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: JSON.stringify(execution.result),
      });
    }

    messages.push({
      role: "user",
      content: toolResults as any,
    });
  }

  return buildFallbackAgentResult(input, executedTools, lastAssistantText);
}

async function runGitHubCopilotAnthropicToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const runtime = await resolveGitHubRuntime(input.apiKey, "copilot");
  const model = normalizeGitHubRuntimeModelId(input.model, runtime, "chat");
  const effectiveSystemPrompt = input.referenceContext?.trim()
    ? `${input.systemPrompt}\n\n${buildReferenceContextEnvelope(
        input.referenceContext
      )}`
    : input.systemPrompt;
  const messages = input.conversationHistory.map((message) => ({
    role: message.role === "assistant" ? "assistant" : "user",
    content: message.content,
  }));
  const tools = input.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  }));
  const executedTools: AgentToolExecutionRecord[] = [];
  let lastAssistantText = "";
  let usedRepairTurn = false;

  for (let round = 0; round < (input.maxToolRounds || 8); round += 1) {
    logger.info("runToolAgent.roundRequest", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      maxRounds: input.maxToolRounds || 8,
      protocol: "github_copilot_anthropic",
      messageCount: messages.length,
      latestUserMessage: previewLatestAnthropicUserMessage(messages),
      availableTools: input.tools.map((tool) => tool.name),
      hasReferenceContext: Boolean(input.referenceContext?.trim()),
      usedRepairTurn,
    });

    const response = await createGitHubCopilotAnthropicMessage({
      runtime,
      model,
      system: effectiveSystemPrompt,
      messages,
      tools,
      temperature: input.temperature ?? 0.2,
    });

    const responseBlocks = Array.isArray(response.content)
      ? response.content
      : [];
    const toolUses = responseBlocks.filter(
      (block) => block && typeof block === "object" && block.type === "tool_use"
    ) as Array<Record<string, unknown>>;
    const text = responseBlocks
      .filter(
        (block) => block && typeof block === "object" && block.type === "text"
      )
      .map((block) =>
        typeof (block as Record<string, unknown>).text === "string"
          ? String((block as Record<string, unknown>).text)
          : ""
      )
      .join("\n")
      .trim();

    if (text) {
      lastAssistantText = text;
    }

    logger.info("runToolAgent.roundResponse", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      protocol: "github_copilot_anthropic",
      toolCallCount: toolUses.length,
      toolNames: toolUses.map((toolUse) =>
        typeof toolUse.name === "string" ? toolUse.name : ""
      ),
      assistantTextPreview: previewText(text),
      stopReason:
        typeof response.stop_reason === "string" ? response.stop_reason : null,
    });
    if (toolUses.length === 0) {
      if (!usedRepairTurn) {
        usedRepairTurn = true;
        messages.push({
          role: "user",
          content: buildToolRepairNotice(input.tools) as any,
        });
        logger.warn("runToolAgent.noToolCallsRepairing", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "github_copilot_anthropic",
          assistantTextPreview: previewText(lastAssistantText),
        });
        continue;
      }
      logger.warn("runToolAgent.noToolCallsFallback", {
        provider: input.provider,
        model: input.model,
        round: round + 1,
        protocol: "github_copilot_anthropic",
        assistantTextPreview: previewText(lastAssistantText),
      });
      return buildFallbackAgentResult(input, executedTools, lastAssistantText);
    }

    messages.push({
      role: "assistant",
      content: responseBlocks as any,
    });

    const toolResults: Array<Record<string, unknown>> = [];
    for (const toolUse of toolUses) {
      const toolName = typeof toolUse.name === "string" ? toolUse.name : "";
      const args = safeObject(toolUse.input);
      const execution = await executeTool(
        input.tools,
        toolName,
        args,
        executedTools
      );

      if (execution.stop) {
        const finalPayload = requireFinalPayload(
          execution.finalPayload,
          toolName
        );
        logger.info("runToolAgent.finalized", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "github_copilot_anthropic",
          terminalToolName: toolName,
          executedToolCount: executedTools.length,
          finalTextPreview: previewText(
            extractSuggestedResponse(finalPayload) || lastAssistantText
          ),
        });
        return buildFinalAgentResult(
          input,
          executedTools,
          finalPayload,
          extractSuggestedResponse(finalPayload) || lastAssistantText
        );
      }

      toolResults.push({
        type: "tool_result",
        tool_use_id: typeof toolUse.id === "string" ? toolUse.id : "",
        content: JSON.stringify(execution.result),
      });
    }

    messages.push({
      role: "user",
      content: toolResults as any,
    });
  }

  return buildFallbackAgentResult(input, executedTools, lastAssistantText);
}

async function runGeminiToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  const genAI = new GoogleGenerativeAI(input.apiKey);
  const model = genAI.getGenerativeModel({ model: input.model });
  const history = input.conversationHistory.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const lastMessage = history.pop();
  const currentRequest =
    lastMessage?.role === "user"
      ? lastMessage.parts
      : [{ text: lastMessage?.parts?.[0]?.text || "Continue the conversation." }];

  const chat = model.startChat({
    history,
    tools: [
      {
        functionDeclarations: input.tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          parameters: toGeminiSchema(tool.parameters),
        })) as any,
      },
    ],
    toolConfig: {
      functionCallingConfig: {
        mode: FunctionCallingMode.AUTO,
      },
    },
    systemInstruction: input.referenceContext?.trim()
      ? `${input.systemPrompt}\n\n${buildReferenceContextEnvelope(
          input.referenceContext
        )}`
      : input.systemPrompt,
    generationConfig: {
      temperature: input.temperature ?? 0.2,
    },
  });

  const executedTools: AgentToolExecutionRecord[] = [];
  let pendingRequest: Array<Record<string, unknown>> = currentRequest as Array<
    Record<string, unknown>
  >;
  let lastAssistantText = "";
  let usedRepairTurn = false;

  for (let round = 0; round < (input.maxToolRounds || 8); round += 1) {
    logger.info("runToolAgent.roundRequest", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      maxRounds: input.maxToolRounds || 8,
      protocol: "gemini",
      requestPartCount: pendingRequest.length,
      latestUserMessage: previewLatestGeminiRequest(pendingRequest),
      availableTools: input.tools.map((tool) => tool.name),
      hasReferenceContext: Boolean(input.referenceContext?.trim()),
      usedRepairTurn,
    });
    const result = await chat.sendMessage(pendingRequest as any);
    const response = result.response;
    const functionCalls = response.functionCalls() || [];
    const text = response.text().trim();

    if (text) {
      lastAssistantText = text;
    }

    logger.info("runToolAgent.roundResponse", {
      provider: input.provider,
      model: input.model,
      round: round + 1,
      protocol: "gemini",
      toolCallCount: functionCalls.length,
      toolNames: functionCalls.map((functionCall) => functionCall.name || ""),
      assistantTextPreview: previewText(text),
    });
    if (functionCalls.length === 0) {
      if (!usedRepairTurn) {
        usedRepairTurn = true;
        pendingRequest = [{ text: buildToolRepairNotice(input.tools) }];
        logger.warn("runToolAgent.noToolCallsRepairing", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "gemini",
          assistantTextPreview: previewText(lastAssistantText),
        });
        continue;
      }
      logger.warn("runToolAgent.noToolCallsFallback", {
        provider: input.provider,
        model: input.model,
        round: round + 1,
        protocol: "gemini",
        assistantTextPreview: previewText(lastAssistantText),
      });
      return buildFallbackAgentResult(input, executedTools, lastAssistantText);
    }

    const functionResponses: Array<Record<string, unknown>> = [];

    for (const functionCall of functionCalls) {
      const execution = await executeTool(
        input.tools,
        functionCall.name || "",
        safeObject(functionCall.args),
        executedTools
      );

      if (execution.stop) {
        const finalPayload = requireFinalPayload(
          execution.finalPayload,
          functionCall.name || ""
        );
        logger.info("runToolAgent.finalized", {
          provider: input.provider,
          model: input.model,
          round: round + 1,
          protocol: "gemini",
          terminalToolName: functionCall.name || "",
          executedToolCount: executedTools.length,
          finalTextPreview: previewText(
            extractSuggestedResponse(finalPayload) || lastAssistantText
          ),
        });
        return buildFinalAgentResult(
          input,
          executedTools,
          finalPayload,
          extractSuggestedResponse(finalPayload) || lastAssistantText
        );
      }

      functionResponses.push({
        functionResponse: {
          name: functionCall.name,
          response: safeObject(execution.result),
        },
      });
    }

    pendingRequest = functionResponses;
  }

  return buildFallbackAgentResult(input, executedTools, lastAssistantText);
}

async function runMockToolAgent<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>
): Promise<ToolAgentRunResult<TFinalPayload>> {
  logger.info("runToolAgent.mockStart", {
    provider: input.provider,
    model: input.model,
    toolNames: input.tools.map((tool) => tool.name),
    latestUserMessage: previewText(
      [...input.conversationHistory]
        .reverse()
        .find((message) => message.role === "user")
        ?.content || ""
    ),
  });
  const mockExecutedTools: AgentToolExecutionRecord[] = [];
  const mockLatestUserMessage =
    [...input.conversationHistory]
      .reverse()
      .find((message) => message.role === "user")
      ?.content || "";
  let mockFallbackText = mockLatestUserMessage
    ? `Thanks for the message. I'm checking the right details for "${mockLatestUserMessage}" and will help from there.`
    : "Thanks for the message. I'm here and ready to help.";
  let mockReasoning = "Mock tool agent fallback response.";

  const mockKbTool = input.tools.find(
    (tool) => tool.name === "lookupKnowledgeBase"
  );
  if (mockKbTool && looksLikeKnowledgeQuestion(mockLatestUserMessage)) {
    const mockExecution = await executeTool(
      input.tools,
      "lookupKnowledgeBase",
      { query: mockLatestUserMessage, maxResults: 3 },
      mockExecutedTools
    );
    const mockContext =
      safeObject(mockExecution.result).context &&
      typeof safeObject(mockExecution.result).context === "string"
        ? String(safeObject(mockExecution.result).context)
        : "";

    if (mockContext.trim()) {
      mockFallbackText = `${summarizeKnowledgeContext(
        mockContext
      )} If you'd like, I can narrow this down further based on your budget or preferred location.`;
      mockReasoning =
        "Mock tool agent answered the user's factual question from the knowledge base.";
    }
  }

  const mockReplyTool = input.tools.find((tool) => tool.name === "replyToLead");
  const mockFinalizeTool = input.tools.find(
    (tool) => tool.name === "finalizeConversationTurn"
  );
  if (mockReplyTool && mockFinalizeTool) {
    await executeTool(
      input.tools,
      "replyToLead",
      {
        message: mockFallbackText,
        assetId: null,
      },
      mockExecutedTools
    );

    const mockFinalExecution = await executeTool(
      input.tools,
      "finalizeConversationTurn",
      {
        score: 50,
        status: "NEEDS_MORE_INFO",
        reasoning: mockReasoning,
        extractedInfo: {},
        nextAction: "ASK_MORE",
      },
      mockExecutedTools
    );

    if (mockFinalExecution.stop) {
      const mockFinalPayload = requireFinalPayload(
        mockFinalExecution.finalPayload,
        "finalizeConversationTurn"
      );
      logger.info("runToolAgent.finalized", {
        provider: input.provider,
        model: input.model,
        protocol: "mock",
        terminalToolName: "finalizeConversationTurn",
        executedToolCount: mockExecutedTools.length,
        finalTextPreview: previewText(
          extractSuggestedResponse(mockFinalPayload) || mockFallbackText
        ),
      });
      return buildFinalAgentResult(
        input,
        mockExecutedTools,
        mockFinalPayload,
        extractSuggestedResponse(mockFinalPayload) || mockFallbackText
      );
    }
  }

  const executedTools: AgentToolExecutionRecord[] = [];
  const latestUserMessage =
    [...input.conversationHistory]
      .reverse()
      .find((message) => message.role === "user")
      ?.content || "";
  let fallbackText = latestUserMessage
    ? `Thanks for the message. I’m checking the right details for "${latestUserMessage}" and will help from there.`
    : "Thanks for the message. I’m here and ready to help.";

  const kbTool = input.tools.find((tool) => tool.name === "lookupKnowledgeBase");
  if (kbTool && looksLikeKnowledgeQuestion(latestUserMessage)) {
    const execution = await executeTool(
      input.tools,
      "lookupKnowledgeBase",
      { query: latestUserMessage, maxResults: 3 },
      executedTools
    );
    const context =
      safeObject(execution.result).context &&
      typeof safeObject(execution.result).context === "string"
        ? String(safeObject(execution.result).context)
        : "";
    if (context.trim()) {
      fallbackText = summarizeKnowledgeContext(context);
    }
  }

  return buildFallbackAgentResult(input, executedTools, fallbackText);
}

async function executeTool<TFinalPayload>(
  tools: AgentToolDefinition<TFinalPayload>[],
  toolName: string,
  args: Record<string, unknown>,
  executedTools: AgentToolExecutionRecord[]
) {
  const tool = tools.find((candidate) => candidate.name === toolName);
  if (!tool) {
    throw new Error(`Tool agent attempted unknown tool: ${toolName}`);
  }

  try {
    const execution = await tool.execute(args);
    executedTools.push({
      name: toolName,
      arguments: args,
      result: execution.result,
    });
    logger.info("runToolAgent.toolExecuted", {
      toolName,
      argumentKeys: Object.keys(args),
      stop: Boolean(execution.stop),
      resultKeys:
        execution.result && typeof execution.result === "object"
          ? Object.keys(execution.result as Record<string, unknown>)
          : [],
      accepted:
        execution.result &&
        typeof execution.result === "object" &&
        "accepted" in (execution.result as Record<string, unknown>)
          ? Boolean((execution.result as Record<string, unknown>).accepted)
          : undefined,
      success:
        execution.result &&
        typeof execution.result === "object" &&
        "success" in (execution.result as Record<string, unknown>)
          ? Boolean((execution.result as Record<string, unknown>).success)
          : undefined,
      resultError:
        execution.result &&
        typeof execution.result === "object" &&
        "error" in (execution.result as Record<string, unknown>)
          ? String((execution.result as Record<string, unknown>).error || "")
          : undefined,
    });
    return execution;
  } catch (error) {
    const result = {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
    executedTools.push({
      name: toolName,
      arguments: args,
      result,
    });
    logger.error("runToolAgent.toolFailed", error, {
      toolName,
      argumentKeys: Object.keys(args),
    });
    return { result };
  }
}

async function buildFallbackAgentResult<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>,
  executedTools: AgentToolExecutionRecord[],
  plainText: string
): Promise<ToolAgentRunResult<TFinalPayload>> {
  logger.warn("runToolAgent.buildFallbackResult", {
    provider: input.provider,
    model: input.model,
    executedToolCount: executedTools.length,
    plainTextPreview: previewText(plainText),
  });
  const finalPayload = input.fallbackFinalizer(
    plainText || "Thanks for your message. Could you share a little more so I can help properly?"
  );
  const toolBackedResult = await tryBuildToolBackedFallbackResult(
    input,
    executedTools,
    finalPayload
  );

  if (toolBackedResult) {
    return toolBackedResult;
  }

  return buildFinalAgentResult(
    input,
    executedTools,
    finalPayload,
    extractSuggestedResponse(finalPayload) || plainText
  );
}

async function tryBuildToolBackedFallbackResult<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>,
  executedTools: AgentToolExecutionRecord[],
  fallbackPayload: TFinalPayload
) {
  const toolNames = input.tools.map((tool) => tool.name);
  if (
    !toolNames.includes("replyToLead") ||
    !toolNames.includes("finalizeConversationTurn")
  ) {
    return null;
  }

  const fallbackReply =
    extractSuggestedResponse(fallbackPayload) ||
    "Thanks for your message. Could you share a little more so I can help properly?";

  const replyExecution = await executeTool(
    input.tools,
    "replyToLead",
    {
      message: fallbackReply,
      assetId: readNullableStringField(fallbackPayload, "assetId"),
    },
    executedTools
  );
  const replyAccepted =
    replyExecution.result &&
    typeof replyExecution.result === "object" &&
    (replyExecution.result as Record<string, unknown>).accepted === true;

  if (!replyAccepted) {
    logger.warn("runToolAgent.toolBackedFallbackReplyRejected", {
      provider: input.provider,
      model: input.model,
      replyResult: replyExecution.result,
    });
    return null;
  }

  const finalizeExecution = await executeTool(
    input.tools,
    "finalizeConversationTurn",
    buildFinalizeArgumentsFromPayload(fallbackPayload),
    executedTools
  );

  if (!finalizeExecution.stop) {
    logger.warn("runToolAgent.toolBackedFallbackFinalizeRejected", {
      provider: input.provider,
      model: input.model,
      finalizeResult: finalizeExecution.result,
    });
    return null;
  }

  const finalPayload = requireFinalPayload(
    finalizeExecution.finalPayload,
    "finalizeConversationTurn"
  );

  logger.info("runToolAgent.toolBackedFallbackFinalized", {
    provider: input.provider,
    model: input.model,
    executedToolCount: executedTools.length,
    finalTextPreview: previewText(
      extractSuggestedResponse(finalPayload) || fallbackReply
    ),
  });

  return buildFinalAgentResult(
    input,
    executedTools,
    finalPayload,
    extractSuggestedResponse(finalPayload) || fallbackReply
  );
}

function buildFinalizeArgumentsFromPayload(payload: unknown) {
  const record =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};

  return {
    score: normalizeFallbackNumber(record.score, 50),
    status: normalizeFallbackString(record.status, "NEEDS_MORE_INFO"),
    reasoning: normalizeFallbackString(
      record.reasoning,
      "Tool-backed fallback finalization after the model did not call tools."
    ),
    extractedInfo:
      record.extractedInfo &&
      typeof record.extractedInfo === "object" &&
      !Array.isArray(record.extractedInfo)
        ? (record.extractedInfo as Record<string, unknown>)
        : {},
    nextAction: normalizeFallbackString(record.nextAction, "ASK_MORE"),
  };
}

function normalizeFallbackString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function normalizeFallbackNumber(value: unknown, fallback: number) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function readNullableStringField(value: unknown, key: string) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const field = (value as Record<string, unknown>)[key];
  return typeof field === "string" && field.trim() ? field.trim() : null;
}

function buildFinalAgentResult<TFinalPayload>(
  input: ToolAgentRunInput<TFinalPayload>,
  executedTools: AgentToolExecutionRecord[],
  finalPayload: TFinalPayload,
  finalText: string
): ToolAgentRunResult<TFinalPayload> {
  logger.info("runToolAgent.buildFinalResult", {
    provider: input.provider,
    model: input.model,
    executedToolCount: executedTools.length,
    finalTextPreview: previewText(finalText),
  });
  return {
    provider: input.provider,
    model: input.model,
    finalText:
      finalText ||
      (finalPayload &&
      typeof finalPayload === "object" &&
      "suggestedResponse" in (finalPayload as Record<string, unknown>)
        ? String((finalPayload as Record<string, unknown>).suggestedResponse || "")
        : ""),
    finalPayload,
    executedTools,
  };
}

function buildReferenceContextEnvelope(referenceContext: string) {
  return [
    "REFERENCE CONTEXT FOR THIS TURN:",
    "- This block is system-provided grounding, not a customer message.",
    "- Use it for factual accuracy, personalization, and tool decisions.",
    "- Do not respond to this block directly. Respond only to the customer's actual message.",
    "",
    referenceContext,
  ].join("\n");
}

function buildToolRepairNotice<TFinalPayload>(
  tools: AgentToolDefinition<TFinalPayload>[]
) {
  const toolNames = tools.map((tool) => tool.name);
  const hasReplyTool = toolNames.includes("replyToLead");
  const hasFinalizeTool = toolNames.includes("finalizeConversationTurn");

  return [
    "SYSTEM REPAIR NOTICE:",
    "Your last response did not use tools, so the turn is not complete.",
    "Continue by using the available tools instead of answering in plain text.",
    hasReplyTool
      ? "- You must call replyToLead with the exact lead-facing WhatsApp reply."
      : "",
    hasFinalizeTool
      ? "- You must then call finalizeConversationTurn to finish the turn."
      : "",
    toolNames.includes("lookupKnowledgeBase")
      ? "- If the lead asked a factual question, use lookupKnowledgeBase before replying."
      : "",
    hasReplyTool && hasFinalizeTool
      ? "- For a simple greeting or unclear message, call replyToLead with a warm acknowledgement and one helpful qualifying question, then finalizeConversationTurn with status NEEDS_MORE_INFO and nextAction ASK_MORE."
      : "",
    "- Do not explain the tool rules to the lead.",
  ]
    .filter(Boolean)
    .join("\n");
}

function createOpenAICompatibleClient(provider: LLMProvider, apiKey: string) {
  if (provider === "OPENROUTER") {
    return new OpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
      timeout: 25000,
    });
  }

  if (provider === "GITHUB_MODELS") {
    return new OpenAI({
      apiKey,
      baseURL: "https://models.github.ai/inference",
      defaultHeaders: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2026-03-10",
      },
      timeout: 25000,
    });
  }

  return new OpenAI({ apiKey, timeout: 25000 });
}

async function createGitHubModelsToolChatCompletion(input: {
  apiKey: string;
  model: string;
  messages: Array<Record<string, unknown>>;
  tools: Array<Record<string, unknown>>;
  temperature: number;
}) {
  const runtime = await resolveGitHubRuntime(input.apiKey, "models");
  const response = await fetch(`${runtime.apiBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runtime.token}`,
      ...runtime.headers,
    },
    body: JSON.stringify({
      model: normalizeGitHubRuntimeModelId(input.model, runtime, "chat"),
      messages: input.messages,
      tools: input.tools,
      tool_choice: "auto",
      parallel_tool_calls: false,
      temperature: input.temperature,
      max_tokens: 900,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });

  const rawBody = await response.text();
  const result = tryParseJson(rawBody);
  if (!response.ok) {
    const message =
      readProviderErrorMessage(result) ||
      rawBody.trim() ||
      `GitHub ${runtime.mode === "copilot" ? "Copilot" : "Models"} tool request failed (${response.status})`;
    throw new Error(message);
  }

  if (!result || typeof result !== "object") {
    throw new Error(
      `GitHub ${runtime.mode === "copilot" ? "Copilot" : "Models"} tool request returned an invalid response body.`
    );
  }

  return result as any;
}

async function createGitHubCopilotAnthropicMessage(input: {
  runtime: GitHubRuntimeConfig;
  model: string;
  system: string;
  messages: Array<Record<string, unknown>>;
  tools?: Array<Record<string, unknown>>;
  temperature: number;
}) {
  const response = await fetch(
    `${input.runtime.apiBaseUrl.replace(/\/+$/, "")}/v1/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.runtime.token}`,
        ...input.runtime.headers,
        ...buildGitHubCopilotDynamicHeaders(input.messages),
        Accept: "application/json",
        "Content-Type": "application/json",
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: input.model,
        system: input.system,
        messages: input.messages,
        ...(input.tools?.length ? { tools: input.tools } : {}),
        max_tokens: 1400,
        temperature: input.temperature,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    }
  );

  const rawBody = await response.text();
  const result = tryParseJson(rawBody);
  if (!response.ok) {
    const message =
      readProviderErrorMessage(result) ||
      rawBody.trim() ||
      `GitHub Copilot Claude request failed (${response.status})`;
    throw new Error(message);
  }

  if (!result || typeof result !== "object") {
    throw new Error("GitHub Copilot Claude request returned invalid JSON.");
  }

  return result as {
    content?: Array<Record<string, unknown>>;
    stop_reason?: string | null;
    usage?: unknown;
  };
}

function buildGitHubCopilotResponsesInput(
  messages: AgentConversationMessage[]
) {
  return messages.map((message) =>
    message.role === "assistant"
      ? ({
          type: "message",
          role: "assistant",
          content: [{ type: "output_text", text: message.content }],
        } as const)
      : ({
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: message.content }],
        } as const)
  );
}

function previewLatestConversationUserMessage(
  messages: AgentConversationMessage[]
) {
  return previewText(
    [...messages].reverse().find((message) => message.role === "user")?.content ||
      ""
  );
}

function readResponsesOutputText(response: {
  output_text?: unknown;
  output?: unknown;
}) {
  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }

  if (!Array.isArray(response.output)) {
    return "";
  }

  return response.output
    .flatMap((item) => {
      if (!item || typeof item !== "object") {
        return [];
      }

      const record = item as Record<string, unknown>;
      if (record.type !== "message" || !Array.isArray(record.content)) {
        return [];
      }

      return record.content
        .map((part) =>
          part &&
          typeof part === "object" &&
          (part as Record<string, unknown>).type === "output_text" &&
          typeof (part as Record<string, unknown>).text === "string"
            ? String((part as Record<string, unknown>).text)
            : ""
        )
        .filter(Boolean);
    })
    .join("\n")
    .trim();
}

function readOpenAIMessageContent(content: unknown) {
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }

        if (
          part &&
          typeof part === "object" &&
          "type" in part &&
          part.type === "text" &&
          "text" in part &&
          typeof part.text === "string"
        ) {
          return part.text;
        }

        return "";
      })
      .join("\n")
      .trim();
  }

  return "";
}

function safeParseToolArguments(raw: unknown) {
  if (typeof raw !== "string") {
    return safeObject(raw);
  }

  try {
    return safeObject(JSON.parse(raw));
  } catch {
    return {};
  }
}

function safeObject(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function tryParseJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function readProviderErrorMessage(value: unknown) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const nestedError = record.error;
  if (nestedError && typeof nestedError === "object") {
    const nestedMessage = (nestedError as Record<string, unknown>).message;
    if (typeof nestedMessage === "string" && nestedMessage.trim()) {
      return nestedMessage.trim();
    }
  }

  const message = record.message;
  if (typeof message === "string" && message.trim()) {
    return message.trim();
  }

  return null;
}

function requireFinalPayload<TFinalPayload>(
  payload: TFinalPayload | undefined,
  toolName: string
) {
  if (payload === undefined) {
    throw new Error(
      `Tool agent terminal tool "${toolName}" did not return a final payload.`
    );
  }

  return payload;
}

function extractSuggestedResponse(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const suggestedResponse = (payload as Record<string, unknown>).suggestedResponse;
  return typeof suggestedResponse === "string" ? suggestedResponse : "";
}

function toGeminiSchema(schema: ToolJsonSchema): Record<string, unknown> {
  const schemaType = readSchemaType(schema.type);
  const converted: Record<string, unknown> = {
    type: schemaType,
  };

  if (typeof schema.description === "string" && schema.description.trim()) {
    converted.description = schema.description;
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    converted.enum = schema.enum;
  }

  if (schemaType === SchemaType.OBJECT) {
    const properties = safeObject(schema.properties);
    converted.properties = Object.fromEntries(
      Object.entries(properties).map(([key, value]) => [
        key,
        toGeminiSchema(safeObject(value)),
      ])
    );

    if (Array.isArray(schema.required) && schema.required.length > 0) {
      converted.required = schema.required.filter(
        (value): value is string => typeof value === "string"
      );
    }
  }

  if (schemaType === SchemaType.ARRAY && schema.items) {
    converted.items = toGeminiSchema(safeObject(schema.items));
  }

  return converted;
}

function readSchemaType(value: unknown) {
  switch (String(value || "").toLowerCase()) {
    case "string":
      return SchemaType.STRING;
    case "number":
      return SchemaType.NUMBER;
    case "integer":
      return SchemaType.INTEGER;
    case "boolean":
      return SchemaType.BOOLEAN;
    case "array":
      return SchemaType.ARRAY;
    default:
      return SchemaType.OBJECT;
  }
}

function looksLikeKnowledgeQuestion(message: string) {
  const trimmed = message.trim();
  if (!trimmed) {
    return false;
  }

  if (trimmed.includes("?")) {
    return true;
  }

  return /(?:^|\b)(what|which|where|when|why|how|price|pricing|cost|budget|location|amenities|amenity|configuration|bhk|sqft|sq\.?\s*ft|project|possession|availability|brochure|layout|floor plan|faq|documents|process|policy|contact|phone|email|investment|nri|yield|rental|management)(?:\b|$)/i.test(
    trimmed
  );
}

function summarizeKnowledgeContext(context: string) {
  const summary = context
    .replace(/\s+/g, " ")
    .replace(/Retrieved knowledge sources:/gi, "")
    .replace(/\[Source:[^\]]+\]\s*/gi, "")
    .trim();

  if (!summary) {
    return "I found some relevant details and can narrow them down if you tell me your budget, location, or configuration preference.";
  }

  return summary.length <= 420 ? summary : `${summary.slice(0, 417)}...`;
}

function previewText(value: string, maxLength = 220) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "";
  }

  return normalized.length <= maxLength
    ? normalized
    : `${normalized.slice(0, maxLength - 3)}...`;
}

function previewLatestUserMessage(messages: Array<Record<string, unknown>>) {
  const latestUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === "user");

  return previewText(String(latestUserMessage?.content || ""));
}

function previewLatestAnthropicUserMessage(
  messages: Array<{ role: string; content: unknown }>
) {
  const latestUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === "user");

  if (typeof latestUserMessage?.content === "string") {
    return previewText(latestUserMessage.content);
  }

  if (Array.isArray(latestUserMessage?.content)) {
    return previewText(
      latestUserMessage.content
        .map((entry) =>
          entry &&
          typeof entry === "object" &&
          "type" in entry &&
          entry.type === "text" &&
          "text" in entry
            ? String(entry.text || "")
            : ""
        )
        .join(" ")
    );
  }

  return "";
}

function previewLatestGeminiRequest(parts: Array<Record<string, unknown>>) {
  return previewText(
    parts
      .map((part) =>
        typeof part.text === "string"
          ? part.text
          : part.functionResponse &&
              typeof part.functionResponse === "object" &&
              "name" in part.functionResponse
            ? `functionResponse:${String(part.functionResponse.name || "")}`
            : ""
      )
      .join(" ")
  );
}
