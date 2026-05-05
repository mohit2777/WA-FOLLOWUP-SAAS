import {
  normalizeGitHubRuntimeModelId,
  resolveGitHubRuntime,
} from "@/lib/ai/github-runtime";
import { getCuratedChatModelOptions } from "@/lib/ai/model-defaults";

const META_GRAPH_URL = "https://graph.facebook.com/v21.0";
const VAPI_API_BASE = "https://api.vapi.ai";

export type MetaPhoneNumberSummary = {
  id: string;
  displayPhoneNumber: string;
  verifiedName?: string;
  qualityRating?: string;
  nameStatus?: string;
  status?: string;
};

export type MetaTemplateSummary = {
  id: string;
  name: string;
  status?: string;
  category?: string;
  language?: string;
  bodyText?: string;
  headerText?: string;
  footerText?: string;
  variableTokens: string[];
};

type MetaTemplateComponent = {
  type?: string;
  text?: string;
};

type MetaTemplatePage = {
  data?: Array<{
    id: string;
    name: string;
    status?: string;
    category?: string;
    language?: string;
    components?: MetaTemplateComponent[];
  }>;
  paging?: { next?: string };
};

export type VapiPhoneNumberSummary = {
  id: string;
  number?: string;
  name?: string;
  status?: string;
  provider?: string;
  assistantId?: string;
};

export type VapiToolSummary = {
  id: string;
  name?: string;
  type?: string;
  url?: string;
  serverUrl?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type VapiAssistantFieldOptions = {
  modelProviders: string[];
  modelNames: string[];
  modelNamesByProvider: Record<string, string[]>;
  voiceProviders: string[];
  voiceIds: string[];
  voiceIdsByProvider: Record<string, string[]>;
  transcriberProviders: string[];
  transcriberModels: string[];
  transcriberModelsByProvider: Record<string, string[]>;
  languages: string[];
  languagesByTranscriberProvider: Record<string, string[]>;
};

export type VapiAssistantMetadataSummary = {
  id: string;
  name?: string;
  modelProvider?: string;
  modelName?: string;
  voiceProvider?: string;
  voiceId?: string;
  transcriberProvider?: string;
  transcriberModel?: string;
  language?: string;
  firstMessage?: string;
  voicemailMessage?: string;
  endCallMessage?: string;
  systemPrompt?: string;
  metadataKeys: string[];
  promptPlaceholders: string[];
  fieldOptions: VapiAssistantFieldOptions;
};

export type AIModelSummary = {
  id: string;
  label: string;
  provider: string;
};

export async function listMetaPhoneNumbers(input: {
  accessToken: string;
  businessAccountId: string;
}) {
  const result = await metaFetchJson<{
    data?: Array<{
      id: string;
      display_phone_number?: string;
      verified_name?: string;
      quality_rating?: string;
      name_status?: string;
      status?: string;
    }>;
  }>(
    `${META_GRAPH_URL}/${input.businessAccountId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,name_status,status`,
    input.accessToken
  );

  return (result.data || []).map((item) => ({
    id: item.id,
    displayPhoneNumber: item.display_phone_number || item.id,
    verifiedName: item.verified_name,
    qualityRating: item.quality_rating,
    nameStatus: item.name_status,
    status: item.status,
  })) satisfies MetaPhoneNumberSummary[];
}

export async function listMetaTemplates(input: {
  accessToken: string;
  businessAccountId: string;
}) {
  const templates: MetaTemplateSummary[] = [];
  let nextUrl:
    | string
    | null = `${META_GRAPH_URL}/${input.businessAccountId}/message_templates?fields=id,name,status,category,language,components&limit=200`;

  while (nextUrl) {
    const page: MetaTemplatePage = await metaFetchJson<MetaTemplatePage>(
      nextUrl,
      input.accessToken
    );

    for (const item of page.data || []) {
      const components = item.components || [];
      const headerText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "HEADER"
        )?.text || "";
      const bodyText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "BODY"
        )?.text || "";
      const footerText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "FOOTER"
        )?.text || "";

      templates.push({
        id: item.id,
        name: item.name,
        status: item.status,
        category: item.category,
        language: item.language,
        headerText,
        bodyText,
        footerText,
        variableTokens: extractTemplateTokens(
          [headerText, bodyText, footerText].filter(Boolean).join("\n")
        ),
      });
    }

    nextUrl = page.paging?.next || null;
  }

  return templates;
}

export async function listVapiPhoneNumbers(apiKey: string) {
  const result = await vapiFetchJson<Array<Record<string, unknown>>>(
    "/phone-number",
    apiKey
  );

  return result.map((item) => ({
    id: String(item.id || ""),
    number: item.number ? String(item.number) : undefined,
    name: item.name ? String(item.name) : undefined,
    status: item.status ? String(item.status) : undefined,
    provider: item.provider ? String(item.provider) : undefined,
    assistantId: item.assistantId ? String(item.assistantId) : undefined,
  })) satisfies VapiPhoneNumberSummary[];
}

export async function listVapiTools(apiKey: string) {
  const result = await vapiFetchJson<Array<Record<string, unknown>> | { results?: Array<Record<string, unknown>> }>(
    "/tool?limit=100",
    apiKey
  );
  const tools = Array.isArray(result) ? result : result.results || [];

  return tools.map((item) => ({
    id: String(item.id || ""),
    name: item.name ? String(item.name) : undefined,
    type: item.type ? String(item.type) : undefined,
    url: item.url ? String(item.url) : undefined,
    serverUrl:
      item.server && typeof item.server === "object" && item.server !== null
        ? readOptionalString((item.server as Record<string, unknown>).url) ||
          undefined
        : undefined,
    createdAt: item.createdAt ? String(item.createdAt) : undefined,
    updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
  })) satisfies VapiToolSummary[];
}

export async function listVapiAssistants(apiKey: string) {
  const result = await vapiFetchJson<
    | Array<Record<string, unknown>>
    | {
        results?: Array<Record<string, unknown>>;
        data?: Array<Record<string, unknown>>;
      }
  >("/assistant", apiKey);
  const assistants = Array.isArray(result)
    ? result
    : result.results || result.data || [];

  return assistants
    .map(mapVapiAssistantMetadata)
    .filter((assistant) => assistant.id);
}

export async function getVapiAssistantMetadata(
  apiKey: string,
  assistantId: string
) {
  const result = await vapiFetchJson<Record<string, unknown>>(
    `/assistant/${encodeURIComponent(assistantId)}`,
    apiKey
  );

  return mapVapiAssistantMetadata(result);
}

export async function listOpenAiModels(
  apiKey: string,
  kind: "chat" | "embedding"
) {
  const response = await fetch("https://api.openai.com/v1/models", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message || `OpenAI request failed (${response.status})`;
    throw new Error(message);
  }

  const data: Array<Record<string, unknown>> = Array.isArray(result?.data)
    ? result.data
    : [];

  return data
    .map((item: Record<string, unknown>) => ({
      id: readOptionalString(item?.id),
      created: typeof item?.created === "number" ? item.created : 0,
    }))
    .filter(
      (item): item is { id: string; created: number } =>
        typeof item.id === "string" &&
        (kind === "embedding"
          ? isProbablyOpenAiEmbeddingModel(item.id)
          : isProbablyOpenAiChatModel(item.id))
    )
    .sort((left, right) => {
      if (right.created !== left.created) {
        return right.created - left.created;
      }
      return left.id.localeCompare(right.id);
    })
    .map((item: { id: string; created: number }) => ({
      id: item.id,
      label: item.id,
      provider: "OPENAI",
    })) satisfies AIModelSummary[];
}

export async function listAnthropicModels(apiKey: string) {
  const models: AIModelSummary[] = [];
  let afterId: string | null = null;

  do {
    const url = new URL("https://api.anthropic.com/v1/models");
    url.searchParams.set("limit", "1000");
    if (afterId) {
      url.searchParams.set("after_id", afterId);
    }

    const response = await fetch(url, {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      cache: "no-store",
    });

    const result = await response.json();
    if (!response.ok) {
      const message =
        result?.error?.message ||
        result?.message ||
        `Anthropic request failed (${response.status})`;
      throw new Error(message);
    }

    const data: Array<Record<string, unknown>> = Array.isArray(result?.data)
      ? result.data
      : [];
    for (const item of data) {
      const id = readOptionalString(item?.id);
      if (!id) {
        continue;
      }
      models.push({
        id,
        label: readOptionalString(item?.display_name) || id,
        provider: "ANTHROPIC",
      });
    }

    afterId =
      result?.has_more && typeof result?.last_id === "string"
        ? result.last_id
        : null;
  } while (afterId);

  return dedupeModels(models);
}

export async function listGeminiModels(
  apiKey: string,
  supportedAction: "generateContent" | "embedContent"
) {
  const models: AIModelSummary[] = [];
  let pageToken: string | null = null;

  do {
    const url = new URL("https://generativelanguage.googleapis.com/v1beta/models");
    url.searchParams.set("key", apiKey);
    url.searchParams.set("pageSize", "1000");
    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });

    const result = await response.json();
    if (!response.ok) {
      const message =
        result?.error?.message || `Gemini request failed (${response.status})`;
      throw new Error(message);
    }

    const data: Array<Record<string, unknown>> = Array.isArray(result?.models)
      ? result.models
      : [];
    for (const item of data) {
      const actions = readStringArray(
        item?.supportedGenerationMethods || item?.supportedActions
      );
      if (!actions.includes(supportedAction)) {
        continue;
      }

      const id =
        readOptionalString(item?.baseModelId) ||
        readOptionalString(item?.name)?.replace(/^models\//, "");
      if (!id) {
        continue;
      }

      models.push({
        id,
        label: readOptionalString(item?.displayName) || id,
        provider: "GEMINI",
      });
    }

    pageToken = readOptionalString(result?.nextPageToken);
  } while (pageToken);

  return dedupeModels(models);
}

export async function listGitHubModels(
  apiKey: string,
  kind: "chat" | "embedding",
  providerMode: "GITHUB" | "GITHUB_MODELS" = "GITHUB"
) {
  const runtime = await resolveGitHubRuntime(
    apiKey,
    providerMode === "GITHUB" ? "copilot" : "models"
  );
  const response = await fetch(runtime.catalogUrl, {
    headers: {
      Authorization: `Bearer ${runtime.token}`,
      ...runtime.headers,
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message ||
      result?.message ||
      `GitHub ${runtime.mode === "copilot" ? "Copilot" : "Models"} request failed (${response.status})`;
    throw new Error(message);
  }

  const data: Array<Record<string, unknown>> = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
      ? result.data
      : Array.isArray(result?.models)
        ? result.models
      : [];

  return data
    .map((item) => {
      const rawId =
        readOptionalString(item?.id) ||
        readOptionalString(item?.name) ||
        readOptionalString(item?.baseModelId);

      return {
        id: rawId
          ? normalizeGitHubRuntimeModelId(rawId, runtime, kind)
          : null,
        label:
          readOptionalString(item?.friendly_name) ||
          readOptionalString(item?.display_name) ||
          readOptionalString(item?.displayName) ||
          readOptionalString(item?.name) ||
          readOptionalString(item?.id),
        outputModalities: readStringArray(item?.supported_output_modalities),
        tags: readStringArray(item?.tags),
        supportedEndpoints: readStringArray(
          item?.supported_endpoints || item?.supportedEndpoints
        ),
      };
    })
    .filter(
      (item): item is {
        id: string;
        label: string;
        outputModalities: string[];
        tags: string[];
        supportedEndpoints: string[];
      } =>
        typeof item.id === "string" &&
        (kind === "embedding"
          ? isProbablyGitHubEmbeddingModel(
              item.id,
              item.outputModalities,
              item.tags,
              item.supportedEndpoints
            )
          : isProbablyGitHubChatModel(
              item.id,
              item.outputModalities,
              item.tags,
              item.supportedEndpoints
            ))
    )
    .filter((item) => {
      if (kind !== "chat") {
        return true;
      }

      const normalizedId = item.id.toLowerCase();
      const normalizedLabel = item.label.toLowerCase();
      return providerMode === "GITHUB"
        ? getCuratedChatModelOptions("GITHUB").some(
            (model) =>
              model.value.toLowerCase() === normalizedId ||
              model.label.toLowerCase() === normalizedLabel
          )
        : normalizedId === "openai/gpt-5-mini" ||
            normalizedId === "gpt-5-mini";
    })
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((item) => ({
      id: item.id,
      label: item.label,
      provider: providerMode,
    })) satisfies AIModelSummary[];
}

export async function listGroqModels(apiKey: string) {
  const response = await fetch("https://api.groq.com/openai/v1/models", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message || result?.message || `Groq request failed (${response.status})`;
    throw new Error(message);
  }

  const curatedIds = new Set(
    getCuratedChatModelOptions("GROQ").map((model) => model.value.toLowerCase())
  );
  const data: Array<Record<string, unknown>> = Array.isArray(result?.data)
    ? result.data
    : [];

  return data
    .map((item) => ({
      id: readOptionalString(item?.id),
      ownedBy: readOptionalString(item?.owned_by),
    }))
    .filter(
      (item): item is { id: string; ownedBy: string | null } =>
        typeof item.id === "string" && curatedIds.has(item.id.toLowerCase())
    )
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((item) => ({
      id: item.id,
      label: item.id,
      provider: "GROQ",
    })) satisfies AIModelSummary[];
}

export async function listOpenRouterModels(input?: {
  apiKey?: string | null;
  kind?: "chat" | "embedding";
}) {
  const url = new URL(
    input?.kind === "embedding"
      ? "https://openrouter.ai/api/v1/embeddings/models"
      : "https://openrouter.ai/api/v1/models"
  );

  const response = await fetch(url, {
    headers: {
      ...(input?.apiKey ? { Authorization: `Bearer ${input.apiKey}` } : {}),
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message ||
      result?.message ||
      `OpenRouter request failed (${response.status})`;
    throw new Error(message);
  }

  const data: Array<Record<string, unknown>> = Array.isArray(result?.data)
    ? result.data
    : [];

  return data
    .map((item: Record<string, unknown>) => ({
      id: readOptionalString(item?.id),
      label: readOptionalString(item?.name),
      modality:
        item?.architecture && typeof item.architecture === "object"
          ? readOptionalString(
              (item.architecture as Record<string, unknown>).modality
            )
          : null,
      outputModalities:
        item?.architecture && typeof item.architecture === "object"
          ? readStringArray(
              (item.architecture as Record<string, unknown>).output_modalities
            )
          : [],
    }))
    .filter(
      (item): item is {
        id: string;
        label: string | null;
        modality: string | null;
        outputModalities: string[];
      } =>
        typeof item.id === "string" &&
        (input?.kind === "embedding"
          ? isProbablyOpenRouterEmbeddingModel(
              item.id,
              item.modality,
              item.outputModalities
            )
          : input?.kind === "chat"
            ? isProbablyOpenRouterChatModel(
                item.id,
                item.modality,
                item.outputModalities
              )
          : true)
    )
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((item: {
      id: string;
      label: string | null;
      modality: string | null;
      outputModalities: string[];
    }) => ({
      id: item.id,
      label: item.label || item.id,
      provider: "OPENROUTER",
    })) satisfies AIModelSummary[];
}

async function metaFetchJson<T>(url: string, accessToken: string) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message || `Meta request failed (${response.status})`;
    throw new Error(message);
  }

  return result as T;
}

async function vapiFetchJson<T>(path: string, apiKey: string) {
  const response = await fetch(`${VAPI_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.message ||
      result?.error ||
      `Vapi request failed (${response.status})`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  return result as T;
}

function extractTemplateTokens(text: string) {
  const matches = Array.from(text.matchAll(/{{\s*([^}]+?)\s*}}/g)).map(
    (match) => match[1].trim()
  );

  return Array.from(new Set(matches));
}

function extractVapiPromptPlaceholders(text: string) {
  return extractTemplateTokens(text).map((token) => `{{${token}}}`);
}

function mapVapiAssistantMetadata(
  item: Record<string, unknown>
): VapiAssistantMetadataSummary {
  const model = asRecord(item.model) || {};
  const voice = asRecord(item.voice) || {};
  const transcriber = asRecord(item.transcriber) || {};
  const fieldOptions = collectVapiAssistantFieldOptions(item);
  const metadata = asRecord(item.metadata) || {};
  const firstMessage = readOptionalString(item.firstMessage) || undefined;
  const voicemailMessage =
    readOptionalString(item.voicemailMessage) || undefined;
  const endCallMessage = readOptionalString(item.endCallMessage) || undefined;
  const systemPrompt = readModelSystemPrompt(model);
  const promptPlaceholders = extractVapiPromptPlaceholders(
    [firstMessage, voicemailMessage, endCallMessage, systemPrompt]
      .filter(Boolean)
      .join("\n")
  );

  return {
    id: String(item.id || ""),
    name: readOptionalString(item.name) || undefined,
    modelProvider: readOptionalString(model.provider) || undefined,
    modelName: readOptionalString(model.model) || undefined,
    voiceProvider: readOptionalString(voice.provider) || undefined,
    voiceId: readOptionalString(voice.voiceId) || undefined,
    transcriberProvider: readOptionalString(transcriber.provider) || undefined,
    transcriberModel:
      readOptionalString(transcriber.model) ||
      readOptionalString(transcriber.speechModel) ||
      undefined,
    language: readOptionalString(transcriber.language) || undefined,
    firstMessage,
    voicemailMessage,
    endCallMessage,
    systemPrompt,
    metadataKeys: Object.keys(metadata).sort(),
    promptPlaceholders,
    fieldOptions,
  };
}

function collectVapiAssistantFieldOptions(
  item: Record<string, unknown>
): VapiAssistantFieldOptions {
  const options = createEmptyVapiFieldOptions();
  const model = asRecord(item.model) || {};
  const voice = asRecord(item.voice) || {};
  const transcriber = asRecord(item.transcriber) || {};

  for (const modelConfig of [
    model,
    ...readFallbackConfigList(model, "models"),
  ]) {
    const provider = readOptionalString(modelConfig.provider);
    const modelName = readOptionalString(modelConfig.model);
    addUniqueOption(options.modelProviders, provider);
    addUniqueOption(options.modelNames, modelName);
    addMappedOption(options.modelNamesByProvider, provider, modelName);
  }

  for (const voiceConfig of [
    voice,
    ...readFallbackConfigList(voice, "voices"),
  ]) {
    const provider = readOptionalString(voiceConfig.provider);
    const voiceId = readOptionalString(voiceConfig.voiceId);
    addUniqueOption(options.voiceProviders, provider);
    addUniqueOption(options.voiceIds, voiceId);
    addMappedOption(options.voiceIdsByProvider, provider, voiceId);
  }

  for (const transcriberConfig of [
    transcriber,
    ...readFallbackConfigList(transcriber, "transcribers"),
  ]) {
    const provider = readOptionalString(transcriberConfig.provider);
    const modelName =
      readOptionalString(transcriberConfig.model) ||
      readOptionalString(transcriberConfig.speechModel);
    const language = readOptionalString(transcriberConfig.language);
    addUniqueOption(options.transcriberProviders, provider);
    addUniqueOption(options.transcriberModels, modelName);
    addUniqueOption(options.languages, language);
    addMappedOption(options.transcriberModelsByProvider, provider, modelName);
    addMappedOption(options.languagesByTranscriberProvider, provider, language);
  }

  return options;
}

function createEmptyVapiFieldOptions(): VapiAssistantFieldOptions {
  return {
    modelProviders: [],
    modelNames: [],
    modelNamesByProvider: {},
    voiceProviders: [],
    voiceIds: [],
    voiceIdsByProvider: {},
    transcriberProviders: [],
    transcriberModels: [],
    transcriberModelsByProvider: {},
    languages: [],
    languagesByTranscriberProvider: {},
  };
}

function readFallbackConfigList(
  config: Record<string, unknown>,
  key: string
) {
  const fallbackPlan = asRecord(config.fallbackPlan);
  const values = Array.isArray(fallbackPlan?.[key])
    ? (fallbackPlan[key] as unknown[])
    : [];

  return values
    .map(asRecord)
    .filter((value): value is Record<string, unknown> => Boolean(value));
}

function addUniqueOption(list: string[], value: string | null) {
  if (!value || list.includes(value)) {
    return;
  }

  list.push(value);
}

function addMappedOption(
  map: Record<string, string[]>,
  key: string | null,
  value: string | null
) {
  if (!key || !value) {
    return;
  }

  const list = map[key] || [];
  addUniqueOption(list, value);
  map[key] = list;
}

function readModelSystemPrompt(model: Record<string, unknown>) {
  const messages = Array.isArray(model.messages)
    ? (model.messages as unknown[])
    : [];
  const systemMessage =
    messages
      .map(asRecord)
      .find((message) => message?.role === "system") ||
    messages.map(asRecord).find((message) => readMessageContent(message));

  return readMessageContent(systemMessage) || undefined;
}

function readMessageContent(
  message: Record<string, unknown> | null | undefined
) {
  if (!message) {
    return null;
  }

  const directContent = readOptionalString(message.content);
  if (directContent) {
    return directContent;
  }

  const contents = Array.isArray(message.contents) ? message.contents : [];
  const text = contents
    .map(asRecord)
    .map((entry) => readOptionalString(entry?.text))
    .filter(Boolean)
    .join("\n");

  return text || null;
}

function dedupeModels(models: AIModelSummary[]) {
  const seen = new Set<string>();
  return models.filter((model) => {
    if (seen.has(model.id)) {
      return false;
    }
    seen.add(model.id);
    return true;
  });
}

function readOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

function isProbablyOpenAiChatModel(modelId: string) {
  const value = modelId.toLowerCase();
  if (
    value.startsWith("ft:") ||
    value.includes("embedding") ||
    value.includes("realtime") ||
    value.includes("audio") ||
    value.includes("transcribe") ||
    value.includes("tts") ||
    value.includes("image") ||
    value.includes("moderation") ||
    value.includes("whisper")
  ) {
    return false;
  }

  return (
    value.startsWith("gpt") ||
    value.startsWith("chatgpt") ||
    value.startsWith("o1") ||
    value.startsWith("o3") ||
    value.startsWith("o4") ||
    value.startsWith("computer-use-preview")
  );
}

function isProbablyOpenAiEmbeddingModel(modelId: string) {
  const value = modelId.toLowerCase();
  return (
    value === "text-embedding-3-small" || value === "text-embedding-3-large"
  );
}

function isProbablyGitHubChatModel(
  modelId: string,
  outputModalities: string[],
  tags: string[],
  supportedEndpoints: string[] = []
) {
  if (
    isProbablyGitHubEmbeddingModel(
      modelId,
      outputModalities,
      tags,
      supportedEndpoints
    )
  ) {
    return false;
  }

  if (
    supportedEndpoints.some((entry) => {
      const value = entry.toLowerCase();
      return value.includes("chat/completions") || value.includes("responses");
    })
  ) {
    return true;
  }

  if (!outputModalities.length) {
    return true;
  }

  return outputModalities.some((entry) => entry.toLowerCase() === "text");
}

function isProbablyGitHubEmbeddingModel(
  modelId: string,
  outputModalities: string[],
  tags: string[],
  supportedEndpoints: string[] = []
) {
  const value = modelId.toLowerCase();
  return (
    value.includes("embed") ||
    value.includes("embedding") ||
    tags.some((entry) => entry.toLowerCase().includes("embedding")) ||
    outputModalities.some((entry) => entry.toLowerCase().includes("embedding")) ||
    supportedEndpoints.some((entry) =>
      entry.toLowerCase().includes("embedding")
    )
  );
}

function isProbablyOpenRouterChatModel(
  modelId: string,
  modality: string | null,
  outputModalities: string[]
) {
  if (isProbablyOpenRouterEmbeddingModel(modelId, modality, outputModalities)) {
    return false;
  }

  if (!outputModalities.length) {
    return true;
  }

  return outputModalities.some((entry) => entry.toLowerCase() === "text");
}

function isProbablyOpenRouterEmbeddingModel(
  modelId: string,
  modality: string | null,
  outputModalities: string[]
) {
  const value = modelId.toLowerCase();
  return (
    value === "openai/text-embedding-3-small" ||
    value === "openai/text-embedding-3-large" ||
    value.includes("embed") ||
    value.includes("embedding") ||
    (typeof modality === "string" && modality.toLowerCase().includes("embedding")) ||
    outputModalities.some((entry) => entry.toLowerCase().includes("embedding"))
  );
}
