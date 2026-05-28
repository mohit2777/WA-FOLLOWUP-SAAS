import type { ChatMessage, LLMProvider } from "@/lib/ai/llm";

export type ToolJsonSchema = Record<string, unknown>;

export type AgentConversationMessage = ChatMessage;

export type AgentToolExecutionOutcome<TFinalPayload = unknown> = {
  result: unknown;
  stop?: boolean;
  finalPayload?: TFinalPayload;
};

export type AgentToolDefinition<TFinalPayload = unknown> = {
  name: string;
  description: string;
  parameters: ToolJsonSchema;
  execute: (
    args: Record<string, unknown>
  ) => Promise<AgentToolExecutionOutcome<TFinalPayload>>;
};

export type AgentToolExecutionRecord = {
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
  executedAt?: string;
  durationMs?: number;
};

export type ToolAgentRunInput<TFinalPayload = unknown> = {
  provider: LLMProvider;
  apiKey: string;
  model: string;
  systemPrompt: string;
  referenceContext?: string;
  conversationHistory: AgentConversationMessage[];
  tools: AgentToolDefinition<TFinalPayload>[];
  maxToolRounds?: number;
  maxOutputTokens?: number;
  providerTimeoutMs?: number;
  temperature?: number;
  toolChoice?: "auto" | "required";
  parallelToolCalls?: boolean;
  fallbackFinalizer: (plainText: string) => TFinalPayload;
  onToolExecuted?: (
    record: AgentToolExecutionRecord,
    executedTools: AgentToolExecutionRecord[]
  ) => void | Promise<void>;
};

export type ToolAgentRunResult<TFinalPayload = unknown> = {
  provider: LLMProvider;
  model: string;
  finalText: string;
  finalPayload: TFinalPayload;
  executedTools: AgentToolExecutionRecord[];
};
