"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Eye,
  EyeOff,
  Loader2,
  Mic,
  PhoneCall,
  Play,
  Save,
  Square,
  Wand2,
} from "lucide-react";

type VapiFormState = {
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

const defaultState: VapiFormState = {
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
  const [workspaceName, setWorkspaceName] = useState("Workspace");
  const [assistantLastSyncedAt, setAssistantLastSyncedAt] = useState<string | null>(null);
  const [assistantSyncError, setAssistantSyncError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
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
        const data = await response.json();
        setWorkspaceName(data.name || "Workspace");
        if (data.vapi) {
          setAssistantLastSyncedAt(data.vapi.assistantLastSyncedAt || null);
          setAssistantSyncError(data.vapi.assistantSyncError || null);
          setForm({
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
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "vapi",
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

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to save");
      }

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
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Call failed");
      }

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
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load browser assistant");
      }

      const vapiModule = await import("@vapi-ai/web");
      const Vapi = vapiModule.default;

      if (!vapiRef.current) {
        vapiRef.current = new Vapi(data.publicKey);
        vapiRef.current.on("message", (message: any) => {
          if (message?.type !== "tool-calls") return;

          const toolCalls = Array.isArray(message.toolCallList) ? message.toolCallList : [];
          for (const toolCall of toolCalls) {
            const functionName = toolCall.function?.name;
            if (functionName !== "updatePlaygroundStatus") continue;

            const args = parseToolArguments(toolCall.function?.arguments);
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

  const toolUrl = useMemo(() => `${origin}/api/vapi/tools/rag`, [origin]);
  const webhookUrl = useMemo(() => `${origin}/api/webhooks/vapi`, [origin]);

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Vapi Voice Orchestration</h3>
          <p className="text-sm text-muted-foreground">
            Configure the outbound voice agent, the browser test assistant, and the server routes used for RAG lookups.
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
              <Field
                label="Phone Number ID"
                value={form.phoneNumberId}
                placeholder="The Vapi phoneNumberId used for outbound calls"
                onChange={(value) => setForm((current) => ({ ...current, phoneNumberId: value }))}
              />
              <Field
                label="Assistant Name"
                value={form.assistantName}
                placeholder={`${workspaceName} Voice Agent`}
                onChange={(value) => setForm((current) => ({ ...current, assistantName: value }))}
              />
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Model Provider"
                value={form.modelProvider}
                options={[
                  { value: "openai", label: "OpenAI" },
                  { value: "anthropic", label: "Anthropic" },
                  { value: "google", label: "Google" },
                ]}
                onChange={(value) => setForm((current) => ({ ...current, modelProvider: value }))}
              />
              <Field
                label="Model Name"
                value={form.modelName}
                placeholder="gpt-4o"
                onChange={(value) => setForm((current) => ({ ...current, modelName: value }))}
              />
              <Field
                label="Voice Provider"
                value={form.voiceProvider}
                placeholder="vapi"
                onChange={(value) => setForm((current) => ({ ...current, voiceProvider: value }))}
              />
              <Field
                label="Voice ID"
                value={form.voiceId}
                placeholder="Elliot"
                onChange={(value) => setForm((current) => ({ ...current, voiceId: value }))}
              />
              <Field
                label="Transcriber Provider"
                value={form.transcriberProvider}
                placeholder="deepgram"
                onChange={(value) => setForm((current) => ({ ...current, transcriberProvider: value }))}
              />
              <Field
                label="Transcriber Model"
                value={form.transcriberModel}
                placeholder="nova-3"
                onChange={(value) => setForm((current) => ({ ...current, transcriberModel: value }))}
              />
              <Field
                label="Language"
                value={form.language}
                placeholder="en"
                onChange={(value) => setForm((current) => ({ ...current, language: value }))}
              />
              <Field
                label="Saved Assistant ID"
                value={form.assistantId}
                placeholder="Auto-created per client on save"
                onChange={(value) => setForm((current) => ({ ...current, assistantId: value }))}
              />
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <TextAreaField
              label="First Message"
              value={form.firstMessage}
              placeholder="The opening line for outbound calls."
              rows={3}
              onChange={(value) => setForm((current) => ({ ...current, firstMessage: value }))}
            />
            <TextAreaField
              label="Voicemail Message"
              value={form.voicemailMessage}
              placeholder="What to say if voicemail is detected."
              rows={3}
              onChange={(value) => setForm((current) => ({ ...current, voicemailMessage: value }))}
            />
            <TextAreaField
              label="End Call Message"
              value={form.endCallMessage}
              placeholder="Optional closing line."
              rows={2}
              onChange={(value) => setForm((current) => ({ ...current, endCallMessage: value }))}
            />
            <TextAreaField
              label="Voice System Prompt"
              value={form.systemPrompt}
              placeholder="Defines how this client's Vapi voice agent should behave."
              rows={6}
              onChange={(value) => setForm((current) => ({ ...current, systemPrompt: value }))}
            />
          </section>

          <section className="space-y-3 rounded-2xl border p-4">
            <Field
              label="Custom Keywords"
              value={form.customKeywords}
              placeholder="Single words, comma separated. Example: HIPAA, Medify, Zoho"
              onChange={(value) => setForm((current) => ({ ...current, customKeywords: value }))}
            />
            <Field
              label="Custom Keyterms"
              value={form.customKeyterms}
              placeholder="Phrases, comma separated. Example: visiting policy, price policy"
              onChange={(value) => setForm((current) => ({ ...current, customKeyterms: value }))}
            />
            <p className="text-xs text-muted-foreground">
              The panel maps these into Deepgram keyword or keyterm settings depending on the transcriber model. `nova-3` uses keyterms for phrases.
            </p>
          </section>

          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Vapi Config
          </button>

          {assistantLastSyncedAt ? (
            <p className="text-xs text-muted-foreground">
              Assistant synced: {new Date(assistantLastSyncedAt).toLocaleString()}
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
            <RouteBlock label="Tool URL" value={toolUrl} />
            <RouteBlock label="Webhook URL" value={webhookUrl} />
            <p className="text-xs text-muted-foreground">
              The transient assistant created by this prototype wires the RAG lookup tool to the tool URL above and sends Vapi call events to the webhook URL.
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
