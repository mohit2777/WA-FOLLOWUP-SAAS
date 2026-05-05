"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  PhoneCall,
  Play,
  RefreshCw,
  Save,
  Square,
  Wand2,
} from "lucide-react";

import { PromptEditorField } from "@/components/settings/prompt-editor-field";
import { readJsonResponse } from "@/lib/http";
import {
  VAPI_PROMPT_VARIABLE_GROUPS,
  type PromptVariableGroup,
  type SelectOption,
} from "@/lib/prompt-config";

type VapiFormState = {
  managementMode: "managed_in_app" | "managed_in_vapi";
  apiKey: string;
  publicKey: string;
  phoneNumberId: string;
  assistantName: string;
  assistantId: string;
  modelProvider: string;
  modelName: string;
  voiceProvider: string;
  voiceId: string;
  transcriberProvider: string;
  transcriberModel: string;
  language: string;
  firstMessage: string;
  voicemailMessage: string;
  endCallMessage: string;
  systemPrompt: string;
  customKeywords: string;
  customKeyterms: string;
  isActive: boolean;
  hasApiKey: boolean;
};

type VapiPhoneNumberOption = {
  id: string;
  number?: string;
  name?: string;
  status?: string;
  provider?: string;
  assistantId?: string;
};

type VapiToolOption = {
  id: string;
  name?: string;
  type?: string;
  url?: string;
  serverUrl?: string;
};

type VapiAssistantMetadata = {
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
  metadataKeys?: string[];
  promptPlaceholders?: string[];
  fieldOptions?: VapiMetadataFieldOptions;
};

type VapiMetadataFieldOptions = {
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

type VapiVoiceToolSettings = {
  enabled: boolean;
  allowKnowledgeBaseTool: boolean;
  allowBookingTool: boolean;
  allowHumanHandoffTool: boolean;
  allowLeadStatusTool: boolean;
  allowEndCallTool: boolean;
};

type SettingsResponse = {
  name?: string;
  vapi?: Partial<VapiFormState> & {
    assistantLastSyncedAt?: string | null;
    assistantSyncError?: string | null;
  };
  architecture?: {
    vapiVoice?: Partial<VapiVoiceToolSettings>;
  } | null;
};

type VapiMetadataResponse = {
  phoneNumbers?: VapiPhoneNumberOption[];
  tools?: VapiToolOption[];
  assistants?: VapiAssistantMetadata[];
  assistant?: VapiAssistantMetadata | null;
  assistantError?: string | null;
  currentPhoneNumberId?: string | null;
  currentAssistantId?: string | null;
  fieldOptions?: Partial<VapiMetadataFieldOptions>;
  promptVariableGroups?: PromptVariableGroup[];
};

const emptyVapiMetadataFieldOptions: VapiMetadataFieldOptions = {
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

const defaultToolSettings: VapiVoiceToolSettings = {
  enabled: true,
  allowKnowledgeBaseTool: true,
  allowBookingTool: true,
  allowHumanHandoffTool: true,
  allowLeadStatusTool: true,
  allowEndCallTool: true,
};

const defaultState: VapiFormState = {
  managementMode: "managed_in_app",
  apiKey: "",
  publicKey: "",
  phoneNumberId: "",
  assistantName: "",
  assistantId: "",
  modelProvider: "openai",
  modelName: "gpt-4o",
  voiceProvider: "vapi",
  voiceId: "Elliot",
  transcriberProvider: "deepgram",
  transcriberModel: "nova-3",
  language: "en",
  firstMessage: "",
  voicemailMessage: "",
  endCallMessage: "",
  systemPrompt: "",
  customKeywords: "",
  customKeyterms: "",
  isActive: true,
  hasApiKey: false,
};

export function VapiSettingsPanel() {
  const [form, setForm] = useState<VapiFormState>(defaultState);
  const [toolSettings, setToolSettings] =
    useState<VapiVoiceToolSettings>(defaultToolSettings);
  const [workspaceName, setWorkspaceName] = useState("Workspace");
  const [assistantLastSyncedAt, setAssistantLastSyncedAt] = useState<string | null>(null);
  const [assistantSyncError, setAssistantSyncError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [providerLoading, setProviderLoading] = useState(false);
  const [providerLoadedOnce, setProviderLoadedOnce] = useState(false);
  const [providerError, setProviderError] = useState("");
  const [providerPhoneNumbers, setProviderPhoneNumbers] = useState<
    VapiPhoneNumberOption[]
  >([]);
  const [providerTools, setProviderTools] = useState<VapiToolOption[]>([]);
  const [providerAssistants, setProviderAssistants] = useState<
    VapiAssistantMetadata[]
  >([]);
  const [providerFieldOptions, setProviderFieldOptions] =
    useState<VapiMetadataFieldOptions>(emptyVapiMetadataFieldOptions);
  const [providerAssistant, setProviderAssistant] =
    useState<VapiAssistantMetadata | null>(null);
  const [assistantLoadError, setAssistantLoadError] = useState("");
  const [promptVariableGroups, setPromptVariableGroups] =
    useState<PromptVariableGroup[]>(VAPI_PROMPT_VARIABLE_GROUPS);
  const [leadId, setLeadId] = useState("");
  const [calling, setCalling] = useState(false);
  const [browserStatus, setBrowserStatus] = useState("Idle");
  const [browserRunning, setBrowserRunning] = useState(false);
  const [browserLoading, setBrowserLoading] = useState(false);
  const vapiRef = useRef<any>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://yourdomain.com";

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/settings");
        const data = await readJsonResponse<SettingsResponse>(
          response,
          "Failed to load Vapi settings"
        );
        setWorkspaceName(data.name || "Workspace");
        setToolSettings({
          ...defaultToolSettings,
          ...data.architecture?.vapiVoice,
        });
        if (data.vapi) {
          setAssistantLastSyncedAt(data.vapi.assistantLastSyncedAt || null);
          setAssistantSyncError(data.vapi.assistantSyncError || null);
          setForm({
            managementMode: data.vapi.managementMode || "managed_in_app",
            apiKey: "",
            publicKey: data.vapi.publicKey || "",
            phoneNumberId: data.vapi.phoneNumberId || "",
            assistantName: data.vapi.assistantName || "",
            assistantId: data.vapi.assistantId || "",
            modelProvider: data.vapi.modelProvider || "openai",
            modelName: data.vapi.modelName || "gpt-4o",
            voiceProvider: data.vapi.voiceProvider || "vapi",
            voiceId: data.vapi.voiceId || "Elliot",
            transcriberProvider: data.vapi.transcriberProvider || "deepgram",
            transcriberModel: data.vapi.transcriberModel || "nova-3",
            language: data.vapi.language || "en",
            firstMessage: data.vapi.firstMessage || "",
            voicemailMessage: data.vapi.voicemailMessage || "",
            endCallMessage: data.vapi.endCallMessage || "",
            systemPrompt: data.vapi.systemPrompt || "",
            customKeywords: Array.isArray(data.vapi.customKeywords)
              ? data.vapi.customKeywords.join(", ")
              : "",
            customKeyterms: Array.isArray(data.vapi.customKeyterms)
              ? data.vapi.customKeyterms.join(", ")
              : "",
            isActive: data.vapi.isActive ?? true,
            hasApiKey: !!data.vapi.hasApiKey,
          });
        }
      } catch {
        toast.error("Failed to load Vapi settings");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function save() {
    setSaving(true);
    try {
      const architectureResponse = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "architecture",
          architecture: {
            vapiVoice: toolSettings,
          },
        }),
      });
      await readJsonResponse(architectureResponse, "Failed to save voice tools");

      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "vapi",
          managementMode: form.managementMode,
          apiKey: form.apiKey,
          publicKey: form.publicKey,
          phoneNumberId: form.phoneNumberId,
          assistantName: form.assistantName,
          assistantId: form.assistantId,
          modelProvider: form.modelProvider,
          modelName: form.modelName,
          voiceProvider: form.voiceProvider,
          voiceId: form.voiceId,
          transcriberProvider: form.transcriberProvider,
          transcriberModel: form.transcriberModel,
          language: form.language,
          firstMessage: form.firstMessage,
          voicemailMessage: form.voicemailMessage,
          endCallMessage: form.endCallMessage,
          systemPrompt: form.systemPrompt,
          customKeywords: commaSeparatedList(form.customKeywords),
          customKeyterms: commaSeparatedList(form.customKeyterms),
          isActive: form.isActive,
        }),
      });

      const result = await readJsonResponse<{
        synced?: boolean;
        warning?: string | null;
        assistantId?: string | null;
      }>(response, "Failed to save");

      if (result.synced) {
        setAssistantLastSyncedAt(new Date().toISOString());
      }
      setAssistantSyncError(result.warning || null);
      setForm((current) => ({
        ...current,
        apiKey: "",
        hasApiKey: true,
        assistantId: result.assistantId || current.assistantId,
      }));
      if (result.warning) {
        toast.warning(result.warning);
      } else if (form.managementMode === "managed_in_vapi") {
        toast.success("Vapi connection saved. Assistant stays managed in Vapi.");
      } else {
        toast.success("Vapi settings saved and synced");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function launchOutboundTestCall() {
    if (!leadId.trim()) {
      toast.error("Lead ID is required for the outbound test call");
      return;
    }

    setCalling(true);
    try {
      const response = await fetch("/api/vapi/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const result = await readJsonResponse<{ callId: string }>(
        response,
        "Call failed"
      );

      toast.success(`Outbound Vapi call started: ${result.callId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to start call");
    } finally {
      setCalling(false);
    }
  }

  async function startBrowserTest() {
    setBrowserLoading(true);
    try {
      const response = await fetch("/api/vapi/browser-assistant");
      const data = await readJsonResponse<any>(
        response,
        "Failed to load browser assistant"
      );

      const vapiModule = await import("@vapi-ai/web");
      const Vapi = vapiModule.default;

      if (!vapiRef.current) {
        vapiRef.current = new Vapi(data.publicKey);
        vapiRef.current.on("message", (message: any) => {
          if (message?.type !== "tool-calls") return;

          const toolCalls = Array.isArray(message.toolCallList) ? message.toolCallList : [];
          for (const toolCall of toolCalls) {
            const functionName = toolCall.name || toolCall.function?.name;
            if (functionName !== "updatePlaygroundStatus") continue;

            const args = parseToolArguments(
              toolCall.arguments ||
                toolCall.parameters ||
                toolCall.function?.arguments ||
                toolCall.function?.parameters
            );
            if (args.message) {
              setBrowserStatus(String(args.message));
            }
          }
        });
      }

      await vapiRef.current.start(data.assistant);
      setBrowserStatus("Browser test call is live");
      setBrowserRunning(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to start browser test");
      setBrowserStatus("Error");
    } finally {
      setBrowserLoading(false);
    }
  }

  function stopBrowserTest() {
    try {
      vapiRef.current?.stop();
    } catch {
      // no-op
    }
    setBrowserRunning(false);
    setBrowserStatus("Stopped");
  }

  const memoryToolUrl = useMemo(
    () => `${origin}/api/vapi/tools/interaction-memory`,
    [origin]
  );
  const toolUrl = useMemo(() => `${origin}/api/vapi/tools/rag`, [origin]);
  const bookToolUrl = useMemo(() => `${origin}/api/vapi/tools/book`, [origin]);
  const handoffToolUrl = useMemo(
    () => `${origin}/api/vapi/tools/handoff`,
    [origin]
  );
  const leadStatusToolUrl = useMemo(
    () => `${origin}/api/vapi/tools/lead-status`,
    [origin]
  );
  const webhookUrl = useMemo(() => `${origin}/api/webhooks/vapi`, [origin]);
  const modelProviderSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        providerFieldOptions.modelProviders,
        [providerAssistant?.modelProvider],
      ),
    [providerAssistant?.modelProvider, providerFieldOptions.modelProviders]
  );
  const modelSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        readScopedMetadataOptions(
          providerFieldOptions.modelNamesByProvider,
          form.modelProvider,
          providerFieldOptions.modelNames
        ),
        [providerAssistant?.modelName],
      ),
    [
      form.modelProvider,
      providerAssistant?.modelName,
      providerFieldOptions.modelNames,
      providerFieldOptions.modelNamesByProvider,
    ]
  );
  const voiceProviderSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        providerFieldOptions.voiceProviders,
        [providerAssistant?.voiceProvider],
      ),
    [providerAssistant?.voiceProvider, providerFieldOptions.voiceProviders]
  );
  const voiceIdSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        readScopedMetadataOptions(
          providerFieldOptions.voiceIdsByProvider,
          form.voiceProvider,
          providerFieldOptions.voiceIds
        ),
        [providerAssistant?.voiceId],
      ),
    [
      form.voiceProvider,
      providerAssistant?.voiceId,
      providerFieldOptions.voiceIds,
      providerFieldOptions.voiceIdsByProvider,
    ]
  );
  const transcriberProviderSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        providerFieldOptions.transcriberProviders,
        [providerAssistant?.transcriberProvider],
      ),
    [
      providerAssistant?.transcriberProvider,
      providerFieldOptions.transcriberProviders,
    ]
  );
  const transcriberModelSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        readScopedMetadataOptions(
          providerFieldOptions.transcriberModelsByProvider,
          form.transcriberProvider,
          providerFieldOptions.transcriberModels
        ),
        [providerAssistant?.transcriberModel],
      ),
    [
      form.transcriberProvider,
      providerAssistant?.transcriberModel,
      providerFieldOptions.transcriberModels,
      providerFieldOptions.transcriberModelsByProvider,
    ]
  );
  const languageSuggestions = useMemo(
    () =>
      buildMetadataSuggestionValues(
        readScopedMetadataOptions(
          providerFieldOptions.languagesByTranscriberProvider,
          form.transcriberProvider,
          providerFieldOptions.languages
        ),
        [providerAssistant?.language],
      ),
    [
      form.transcriberProvider,
      providerAssistant?.language,
      providerFieldOptions.languages,
      providerFieldOptions.languagesByTranscriberProvider,
    ]
  );
  const providerPhoneNumberOptions = useMemo(
    () =>
      mergeCurrentOption(
        [
          { value: "", label: "Select a Vapi phone number" },
          ...providerPhoneNumbers.map((phoneNumber) => ({
            value: phoneNumber.id,
            label: buildVapiPhoneNumberLabel(phoneNumber),
          })),
        ],
        form.phoneNumberId
      ),
    [form.phoneNumberId, providerPhoneNumbers]
  );
  const selectedProviderPhoneNumber = useMemo(
    () =>
      providerPhoneNumbers.find((phoneNumber) => phoneNumber.id === form.phoneNumberId) ||
      null,
    [form.phoneNumberId, providerPhoneNumbers]
  );
  const isManagedInVapi = form.managementMode === "managed_in_vapi";

  const loadProviderMetadata = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      setProviderLoading(true);
      setProviderError("");
      setAssistantLoadError("");
      try {
        const shouldPostMetadataRequest = Boolean(
          form.apiKey.trim() || form.assistantId.trim() || form.phoneNumberId.trim()
        );
        const response = await fetch("/api/integrations/vapi/metadata", {
          method: shouldPostMetadataRequest ? "POST" : "GET",
          headers: shouldPostMetadataRequest
            ? { "Content-Type": "application/json" }
            : undefined,
          body: shouldPostMetadataRequest
            ? JSON.stringify({
                apiKey: form.apiKey,
                assistantId: form.assistantId,
                phoneNumberId: form.phoneNumberId,
              })
            : undefined,
        });
        const result = await readJsonResponse<VapiMetadataResponse>(
          response,
          "Failed to load Vapi metadata"
        );

        const nextPhoneNumbers = Array.isArray(result.phoneNumbers)
          ? (result.phoneNumbers as VapiPhoneNumberOption[])
          : [];
        const nextTools = Array.isArray(result.tools)
          ? (result.tools as VapiToolOption[])
          : [];
        const nextAssistants = Array.isArray(result.assistants)
          ? (result.assistants as VapiAssistantMetadata[])
          : [];
        const nextAssistant = result.assistant || null;
        setProviderPhoneNumbers(nextPhoneNumbers);
        setProviderTools(nextTools);
        setProviderAssistants(nextAssistants);
        setProviderFieldOptions(normalizeVapiMetadataFieldOptions(result.fieldOptions));
        setProviderAssistant(nextAssistant);
        setAssistantLoadError(result.assistantError || "");
        if (Array.isArray(result.promptVariableGroups)) {
          setPromptVariableGroups(result.promptVariableGroups);
        }
        setForm((current) => ({
          ...applyAssistantMetadata(current, nextAssistant, {
            overwrite: !silent,
            fallbackAssistantId:
              result.currentAssistantId ||
              findAssistantIdForPhoneNumber(
                nextPhoneNumbers,
                current.phoneNumberId || result.currentPhoneNumberId || ""
              ),
          }),
          phoneNumberId: current.phoneNumberId || result.currentPhoneNumberId || "",
        }));
        setProviderLoadedOnce(true);
        if (result.assistantError && !silent) {
          toast.warning(result.assistantError);
        } else if (nextAssistant && !silent) {
          toast.success("Loaded Vapi assistant metadata");
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to load Vapi metadata";
        setProviderError(message);
        setProviderLoadedOnce(true);
        if (!silent) {
          toast.error(message);
        }
      } finally {
        setProviderLoading(false);
      }
    },
    [form.apiKey, form.assistantId, form.phoneNumberId]
  );

  useEffect(() => {
    if (loading || providerLoading || providerLoadedOnce) {
      return;
    }

    if (!form.phoneNumberId && !form.hasApiKey && !form.apiKey.trim()) {
      return;
    }

    void loadProviderMetadata({ silent: true });
  }, [
    form.apiKey,
    form.hasApiKey,
    form.phoneNumberId,
    loadProviderMetadata,
    loading,
    providerLoadedOnce,
    providerLoading,
  ]);

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Vapi Voice Orchestration</h3>
          <p className="text-sm text-muted-foreground">
            Choose whether this app manages the Vapi assistant for you or whether you keep the assistant fully configured inside Vapi and only paste the connection details here.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((current) => ({ ...current, isActive: e.target.checked }))}
            className="rounded"
          />
          Active
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-5">
          <section className="space-y-3 rounded-2xl border p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Configuration Mode"
                value={form.managementMode}
                options={[
                  {
                    value: "managed_in_vapi",
                    label: "Manage in Vapi only",
                  },
                  {
                    value: "managed_in_app",
                    label: "Manage from this app",
                  },
                ]}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    managementMode:
                      value === "managed_in_vapi"
                        ? "managed_in_vapi"
                        : "managed_in_app",
                  }))
                }
              />
            </div>

            {isManagedInVapi ? (
              <div className="rounded-xl bg-accent/60 p-4 text-sm text-muted-foreground">
                Keep the assistant, model, prompt, tools, and phone-number linking inside Vapi. This app will only store your keys, the saved Assistant ID, and the Vapi Phone Number ID for outbound calls and webhooks.
              </div>
            ) : null}
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h4 className="font-medium">Credentials & Phone Number</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isManagedInVapi
                    ? "Paste the exact values from Vapi. No assistant provisioning will happen from this app."
                    : "Save the Vapi credentials once, then pull live phone numbers and select the outbound line from a dropdown."}
                </p>
              </div>
              <button
                onClick={() => void loadProviderMetadata()}
                disabled={providerLoading || (!form.apiKey.trim() && !form.hasApiKey)}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {providerLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Load Vapi Metadata
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SecretField
                label="Vapi API Key"
                value={form.apiKey}
                placeholder={form.hasApiKey ? "Stored securely. Enter only to replace it." : "Enter your Vapi API key"}
                shown={showApiKey}
                onToggle={() => setShowApiKey((current) => !current)}
                onChange={(value) => setForm((current) => ({ ...current, apiKey: value }))}
              />
              <Field
                label="Vapi Public Key"
                value={form.publicKey}
                placeholder="Required for Web SDK browser tests"
                onChange={(value) => setForm((current) => ({ ...current, publicKey: value }))}
              />
              {isManagedInVapi ? (
                <Field
                  label="Vapi Phone Number ID"
                  value={form.phoneNumberId}
                  placeholder="Paste the Vapi phone number ID"
                  onChange={(value) =>
                    setForm((current) => ({ ...current, phoneNumberId: value }))
                  }
                />
              ) : (
                <SelectField
                  label="Phone Number"
                  value={form.phoneNumberId}
                  options={providerPhoneNumberOptions}
                  onChange={(value) => {
                    const linkedAssistantId = findAssistantIdForPhoneNumber(
                      providerPhoneNumbers,
                      value
                    );
                    setForm((current) => ({
                      ...current,
                      phoneNumberId: value,
                      assistantId:
                        current.assistantId || linkedAssistantId || "",
                    }));
                  }}
                />
              )}
              <Field
                label="Saved Assistant ID"
                value={form.assistantId}
                placeholder={
                  isManagedInVapi
                    ? "Paste the assistant ID from Vapi"
                    : "Auto-created per client on save"
                }
                onChange={(value) => setForm((current) => ({ ...current, assistantId: value }))}
              />
              {!isManagedInVapi ? (
                <Field
                  label="Assistant Name"
                  value={form.assistantName}
                  placeholder={`${workspaceName} Voice Agent`}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, assistantName: value }))
                  }
                />
              ) : null}
            </div>

            {providerError ? (
              <p className="text-sm text-destructive">{providerError}</p>
            ) : null}
            {assistantLoadError ? (
              <p className="text-sm text-amber-600">{assistantLoadError}</p>
            ) : null}

            {!isManagedInVapi && selectedProviderPhoneNumber ? (
              <div className="rounded-xl bg-accent/60 p-4 text-sm">
                <p className="font-medium">
                  {selectedProviderPhoneNumber.number ||
                    selectedProviderPhoneNumber.name ||
                    selectedProviderPhoneNumber.id}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Provider: {selectedProviderPhoneNumber.provider || "Unknown"} |
                  Status: {selectedProviderPhoneNumber.status || "Unknown"}
                </p>
                <p className="text-muted-foreground">
                  Linked assistant:{" "}
                  {selectedProviderPhoneNumber.assistantId || "Not assigned yet"}
                </p>
              </div>
            ) : null}

            {providerAssistant ? (
              <div className="rounded-xl border border-dashed p-4 text-sm">
                <p className="font-medium">
                  Loaded assistant: {providerAssistant.name || providerAssistant.id}
                </p>
                <div className="mt-2 grid gap-2 text-muted-foreground sm:grid-cols-2">
                  <p>
                    Model:{" "}
                    {joinProviderValue(
                      providerAssistant.modelProvider,
                      providerAssistant.modelName
                    )}
                  </p>
                  <p>
                    Voice:{" "}
                    {joinProviderValue(
                      providerAssistant.voiceProvider,
                      providerAssistant.voiceId
                    )}
                  </p>
                  <p>
                    Transcriber:{" "}
                    {joinProviderValue(
                      providerAssistant.transcriberProvider,
                      providerAssistant.transcriberModel
                    )}
                  </p>
                  <p>Language: {providerAssistant.language || "Not set"}</p>
                </div>
                {providerAssistant.promptPlaceholders?.length ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Prompt placeholders found:{" "}
                    {providerAssistant.promptPlaceholders.join(", ")}
                  </p>
                ) : null}
                {providerAssistant.metadataKeys?.length ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Assistant metadata keys:{" "}
                    {providerAssistant.metadataKeys.join(", ")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="space-y-4 rounded-2xl border p-4">
            <div>
              <h4 className="font-medium">Voice Tools & RAG Access</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                These toggles control the secure inline tools this app attaches to the saved Vapi assistant for knowledge lookup, booking, human handoff, lead-status updates, and clean call endings.
              </p>
            </div>

            <div className="rounded-xl bg-accent/60 p-4 text-sm text-muted-foreground">
              {isManagedInVapi
                ? "Manual Vapi mode keeps assistant tool authoring inside the Vapi dashboard. Save these toggles here if you want the app-managed assistant to use them later, but your current Vapi-managed assistant will not be overwritten."
                : "App-managed mode provisions these tools directly into the saved assistant on every sync. Turn on Knowledge Base to let the voice agent hit your RAG endpoint automatically."}
            </div>

            <div className="space-y-3">
              <ToggleRow
                label="Enable Vapi voice layer"
                description="Master switch for the voice tool policy stored on this workspace."
                checked={toolSettings.enabled}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    enabled: checked,
                  }))
                }
              />
              <ToggleRow
                label="Allow RAG knowledge lookup"
                description="Lets the voice assistant call the app's secure knowledge-base endpoint before answering factual questions."
                checked={toolSettings.allowKnowledgeBaseTool}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    allowKnowledgeBaseTool: checked,
                  }))
                }
              />
              <ToggleRow
                label="Allow meeting booking"
                description="Lets the assistant create calendar bookings from the live call when the lead agrees."
                checked={toolSettings.allowBookingTool}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    allowBookingTool: checked,
                  }))
                }
              />
              <ToggleRow
                label="Allow human handoff"
                description="Lets the assistant request a handoff when the caller needs a person or falls outside the bot's scope."
                checked={toolSettings.allowHumanHandoffTool}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    allowHumanHandoffTool: checked,
                  }))
                }
              />
              <ToggleRow
                label="Allow lead-status updates"
                description="Lets the assistant push structured disposition updates back into the lead record."
                checked={toolSettings.allowLeadStatusTool}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    allowLeadStatusTool: checked,
                  }))
                }
              />
              <ToggleRow
                label="Allow explicit end-call tool"
                description="Lets the assistant end the call deliberately once the next step is confirmed."
                checked={toolSettings.allowEndCallTool}
                onChange={(checked) =>
                  setToolSettings((current) => ({
                    ...current,
                    allowEndCallTool: checked,
                  }))
                }
              />
            </div>

            <div className="rounded-xl border border-dashed p-4">
              <p className="text-sm font-medium">Reusable tools already in your Vapi org</p>
              {providerTools.length ? (
                <div className="mt-3 space-y-2">
                  {providerTools.map((tool) => (
                    <div key={tool.id} className="rounded-xl bg-accent/60 p-3 text-sm">
                      <p className="font-medium">{tool.name || tool.id}</p>
                      <p className="mt-1 text-muted-foreground">
                        Type: {tool.type || "Unknown"}
                      </p>
                      {tool.serverUrl || tool.url ? (
                        <p className="break-all text-xs text-muted-foreground">
                          {tool.serverUrl || tool.url}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  No reusable Vapi tools were returned. That is okay if you stay in app-managed mode because this app provisions inline tools directly during assistant sync.
                </p>
              )}
            </div>
          </section>

          {!isManagedInVapi ? (
            <>
              <section className="space-y-3 rounded-2xl border p-4">
                {providerLoadedOnce ? (
                  <div className="rounded-xl border bg-accent/40 px-3 py-2 text-xs text-muted-foreground">
                    Vapi metadata loaded from {providerAssistants.length} assistant
                    {providerAssistants.length === 1 ? "" : "s"}. Click a field
                    to open exact values returned by Vapi; provider-specific fields
                    are scoped to the selected provider when Vapi returned that mapping.
                  </div>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <SuggestionField
                    label="Model Provider"
                    value={form.modelProvider}
                    placeholder="openai"
                    suggestions={modelProviderSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Loaded from the saved Vapi assistant when available."
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        modelProvider: value,
                      }))
                    }
                  />
                  <SuggestionField
                    label="Model Name"
                    value={form.modelName}
                    placeholder="gpt-4o"
                    suggestions={modelSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Paste the exact Vapi assistant model ID when creating a new assistant."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, modelName: value }))
                    }
                  />
                  <SuggestionField
                    label="Voice Provider"
                    value={form.voiceProvider}
                    placeholder="vapi"
                    suggestions={voiceProviderSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Loaded from the saved Vapi assistant when available."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, voiceProvider: value }))
                    }
                  />
                  <SuggestionField
                    label="Voice ID"
                    value={form.voiceId}
                    placeholder="Elliot"
                    suggestions={voiceIdSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Paste the exact voice ID from Vapi or your connected voice provider."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, voiceId: value }))
                    }
                  />
                  <SuggestionField
                    label="Transcriber Provider"
                    value={form.transcriberProvider}
                    placeholder="deepgram"
                    suggestions={transcriberProviderSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Loaded from the saved Vapi assistant when available."
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        transcriberProvider: value,
                      }))
                    }
                  />
                  <SuggestionField
                    label="Transcriber Model"
                    value={form.transcriberModel}
                    placeholder="nova-3"
                    suggestions={transcriberModelSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        transcriberModel: value,
                      }))
                    }
                  />
                  <SuggestionField
                    label="Language"
                    value={form.language}
                    placeholder="en"
                    suggestions={languageSuggestions}
                    metadataLoaded={providerLoadedOnce}
                    helperText="Loaded from the saved Vapi transcriber when available."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, language: value }))
                    }
                  />
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border p-4">
                <PromptEditorField
                  label="First Message"
                  value={form.firstMessage}
                  placeholder="The opening line for outbound calls."
                  rows={3}
                  variableGroups={promptVariableGroups}
                  helperText="Vapi resolves these with Liquid-style {{variable}} placeholders at call start. The app sends the values automatically in assistantOverrides.variableValues."
                  onChange={(value) =>
                    setForm((current) => ({ ...current, firstMessage: value }))
                  }
                />
                <PromptEditorField
                  label="Voicemail Message"
                  value={form.voicemailMessage}
                  placeholder="What to say if voicemail is detected."
                  rows={3}
                  variableGroups={promptVariableGroups}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, voicemailMessage: value }))
                  }
                />
                <PromptEditorField
                  label="End Call Message"
                  value={form.endCallMessage}
                  placeholder="Optional closing line."
                  rows={2}
                  variableGroups={promptVariableGroups}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, endCallMessage: value }))
                  }
                />
                <PromptEditorField
                  label="Voice System Prompt"
                  value={form.systemPrompt}
                  placeholder="Defines how this client's Vapi voice agent should behave."
                  rows={6}
                  variableGroups={promptVariableGroups}
                  helperText="Research note: Vapi supports {{variable}} placeholders and {{now}} by default. The actual values are passed at call time from this app."
                  onChange={(value) =>
                    setForm((current) => ({ ...current, systemPrompt: value }))
                  }
                />
              </section>

              <section className="space-y-3 rounded-2xl border p-4">
                <Field
                  label="Custom Keywords"
                  value={form.customKeywords}
                  placeholder="Single words, comma separated. Example: HIPAA, Medify, Zoho"
                  onChange={(value) =>
                    setForm((current) => ({ ...current, customKeywords: value }))
                  }
                />
                <Field
                  label="Custom Keyterms"
                  value={form.customKeyterms}
                  placeholder="Phrases, comma separated. Example: visiting policy, price policy"
                  onChange={(value) =>
                    setForm((current) => ({ ...current, customKeyterms: value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  The panel maps these into Deepgram keyword or keyterm settings depending on the transcriber model. `nova-3` uses keyterms for phrases.
                </p>
              </section>
            </>
          ) : null}

          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isManagedInVapi ? "Save Vapi Connection" : "Save Vapi Config"}
          </button>

          {!isManagedInVapi && assistantLastSyncedAt ? (
            <p className="text-xs text-muted-foreground">
              Assistant synced: {new Date(assistantLastSyncedAt).toLocaleString()}
            </p>
          ) : null}
          {isManagedInVapi ? (
            <p className="text-xs text-muted-foreground">
              Manual mode is active. This app will use the saved Assistant ID directly and will not overwrite your Vapi assistant settings.
            </p>
          ) : null}
          {assistantSyncError ? (
            <p className="text-xs text-amber-600">{assistantSyncError}</p>
          ) : null}
        </div>

        <div className="space-y-5">
          <section className="space-y-3 rounded-2xl border p-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Outbound Test Call</h4>
            </div>
            <Field
              label="Lead ID"
              value={leadId}
              placeholder="Paste a lead ID from the Leads page"
              onChange={setLeadId}
            />
            <button
              onClick={launchOutboundTestCall}
              disabled={calling || !leadId.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {calling ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
              Start Vapi Call
            </button>
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Browser Test</h4>
            </div>
            <p className="text-sm text-muted-foreground">
              Starts a Web SDK call with a small client-side tool so you can test audio, turn-taking, and UI-triggered tool calls in the browser.
            </p>
            <div className="rounded-xl bg-accent px-3 py-2 text-sm">
              Status: <span className="font-medium">{browserStatus}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={startBrowserTest}
                disabled={browserLoading || browserRunning}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {browserLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Start
              </button>
              <button
                onClick={stopBrowserTest}
                disabled={!browserRunning}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                <Square className="h-4 w-4" />
                Stop
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <div className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Server Routes</h4>
            </div>
            <RouteBlock label="Interaction Memory Tool URL" value={memoryToolUrl} />
            <RouteBlock label="Knowledge Tool URL" value={toolUrl} />
            <RouteBlock label="Booking Tool URL" value={bookToolUrl} />
            <RouteBlock label="Handoff Tool URL" value={handoffToolUrl} />
            <RouteBlock label="Lead Status Tool URL" value={leadStatusToolUrl} />
            <RouteBlock label="Webhook URL" value={webhookUrl} />
            <p className="text-xs text-muted-foreground">
              The saved assistant uses these routes for interaction memory, knowledge lookup, bookings, handoff requests, lead status changes, and Vapi call events.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function SecretField({
  label,
  value,
  placeholder,
  shown,
  onToggle,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  shown: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <div className="relative">
        <input
          type={shown ? "text" : "password"}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border bg-background px-3 py-2 pr-10 text-sm"
        />
        <button
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        >
          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function TextAreaField({
  label,
  value,
  placeholder,
  rows,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  rows: number;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm resize-none"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function SuggestionField({
  label,
  value,
  placeholder,
  suggestions,
  metadataLoaded,
  helperText,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  suggestions: string[];
  metadataLoaded?: boolean;
  helperText?: string;
  onChange: (value: string) => void;
}) {
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const hasSuggestions = suggestions.length > 0;

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <div
        className="relative"
        role="combobox"
        aria-expanded={isOpen && hasSuggestions}
        aria-controls={hasSuggestions ? listboxId : undefined}
        aria-haspopup="listbox"
      >
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
          onChange={(e) => {
            onChange(e.target.value);
            if (hasSuggestions) {
              setIsOpen(true);
            }
          }}
          onClick={() => setIsOpen(hasSuggestions)}
          onFocus={() => setIsOpen(hasSuggestions)}
          className="w-full rounded-xl border bg-background px-3 py-2 pr-9 text-sm"
        />
        {hasSuggestions ? (
          <button
            type="button"
            aria-label={`Show ${label} options`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setIsOpen((current) => !current)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-accent"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        ) : null}
        {isOpen && hasSuggestions ? (
          <div
            id={listboxId}
            role="listbox"
            className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border bg-background p-1 shadow-lg"
          >
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                role="option"
                aria-selected={suggestion === value}
                onMouseDown={(event) => {
                  event.preventDefault();
                  onChange(suggestion);
                  setIsOpen(false);
                }}
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-accent ${
                  suggestion === value ? "bg-accent font-medium" : ""
                }`}
              >
                {suggestion}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {hasSuggestions ? (
        <>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {suggestions.slice(0, 8).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onChange(suggestion)}
                className="rounded-full border bg-accent/50 px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-accent"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </>
      ) : metadataLoaded ? (
        <p className="text-xs text-amber-600">
          No Vapi metadata value was returned for this field.
        </p>
      ) : null}
      {helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-xl border p-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 rounded"
      />
    </label>
  );
}

function RouteBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-accent/60 p-3">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <code className="text-[11px]">{value}</code>
    </div>
  );
}

function commaSeparatedList(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function parseToolArguments(input: unknown) {
  if (!input) return {};
  if (typeof input === "string") {
    try {
      return JSON.parse(input) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof input === "object") {
    return input as Record<string, unknown>;
  }
  return {};
}

function mergeCurrentOption(options: SelectOption[], value: string) {
  if (!value) {
    return options;
  }

  if (options.some((option) => option.value === value)) {
    return options;
  }

  return [{ value, label: `${value} (Current)` }, ...options];
}

function findAssistantIdForPhoneNumber(
  phoneNumbers: VapiPhoneNumberOption[],
  phoneNumberId: string
) {
  return (
    phoneNumbers.find((phoneNumber) => phoneNumber.id === phoneNumberId)
      ?.assistantId || null
  );
}

function applyAssistantMetadata(
  current: VapiFormState,
  assistant: VapiAssistantMetadata | null,
  options: { overwrite: boolean; fallbackAssistantId?: string | null }
) {
  const next: VapiFormState = {
    ...current,
    assistantId: current.assistantId || options.fallbackAssistantId || "",
  };

  if (!assistant) {
    return next;
  }

  next.assistantId = assistant.id || next.assistantId;

  if (!options.overwrite) {
    return next;
  }

  return {
    ...next,
    assistantName: assistant.name || next.assistantName,
    modelProvider: assistant.modelProvider || next.modelProvider,
    modelName: assistant.modelName || next.modelName,
    voiceProvider: assistant.voiceProvider || next.voiceProvider,
    voiceId: assistant.voiceId || next.voiceId,
    transcriberProvider:
      assistant.transcriberProvider || next.transcriberProvider,
    transcriberModel: assistant.transcriberModel || next.transcriberModel,
    language: assistant.language || next.language,
    firstMessage: assistant.firstMessage || next.firstMessage,
    voicemailMessage: assistant.voicemailMessage || next.voicemailMessage,
    endCallMessage: assistant.endCallMessage || next.endCallMessage,
    systemPrompt: assistant.systemPrompt || next.systemPrompt,
  };
}

function joinProviderValue(provider?: string, value?: string) {
  if (provider && value) {
    return `${provider} / ${value}`;
  }

  return provider || value || "Not set";
}

function normalizeVapiMetadataFieldOptions(
  options?: Partial<VapiMetadataFieldOptions>
): VapiMetadataFieldOptions {
  return {
    modelProviders: normalizeStringList(options?.modelProviders),
    modelNames: normalizeStringList(options?.modelNames),
    modelNamesByProvider: normalizeStringMap(options?.modelNamesByProvider),
    voiceProviders: normalizeStringList(options?.voiceProviders),
    voiceIds: normalizeStringList(options?.voiceIds),
    voiceIdsByProvider: normalizeStringMap(options?.voiceIdsByProvider),
    transcriberProviders: normalizeStringList(options?.transcriberProviders),
    transcriberModels: normalizeStringList(options?.transcriberModels),
    transcriberModelsByProvider: normalizeStringMap(
      options?.transcriberModelsByProvider
    ),
    languages: normalizeStringList(options?.languages),
    languagesByTranscriberProvider: normalizeStringMap(
      options?.languagesByTranscriberProvider
    ),
  };
}

function readScopedMetadataOptions(
  scopedOptions: Record<string, string[]>,
  scope: string,
  fallback: string[]
) {
  const values = scopedOptions[scope];
  return values?.length ? values : fallback;
}

function buildMetadataSuggestionValues(
  ...sources: Array<Array<string | null | undefined>>
) {
  const seen = new Set<string>();
  const values = sources
    .flat()
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean)
    .filter((value) => {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      return true;
    });

  return values;
}

function normalizeStringList(values?: Array<string | null | undefined>) {
  return buildMetadataSuggestionValues(values || []);
}

function normalizeStringMap(values?: Record<string, string[]>) {
  const normalized: Record<string, string[]> = {};

  for (const [key, list] of Object.entries(values || {})) {
    const normalizedKey = key.trim();
    if (!normalizedKey) {
      continue;
    }

    normalized[normalizedKey] = normalizeStringList(list);
  }

  return normalized;
}

function buildVapiPhoneNumberLabel(phoneNumber: VapiPhoneNumberOption) {
  const primary =
    phoneNumber.number || phoneNumber.name || phoneNumber.id || "Unknown number";
  const detailParts = [phoneNumber.provider, phoneNumber.status].filter(Boolean);

  if (!detailParts.length) {
    return primary;
  }

  return `${primary} (${detailParts.join(" | ")})`;
}
