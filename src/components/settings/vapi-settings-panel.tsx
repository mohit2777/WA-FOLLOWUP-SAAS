"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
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
  VAPI_LANGUAGE_OPTIONS,
  VAPI_MODEL_OPTIONS_BY_PROVIDER,
  VAPI_MODEL_PROVIDER_OPTIONS,
  VAPI_PROMPT_VARIABLE_GROUPS,
  VAPI_TRANSCRIBER_MODEL_OPTIONS_BY_PROVIDER,
  VAPI_TRANSCRIBER_PROVIDER_OPTIONS,
  VAPI_VOICE_ID_SUGGESTIONS_BY_PROVIDER,
  VAPI_VOICE_PROVIDER_OPTIONS,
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
      buildSuggestionValues(
        VAPI_MODEL_PROVIDER_OPTIONS.map((option) => option.value),
        [form.modelProvider]
      ),
    [form.modelProvider]
  );
  const modelSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        (VAPI_MODEL_OPTIONS_BY_PROVIDER[form.modelProvider] || []).map(
          (option) => option.value
        ),
        [form.modelName]
      ),
    [form.modelName, form.modelProvider]
  );
  const voiceProviderSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        VAPI_VOICE_PROVIDER_OPTIONS.map((option) => option.value),
        [form.voiceProvider]
      ),
    [form.voiceProvider]
  );
  const voiceIdSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        VAPI_VOICE_ID_SUGGESTIONS_BY_PROVIDER[form.voiceProvider] || [],
        [form.voiceId]
      ),
    [form.voiceId, form.voiceProvider]
  );
  const transcriberProviderSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        VAPI_TRANSCRIBER_PROVIDER_OPTIONS.map((option) => option.value),
        [form.transcriberProvider]
      ),
    [form.transcriberProvider]
  );
  const transcriberModelSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        (
          VAPI_TRANSCRIBER_MODEL_OPTIONS_BY_PROVIDER[form.transcriberProvider] || []
        ).map((option) => option.value),
        [form.transcriberModel]
      ),
    [form.transcriberModel, form.transcriberProvider]
  );
  const languageSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        VAPI_LANGUAGE_OPTIONS.map((option) => option.value),
        [form.language]
      ),
    [form.language]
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
      try {
        const shouldUseDraftApiKey = Boolean(form.apiKey.trim());
        const response = await fetch("/api/integrations/vapi/metadata", {
          method: shouldUseDraftApiKey ? "POST" : "GET",
          headers: shouldUseDraftApiKey
            ? { "Content-Type": "application/json" }
            : undefined,
          body: shouldUseDraftApiKey
            ? JSON.stringify({ apiKey: form.apiKey })
            : undefined,
        });
        const result = await readJsonResponse<any>(
          response,
          "Failed to load Vapi metadata"
        );

        const nextPhoneNumbers = Array.isArray(result.phoneNumbers)
          ? (result.phoneNumbers as VapiPhoneNumberOption[])
          : [];
        const nextTools = Array.isArray(result.tools)
          ? (result.tools as VapiToolOption[])
          : [];
        setProviderPhoneNumbers(nextPhoneNumbers);
        setProviderTools(nextTools);
        setForm((current) => ({
          ...current,
          phoneNumberId:
            current.phoneNumberId || result.currentPhoneNumberId || "",
          assistantId: current.assistantId || result.currentAssistantId || "",
        }));
        setProviderLoadedOnce(true);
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
    [form.apiKey]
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
                  onChange={(value) =>
                    setForm((current) => ({ ...current, phoneNumberId: value }))
                  }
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <SuggestionField
                    label="Model Provider"
                    value={form.modelProvider}
                    placeholder="openai"
                    suggestions={modelProviderSuggestions}
                    helperText="Not restricted. Paste the exact provider key Vapi accepts if it is newer than the fallback suggestions."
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
                    helperText="This field is freeform so new or legacy model IDs can be used immediately."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, modelName: value }))
                    }
                  />
                  <SuggestionField
                    label="Voice Provider"
                    value={form.voiceProvider}
                    placeholder="vapi"
                    suggestions={voiceProviderSuggestions}
                    helperText="Use any provider name Vapi supports after you validate that provider inside Vapi."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, voiceProvider: value }))
                    }
                  />
                  <SuggestionField
                    label="Voice ID"
                    value={form.voiceId}
                    placeholder="Elliot"
                    suggestions={voiceIdSuggestions}
                    helperText="For non-Vapi voice providers, paste the exact voice ID from that provider or from the Vapi dashboard."
                    onChange={(value) =>
                      setForm((current) => ({ ...current, voiceId: value }))
                    }
                  />
                  <SuggestionField
                    label="Transcriber Provider"
                    value={form.transcriberProvider}
                    placeholder="deepgram"
                    suggestions={transcriberProviderSuggestions}
                    helperText="The field accepts exact provider IDs even when the Vapi UI changes before this app does."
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
                    helperText="Enter the exact locale or multilingual code your transcriber/provider expects."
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
                  variableGroups={VAPI_PROMPT_VARIABLE_GROUPS}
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
                  variableGroups={VAPI_PROMPT_VARIABLE_GROUPS}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, voicemailMessage: value }))
                  }
                />
                <PromptEditorField
                  label="End Call Message"
                  value={form.endCallMessage}
                  placeholder="Optional closing line."
                  rows={2}
                  variableGroups={VAPI_PROMPT_VARIABLE_GROUPS}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, endCallMessage: value }))
                  }
                />
                <PromptEditorField
                  label="Voice System Prompt"
                  value={form.systemPrompt}
                  placeholder="Defines how this client's Vapi voice agent should behave."
                  rows={6}
                  variableGroups={VAPI_PROMPT_VARIABLE_GROUPS}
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
  helperText,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  suggestions: string[];
  helperText?: string;
  onChange: (value: string) => void;
}) {
  const listId = useId();

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type="text"
        list={suggestions.length ? listId : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
      {suggestions.length ? (
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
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

function buildSuggestionValues(primary: string[], currentValues: string[] = []) {
  const seen = new Set<string>();
  const values = [...currentValues, ...primary]
    .map((value) => value.trim())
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

function buildVapiPhoneNumberLabel(phoneNumber: VapiPhoneNumberOption) {
  const primary =
    phoneNumber.number || phoneNumber.name || phoneNumber.id || "Unknown number";
  const detailParts = [phoneNumber.provider, phoneNumber.status].filter(Boolean);

  if (!detailParts.length) {
    return primary;
  }

  return `${primary} (${detailParts.join(" | ")})`;
}
