import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  buildGitHubCopilotDynamicHeaders,
  isGitHubCopilotAnthropicModel,
  normalizeGitHubRuntimeModelId,
  resolveGitHubRuntime,
} from "@/lib/ai/github-runtime";
import { executeWithOptionalTemperature } from "@/lib/ai/temperature";
import { createCorrelationId, createLogger } from "@/lib/logging";
import { shouldUseMockService } from "@/lib/mock-mode";

export type LLMProvider =
  | "OPENAI"
  | "ANTHROPIC"
  | "GEMINI"
  | "GITHUB"
  | "GITHUB_MODELS"
  | "GROQ"
  | "OPENROUTER";
export type EmbeddingProvider = "OPENAI" | "OPENROUTER";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: { promptTokens: number; completionTokens: number };
}

export interface EmbeddingRequestConfig {
  provider: EmbeddingProvider;
  apiKey: string;
  model: string;
}

const logger = createLogger({ component: "llmGateway" });
const CHAT_COMPLETION_TIMEOUT_MS = 15_000;

export async function chatCompletion(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number = 0.7
): Promise<LLMResponse> {
  const requestId = createCorrelationId("llm_chat");
  const timer = logger.startTimer("chatCompletion", {
    requestId,
    provider,
    model,
    temperature,
    messageCount: messages.length,
    messages: summarizeMessages(messages),
    mockMode: shouldUseMockService(apiKey),
  });

  if (shouldUseMockService(apiKey)) {
    const response = mockChatCompletion(messages);
    timer.success({
      requestId,
      responseLength: response.content.length,
      contentPreview: previewText(response.content),
      usage: response.usage || null,
    });
    return response;
  }

  try {
    const response = await withChatCompletionTimeout(
      (async () => {
        switch (provider) {
          case "OPENAI":
            return openAIChat(apiKey, model, messages, temperature);
          case "ANTHROPIC":
            return anthropicChat(apiKey, model, messages, temperature);
          case "GEMINI":
            return geminiChat(apiKey, model, messages, temperature);
          case "GITHUB":
            return githubChat(apiKey, model, messages, temperature, "copilot");
          case "GITHUB_MODELS":
            return githubChat(apiKey, model, messages, temperature, "models");
          case "GROQ":
            return groqChat(apiKey, model, messages, temperature);
          case "OPENROUTER":
            return openRouterChat(apiKey, model, messages, temperature);
          default:
            throw new Error(`Unsupported LLM provider: ${provider}`);
        }
      })(),
      { provider, model, timeoutMs: CHAT_COMPLETION_TIMEOUT_MS }
    );

    timer.success({
      requestId,
      responseLength: response.content.length,
      contentPreview: previewText(response.content),
      usage: response.usage || null,
    });
    return response;
  } catch (error) {
    timer.fail(error, {
      requestId,
      provider,
      model,
      messageCount: messages.length,
    });
    throw error;
  }
}

async function openAIChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new OpenAI({ apiKey, timeout: CHAT_COMPLETION_TIMEOUT_MS });
  const response = await executeWithOptionalTemperature({
    provider: "OPENAI",
    model,
    temperature,
    operation: "chat.completions",
    execute: (includeTemperature) =>
      client.chat.completions.create({
        model,
        messages,
        ...(includeTemperature ? { temperature } : {}),
      }),
  });

  return {
    content: readChatMessageContent(response.choices[0]?.message?.content),
    usage: mapTokenUsage(response.usage),
  };
}

async function anthropicChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new Anthropic({ apiKey, timeout: CHAT_COMPLETION_TIMEOUT_MS });

  const systemMessage = messages.find((m) => m.role === "system");
  const chatMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

  const response = await client.messages.create({
    model: model || "claude-sonnet-4-20250514",
    max_tokens: 2048,
    temperature,
    system: systemMessage?.content,
    messages: chatMessages,
  });

  const textBlock = response.content.find((b) => b.type === "text");

  return {
    content: textBlock?.text || "",
    usage: {
      promptTokens: response.usage.input_tokens,
      completionTokens: response.usage.output_tokens,
    },
  };
}

async function geminiChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const genModel = genAI.getGenerativeModel({ model: model || "gemini-pro" });

  const systemMessage = messages.find((m) => m.role === "system");
  const chatMessages = messages.filter((m) => m.role !== "system");

  const chat = genModel.startChat({
    history: chatMessages.slice(0, -1).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    generationConfig: { temperature },
    ...(systemMessage && {
      systemInstruction: { role: "system" as const, parts: [{ text: systemMessage.content }] },
    }),
  });

  const lastMessage = chatMessages[chatMessages.length - 1];
  const result = await chat.sendMessage(lastMessage.content);
  const response = result.response;

  return {
    content: response.text(),
  };
}

async function openRouterChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new OpenAI({
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
    timeout: CHAT_COMPLETION_TIMEOUT_MS,
  });
  const effectiveModel = model || "openai/gpt-5-mini";
  const response = await executeWithOptionalTemperature({
    provider: "OPENROUTER",
    model: effectiveModel,
    temperature,
    operation: "chat.completions",
    execute: (includeTemperature) =>
      client.chat.completions.create({
        model: effectiveModel,
        messages,
        ...(includeTemperature ? { temperature } : {}),
      }),
  });

  return {
    content: readChatMessageContent(response.choices[0]?.message?.content),
    usage: mapTokenUsage(response.usage),
  };
}

async function groqChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
    timeout: CHAT_COMPLETION_TIMEOUT_MS,
  });
  const effectiveModel = model || "openai/gpt-oss-120b";
  const response = await executeWithOptionalTemperature({
    provider: "GROQ",
    model: effectiveModel,
    temperature,
    operation: "chat.completions",
    execute: (includeTemperature) =>
      client.chat.completions.create({
        model: effectiveModel,
        messages,
        max_tokens: 900,
        ...(includeTemperature ? { temperature } : {}),
      }),
  });

  return {
    content: readChatMessageContent(response.choices[0]?.message?.content),
    usage: mapTokenUsage(response.usage),
  };
}

async function githubChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  _temperature: number,
  runtimePreference: "copilot" | "models"
): Promise<LLMResponse> {
  const runtime = await resolveGitHubRuntime(apiKey, runtimePreference);
  const normalizedModel = normalizeGitHubRuntimeModelId(model, runtime, "chat");

  if (runtime.mode === "copilot") {
    if (isGitHubCopilotAnthropicModel(normalizedModel)) {
      return githubCopilotAnthropicChat(
        runtime,
        normalizedModel,
        messages,
        _temperature
      );
    }

    const client = new OpenAI({
      apiKey: runtime.token,
      baseURL: runtime.apiBaseUrl,
      defaultHeaders: {
        ...runtime.headers,
        ...buildGitHubCopilotDynamicHeaders(messages),
      },
      timeout: CHAT_COMPLETION_TIMEOUT_MS,
    });
    const response = await executeWithOptionalTemperature({
      provider: "GITHUB",
      model: normalizedModel,
      temperature: _temperature,
      operation: "responses.create",
      execute: (includeTemperature) =>
        client.responses.create({
          model: normalizedModel,
          instructions:
            messages.find((message) => message.role === "system")?.content || undefined,
          input: buildGitHubResponsesInput(
            messages.filter((message) => message.role !== "system")
          ) as any,
          ...(includeTemperature ? { temperature: _temperature } : {}),
          max_output_tokens: 900,
        } as any),
    });

    if (response.error?.message) {
      throw new Error(response.error.message);
    }

    return {
      content: readResponsesOutputText(response),
      usage: mapTokenUsage(response.usage),
    };
  }

  const response = await fetch(`${runtime.apiBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runtime.token}`,
      ...runtime.headers,
    },
    body: JSON.stringify({
      model: normalizedModel,
      messages,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(CHAT_COMPLETION_TIMEOUT_MS),
  });

  const rawBody = await response.text();
  const result = tryParseJson(rawBody);
  if (!response.ok) {
    const message =
      readProviderErrorMessage(result) ||
      rawBody.trim() ||
      `GitHub Models request failed (${response.status})`;
    throw new Error(message);
  }

  return {
    content: readChatMessageContent(result?.choices?.[0]?.message?.content),
    usage: mapTokenUsage(result?.usage),
  };
}

function withChatCompletionTimeout<T>(
  promise: Promise<T>,
  input: { provider: LLMProvider; model: string; timeoutMs: number }
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      reject(
        new Error(
          `Chat completion timed out after ${input.timeoutMs}ms for ${input.provider}/${input.model}`
        )
      );
    }, input.timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeout) {
      clearTimeout(timeout);
    }
  });
}

async function githubCopilotAnthropicChat(
  runtime: Awaited<ReturnType<typeof resolveGitHubRuntime>>,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new Anthropic({
    authToken: runtime.token,
    baseURL: runtime.apiBaseUrl,
    defaultHeaders: {
      ...runtime.headers,
      "anthropic-dangerous-direct-browser-access": "true",
      ...buildGitHubCopilotDynamicHeaders(messages),
    },
    timeout: 25000,
  });
  const systemMessage = messages.find((m) => m.role === "system");
  const chatMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
  const response = await client.messages.create({
    model,
    max_tokens: 900,
    temperature,
    system: systemMessage?.content,
    messages: chatMessages,
  });
  const textBlock = response.content.find((block) => block.type === "text");

  return {
    content: textBlock?.text || "",
    usage: {
      promptTokens: response.usage.input_tokens,
      completionTokens: response.usage.output_tokens,
    },
  };
}

function buildGitHubResponsesInput(messages: ChatMessage[]) {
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

// Embedding generation is intentionally limited to OpenAI and OpenRouter.
export async function generateEmbedding(
  config: EmbeddingRequestConfig,
  text: string
): Promise<number[]> {
  const [embedding] = await generateEmbeddings(config, [text]);
  if (!embedding) {
    throw new Error("Embedding provider returned no embedding data.");
  }
  return embedding;
}

export async function generateEmbeddings(
  config: EmbeddingRequestConfig,
  texts: string[]
): Promise<number[][]> {
  const requestId = createCorrelationId("llm_embed");
  const timer = logger.startTimer("generateEmbeddings", {
    requestId,
    provider: config.provider,
    model: config.model,
    textCount: texts.length,
    texts: summarizeTexts(texts),
    mockMode: shouldUseMockService(config.apiKey),
  });

  if (texts.length === 0) {
    timer.success({
      requestId,
      provider: config.provider,
      model: config.model,
      textCount: 0,
      embeddingCount: 0,
    });
    return [];
  }

  if (shouldUseMockService(config.apiKey)) {
    const embeddings = texts.map((text) => generateMockEmbedding(text));
    timer.success({
      requestId,
      provider: config.provider,
      model: config.model,
      textCount: texts.length,
      embeddingCount: embeddings.length,
      embeddingDimensions: embeddings[0]?.length || 0,
    });
    return embeddings;
  }

  try {
    let embeddings: number[][];

    const client = new OpenAI({
      apiKey: config.apiKey,
      ...(config.provider === "OPENROUTER"
        ? { baseURL: "https://openrouter.ai/api/v1" }
        : {}),
    });
    const response = await retryEmbeddingRequest(() =>
      client.embeddings.create({
        model: config.model,
        input: texts,
      })
    );

    const responseData = Array.isArray(response.data) ? response.data : [];
    if (responseData.length === 0) {
      throw new Error(
        `${config.provider} embeddings request returned no embedding vectors for model ${config.model}.`
      );
    }

    embeddings = responseData
      .slice()
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);

    timer.success({
      requestId,
      provider: config.provider,
      model: config.model,
      textCount: texts.length,
      embeddingCount: embeddings.length,
      embeddingDimensions: embeddings[0]?.length || 0,
    });

    return embeddings;
  } catch (error) {
    timer.fail(error, {
      requestId,
      provider: config.provider,
      model: config.model,
      textCount: texts.length,
    });
    throw error;
  }
}

async function retryEmbeddingRequest<T>(operation: () => Promise<T>) {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientEmbeddingError(error)) {
        throw error;
      }
      await delay(400 * attempt * attempt);
    }
  }

  throw lastError;
}

function isTransientEmbeddingError(error: unknown) {
  const status =
    error && typeof error === "object" && "status" in error
      ? Number((error as { status?: unknown }).status)
      : null;
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return (
    status === 408 ||
    status === 409 ||
    status === 425 ||
    status === 429 ||
    Boolean(status && status >= 500) ||
    message.includes("fetch failed") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("temporarily unavailable") ||
    message.includes("rate limit")
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readChatMessageContent(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }

      if (
        part &&
        typeof part === "object" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text;
      }

      return "";
    })
    .filter(Boolean)
    .join("\n");
}

function mapTokenUsage(usage: unknown) {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }

  const promptTokens =
    "prompt_tokens" in usage && typeof usage.prompt_tokens === "number"
      ? usage.prompt_tokens
      : "input_tokens" in usage && typeof usage.input_tokens === "number"
        ? usage.input_tokens
        : 0;
  const completionTokens =
    "completion_tokens" in usage && typeof usage.completion_tokens === "number"
      ? usage.completion_tokens
      : "output_tokens" in usage && typeof usage.output_tokens === "number"
        ? usage.output_tokens
        : 0;

  if (!promptTokens && !completionTokens) {
    return undefined;
  }

  return {
    promptTokens,
    completionTokens,
  };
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

function mockChatCompletion(messages: ChatMessage[]): LLMResponse {
  const systemPrompt = messages.find((message) => message.role === "system")?.content || "";
  const latestUserMessage =
    [...messages].reverse().find((message) => message.role === "user")?.content || "";
  const fullConversation = messages
    .filter((message) => message.role !== "system")
    .map((message) => `${message.role}: ${message.content}`)
    .join("\n");

  if (systemPrompt.includes("lead qualification assistant")) {
    return {
      content: JSON.stringify(
        buildMockQualificationResponse(latestUserMessage, fullConversation, systemPrompt),
        null,
        2
      ),
    };
  }

  if (systemPrompt.includes("follow-up message writer")) {
    const name = extractNamedField(messages, /Name:\s*(.+)/i) || "there";
    const need = inferPrimaryNeed(fullConversation) || "your inquiry";

    return {
      content: JSON.stringify({
        message: `Hi ${name}, just checking in on ${need}. Happy to walk you through the next step on a quick call when you're ready.`,
        tone: "friendly",
        reasoning: "Mock follow-up generated from the latest need and lead name.",
        assetId: null,
      }),
    };
  }

  if (systemPrompt.includes("conversation summarizer")) {
    return {
      content: `Lead discussed ${inferPrimaryNeed(fullConversation) || "their inquiry"}, showed ${inferInterestLevel(fullConversation)}, and the next step is to continue follow-up toward booking.`,
    };
  }

  if (systemPrompt.includes("lead memory updater")) {
    return {
      content: JSON.stringify({
        summary:
          "Lead is actively engaging and the next best step is to continue follow-up toward qualification or booking.",
        latestUserIntent: latestUserMessage || "Continue the conversation",
        relationshipStage: inferInterestLevel(fullConversation),
        nextBestAction: "Continue follow-up",
        openQuestions: latestUserMessage.includes("?") ? [latestUserMessage] : [],
        extractedFacts: {
          needs: inferPrimaryNeed(fullConversation)
            ? [inferPrimaryNeed(fullConversation)]
            : [],
        },
      }),
    };
  }

  return {
    content: latestUserMessage
      ? `Mock response: ${latestUserMessage}`
      : "Mock response generated.",
  };
}

function buildMockQualificationResponse(
  latestUserMessage: string,
  fullConversation: string,
  systemPrompt: string
) {
  const loweredLatest = latestUserMessage.toLowerCase();
  const loweredConversation = fullConversation.toLowerCase();
  const knowledgeContext = extractKnowledgeContext(systemPrompt);
  const knowledgeSnippet = extractKnowledgeSnippet(knowledgeContext);
  const emailMatch = fullConversation.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const company =
    extractCompany(fullConversation) ||
    (loweredConversation.includes("shopify") ? "Shopify store" : undefined);

  const needs = buildNeedsList(loweredConversation);
  const objections: string[] = [];

  if (
    loweredConversation.includes("not interested") ||
    loweredConversation.includes("happy with what we have")
  ) {
    return {
      score: 10,
      status: "NOT_INTERESTED",
      reasoning: "Lead explicitly said they are not interested.",
      extractedInfo: {
        email: emailMatch?.[0],
        company,
        needs,
        objections: ["Already using another solution"],
      },
      nextAction: "DISQUALIFY",
      suggestedResponse:
        "Understood, thanks for letting me know. If anything changes later, feel free to message me here.",
      assetId: null,
    };
  }

  if (
    loweredConversation.includes("book") ||
    loweredConversation.includes("schedule a demo") ||
    loweredConversation.includes("tuesday at") ||
    loweredConversation.includes("tomorrow at")
  ) {
    return {
      score: 90,
      status: "QUALIFIED",
      reasoning: "Lead is ready to book and provided a clear scheduling signal.",
      extractedInfo: {
        email: emailMatch?.[0],
        company,
        needs,
        objections,
      },
      nextAction: "BOOK_CALL",
      suggestedResponse:
        "Absolutely. I can help get that booked. Let me line up the next available slot for you now.",
      assetId: null,
    };
  }

  if (
    loweredConversation.includes("call me") ||
    loweredConversation.includes("someone call") ||
    loweredConversation.includes("follow up") ||
    loweredConversation.includes("interested") ||
    loweredConversation.includes("tomorrow morning")
  ) {
    return {
      score: 74,
      status: "INTERESTED",
      reasoning: "Lead is interested and wants the conversation to continue through follow-up.",
      extractedInfo: {
        email: emailMatch?.[0],
        company,
        needs,
        objections,
      },
      nextAction: "FOLLOW_UP",
      suggestedResponse: knowledgeSnippet
        ? `${knowledgeSnippet} If it's easier, I can also have our AI assistant call you to walk through the details.`
        : "That makes sense. I can follow up with a quick call to walk through the details and next steps.",
      assetId: null,
    };
  }

  if (
    loweredLatest.includes("policy") ||
    loweredLatest.includes("price") ||
    loweredLatest.includes("pricing") ||
    loweredLatest.includes("procedure") ||
    loweredLatest.includes("how does")
  ) {
    return {
      score: 54,
      status: "NEEDS_MORE_INFO",
      reasoning: "Lead is still gathering information and asked a factual question.",
      extractedInfo: {
        email: emailMatch?.[0],
        company,
        needs,
        objections,
      },
      nextAction: "ASK_MORE",
      suggestedResponse: knowledgeSnippet
        ? `${knowledgeSnippet} Would you like me to explain anything else or arrange a quick call?`
        : "Happy to help. Could you share a bit more about what you're trying to solve so I can guide you properly?",
      assetId: null,
    };
  }

  return {
    score: 58,
    status: "INTERESTED",
    reasoning: "Lead appears warm enough to stay in follow-up.",
    extractedInfo: {
      email: emailMatch?.[0],
      company,
      needs,
      objections,
    },
    nextAction: "FOLLOW_UP",
    suggestedResponse:
      "Thanks for the context. It sounds like there could be a good fit here. I can keep the conversation moving and line up a quick follow-up if helpful.",
    assetId: null,
  };
}

function extractKnowledgeContext(systemPrompt: string) {
  const marker = "KNOWLEDGE BASE CONTEXT:";
  const index = systemPrompt.indexOf(marker);
  if (index === -1) {
    return "";
  }

  return systemPrompt.slice(index + marker.length).trim();
}

function extractKnowledgeSnippet(knowledgeContext: string) {
  const cleaned = knowledgeContext
    .replace(/\[[^\]]+\]\n?/g, "")
    .replace(/---/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return "";
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  return sentences.slice(0, 2).join(" ").slice(0, 260).trim();
}

function extractCompany(text: string) {
  const patterns = [
    /we(?:'re| are)\s+an?\s+(.+?)\s+company/i,
    /we run an?\s+(.+?)(?:\.|,|\n|$)/i,
    /our company is\s+(.+?)(?:\.|,|\n|$)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return undefined;
}

function buildNeedsList(loweredConversation: string) {
  const pairs = [
    ["follow-up", "follow-up automation"],
    ["whatsapp", "WhatsApp engagement"],
    ["book", "booking automation"],
    ["demo", "demo scheduling"],
    ["policy", "policy clarification"],
    ["price", "pricing clarity"],
    ["shopify", "Shopify integration"],
  ] as const;

  return pairs
    .filter(([needle]) => loweredConversation.includes(needle))
    .map(([, label]) => label);
}

function inferPrimaryNeed(fullConversation: string) {
  const lowered = fullConversation.toLowerCase();
  if (lowered.includes("policy")) return "your policy questions";
  if (lowered.includes("pricing") || lowered.includes("price")) return "pricing details";
  if (lowered.includes("shopify")) return "Shopify integration";
  if (lowered.includes("follow-up")) return "follow-up automation";
  if (lowered.includes("booking")) return "booking automation";
  return "";
}

function inferInterestLevel(fullConversation: string) {
  const lowered = fullConversation.toLowerCase();
  if (lowered.includes("not interested")) return "low interest";
  if (lowered.includes("book") || lowered.includes("schedule")) return "high interest";
  if (lowered.includes("interested") || lowered.includes("call me")) return "warm interest";
  return "moderate interest";
}

function extractNamedField(messages: ChatMessage[], pattern: RegExp) {
  for (const message of messages) {
    const match = message.content.match(pattern);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return "";
}

function generateMockEmbedding(text: string) {
  const vector = Array<number>(1536).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);

  if (tokens.length === 0) {
    return vector;
  }

  tokens.forEach((token, tokenIndex) => {
    let hash = 0;
    for (let i = 0; i < token.length; i += 1) {
      hash = (hash * 31 + token.charCodeAt(i) + tokenIndex) >>> 0;
    }

    for (let offset = 0; offset < 6; offset += 1) {
      const index = (hash + offset * 257) % vector.length;
      const sign = ((hash >> offset) & 1) === 0 ? 1 : -1;
      vector[index] += sign * (((hash >> (offset + 3)) & 7) + 1);
    }
  });

  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => value / magnitude);
}

function previewText(value: string, maxLength = 220) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength)}...`;
}

function summarizeMessages(messages: ChatMessage[]) {
  return messages.map((message, index) => ({
    index,
    role: message.role,
    chars: message.content.length,
    preview: previewText(message.content, 160),
  }));
}

function summarizeTexts(texts: string[]) {
  return texts.slice(0, 12).map((text, index) => ({
    index,
    chars: text.length,
    preview: previewText(text, 140),
  }));
}
