import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

export type LLMProvider = 'OPENAI' | 'ANTHROPIC' | 'GEMINI';

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  usage?: { promptTokens: number; completionTokens: number };
}

export async function chatCompletion(
  provider: LLMProvider,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number = 0.7
): Promise<LLMResponse> {
  switch (provider) {
    case "OPENAI":
      return openAIChat(apiKey, model, messages, temperature);
    case "ANTHROPIC":
      return anthropicChat(apiKey, model, messages, temperature);
    case "GEMINI":
      return geminiChat(apiKey, model, messages, temperature);
    default:
      throw new Error(`Unsupported LLM provider: ${provider}`);
  }
}

async function openAIChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model,
    messages,
    temperature,
  });

  return {
    content: response.choices[0].message.content || "",
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens,
          completionTokens: response.usage.completion_tokens,
        }
      : undefined,
  };
}

async function anthropicChat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  temperature: number
): Promise<LLMResponse> {
  const client = new Anthropic({ apiKey });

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

// Embedding generation (always uses OpenAI ada-002 for pgvector compatibility)
export async function generateEmbedding(
  apiKey: string,
  text: string
): Promise<number[]> {
  const client = new OpenAI({ apiKey });
  const response = await client.embeddings.create({
    model: "text-embedding-ada-002",
    input: text,
  });
  return response.data[0].embedding;
}
