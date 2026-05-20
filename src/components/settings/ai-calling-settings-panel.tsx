"use client";

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Copy, Loader2, PhoneCall, Save } from "lucide-react";

import { readJsonResponse } from "@/lib/http";

type CallingProvider = "VAPI" | "BOLNA";

type CallingFormState = {
  callingProvider: CallingProvider;
  managementMode: "managed_in_app" | "managed_in_vapi";
  apiKey: string;
  publicKey: string;
  phoneNumberId: string;
  assistantId: string;
  assistantName: string;
  bolnaApiKey: string;
  bolnaAgentId: string;
  bolnaFromPhoneNumber: string;
  bolnaVoiceId: string;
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
  isActive: boolean;
  hasApiKey: boolean;
  hasBolnaApiKey: boolean;
};

type VoiceToolSettings = {
  enabled: boolean;
  allowKnowledgeBaseTool: boolean;
  allowBookingTool: boolean;
  allowHumanHandoffTool: boolean;
  allowLeadStatusTool: boolean;
  allowEndCallTool: boolean;
};

type SettingsResponse = {
  name?: string;
  calling?: Partial<CallingFormState> & {
    assistantLastSyncedAt?: string | null;
    assistantSyncError?: string | null;
  };
  vapi?: Partial<CallingFormState> & {
    assistantLastSyncedAt?: string | null;
    assistantSyncError?: string | null;
  };
  architecture?: {
    vapiVoice?: Partial<VoiceToolSettings>;
  } | null;
};

const defaultToolSettings: VoiceToolSettings = {
  enabled: true,
  allowKnowledgeBaseTool: true,
  allowBookingTool: true,
  allowHumanHandoffTool: true,
  allowLeadStatusTool: true,
  allowEndCallTool: true,
};

const defaultForm: CallingFormState = {
  callingProvider: "VAPI",
  managementMode: "managed_in_app",
  apiKey: "",
  publicKey: "",
  phoneNumberId: "",
  assistantId: "",
  assistantName: "",
  bolnaApiKey: "",
  bolnaAgentId: "",
  bolnaFromPhoneNumber: "",
  bolnaVoiceId: "",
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
  isActive: true,
  hasApiKey: false,
  hasBolnaApiKey: false,
};

export function AICallingSettingsPanel() {
  const [form, setForm] = useState<CallingFormState>(defaultForm);
  const [toolSettings, setToolSettings] =
    useState<VoiceToolSettings>(defaultToolSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calling, setCalling] = useState(false);
  const [leadId, setLeadId] = useState("");
  const [assistantLastSyncedAt, setAssistantLastSyncedAt] = useState<string | null>(null);
  const [assistantSyncError, setAssistantSyncError] = useState<string | null>(null);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://yourdomain.com";

  const routes = useMemo(() => buildRoutes(origin), [origin]);
  const promptContract = useMemo(() => buildPromptContract(routes), [routes]);
  const selectedProviderLabel = form.callingProvider === "BOLNA" ? "Bolna.ai" : "Vapi";

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/settings");
        const data = await readJsonResponse<SettingsResponse>(
          response,
          "Failed to load AI calling settings"
        );
        const callingConfig = data.calling || data.vapi || {};
        setToolSettings({
          ...defaultToolSettings,
          ...data.architecture?.vapiVoice,
        });
        setAssistantLastSyncedAt(callingConfig.assistantLastSyncedAt || null);
        setAssistantSyncError(callingConfig.assistantSyncError || null);
        setForm({
          ...defaultForm,
          callingProvider:
            callingConfig.callingProvider === "BOLNA" ? "BOLNA" : "VAPI",
          managementMode: callingConfig.managementMode || "managed_in_app",
          apiKey: "",
          publicKey: callingConfig.publicKey || "",
          phoneNumberId: callingConfig.phoneNumberId || "",
          assistantId: callingConfig.assistantId || "",
          assistantName: callingConfig.assistantName || "",
          bolnaApiKey: "",
          bolnaAgentId: callingConfig.bolnaAgentId || "",
          bolnaFromPhoneNumber: callingConfig.bolnaFromPhoneNumber || "",
          bolnaVoiceId: callingConfig.bolnaVoiceId || "",
          modelProvider: callingConfig.modelProvider || "openai",
          modelName: callingConfig.modelName || "gpt-4o",
          voiceProvider: callingConfig.voiceProvider || "vapi",
          voiceId: callingConfig.voiceId || "Elliot",
          transcriberProvider: callingConfig.transcriberProvider || "deepgram",
          transcriberModel: callingConfig.transcriberModel || "nova-3",
          language: callingConfig.language || "en",
          firstMessage: callingConfig.firstMessage || "",
          voicemailMessage: callingConfig.voicemailMessage || "",
          endCallMessage: callingConfig.endCallMessage || "",
          systemPrompt: callingConfig.systemPrompt || "",
          isActive: callingConfig.isActive ?? true,
          hasApiKey: Boolean(callingConfig.hasApiKey),
          hasBolnaApiKey: Boolean(callingConfig.hasBolnaApiKey),
        });
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Failed to load AI calling settings"
        );
      } finally {
        setLoading(false);
      }
    }

    void load();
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
          section: "calling",
          ...form,
        }),
      });
      const result = await readJsonResponse<{
        synced?: boolean;
        warning?: string | null;
        assistantId?: string | null;
      }>(response, "Failed to save AI calling settings");

      if (result.synced) {
        setAssistantLastSyncedAt(new Date().toISOString());
      }
      setAssistantSyncError(result.warning || null);
      setForm((current) => ({
        ...current,
        apiKey: "",
        bolnaApiKey: "",
        hasApiKey: current.hasApiKey || Boolean(current.apiKey.trim()),
        hasBolnaApiKey:
          current.hasBolnaApiKey || Boolean(current.bolnaApiKey.trim()),
        assistantId: result.assistantId || current.assistantId,
      }));

      if (result.warning) {
        toast.warning(result.warning);
      } else {
        toast.success("AI calling settings saved");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function launchTestCall() {
    if (!leadId.trim()) {
      toast.error("Lead ID is required for the outbound test call");
      return;
    }

    setCalling(true);
    try {
      const response = await fetch("/api/ai-calling/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const result = await readJsonResponse<{ callId: string; provider: string }>(
        response,
        "Call failed"
      );
      toast.success(`${result.provider} call started: ${result.callId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to start call");
    } finally {
      setCalling(false);
    }
  }

  if (loading) {
    return <div className="h-72 animate-pulse rounded-xl bg-accent" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="font-semibold">AI Calling Service</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            One workspace-level voice calling configuration. The app owns the
            route logic, memory, bookings, call logs, and final outcomes.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) =>
              setForm((current) => ({ ...current, isActive: event.target.checked }))
            }
            className="rounded"
          />
          Active
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Calling Provider"
                value={form.callingProvider}
                options={[
                  { value: "VAPI", label: "Vapi" },
                  { value: "BOLNA", label: "Bolna.ai" },
                ]}
                onChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    callingProvider: value === "BOLNA" ? "BOLNA" : "VAPI",
                  }))
                }
              />
              <SelectField
                label="Vapi Assistant Mode"
                value={form.managementMode}
                options={[
                  { value: "managed_in_app", label: "App provisions Vapi assistant" },
                  { value: "managed_in_vapi", label: "Assistant managed in Vapi" },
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
          </section>

          {form.callingProvider === "VAPI" ? (
            <section className="space-y-4 rounded-xl border p-4">
              <h4 className="font-medium">Vapi Connection</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Vapi API Key"
                  type="password"
                  value={form.apiKey}
                  placeholder={
                    form.hasApiKey
                      ? "Stored. Enter only to replace."
                      : "Enter Vapi API key"
                  }
                  onChange={(value) =>
                    setForm((current) => ({ ...current, apiKey: value }))
                  }
                />
                <Field
                  label="Vapi Phone Number ID"
                  value={form.phoneNumberId}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, phoneNumberId: value }))
                  }
                />
                <Field
                  label="Vapi Assistant ID"
                  value={form.assistantId}
                  placeholder="Required for Vapi-managed mode"
                  onChange={(value) =>
                    setForm((current) => ({ ...current, assistantId: value }))
                  }
                />
                <Field
                  label="Assistant Name"
                  value={form.assistantName}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, assistantName: value }))
                  }
                />
              </div>
            </section>
          ) : (
            <section className="space-y-4 rounded-xl border p-4">
              <h4 className="font-medium">Bolna.ai Connection</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Bolna API Key"
                  type="password"
                  value={form.bolnaApiKey}
                  placeholder={
                    form.hasBolnaApiKey
                      ? "Stored. Enter only to replace."
                      : "Enter Bolna API key"
                  }
                  onChange={(value) =>
                    setForm((current) => ({ ...current, bolnaApiKey: value }))
                  }
                />
                <Field
                  label="Bolna Agent ID"
                  value={form.bolnaAgentId}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, bolnaAgentId: value }))
                  }
                />
                <Field
                  label="Outbound Phone Number"
                  value={form.bolnaFromPhoneNumber}
                  placeholder="+14155550123"
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      bolnaFromPhoneNumber: value,
                    }))
                  }
                />
                <Field
                  label="Voice ID Override"
                  value={form.bolnaVoiceId}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, bolnaVoiceId: value }))
                  }
                />
              </div>
            </section>
          )}

          <section className="space-y-4 rounded-xl border p-4">
            <h4 className="font-medium">Voice Behavior</h4>
            <TextAreaField
              label="System Prompt"
              rows={7}
              value={form.systemPrompt}
              placeholder="Provider-specific persona and business-specific calling rules."
              onChange={(value) =>
                setForm((current) => ({ ...current, systemPrompt: value }))
              }
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="First Message"
                value={form.firstMessage}
                placeholder="Hi, I am following up on your inquiry."
                onChange={(value) =>
                  setForm((current) => ({ ...current, firstMessage: value }))
                }
              />
              <Field
                label="End Call Message"
                value={form.endCallMessage}
                placeholder="Thanks for your time. Goodbye."
                onChange={(value) =>
                  setForm((current) => ({ ...current, endCallMessage: value }))
                }
              />
            </div>
          </section>

          <section className="space-y-3 rounded-xl border p-4">
            <h4 className="font-medium">App-Owned Voice Tools</h4>
            <ToggleRow
              label="Enable voice calling"
              checked={toolSettings.enabled}
              onChange={(checked) =>
                setToolSettings((current) => ({ ...current, enabled: checked }))
              }
            />
            <ToggleRow
              label="Knowledge-base lookup"
              checked={toolSettings.allowKnowledgeBaseTool}
              onChange={(checked) =>
                setToolSettings((current) => ({
                  ...current,
                  allowKnowledgeBaseTool: checked,
                }))
              }
            />
            <ToggleRow
              label="Booking tool"
              checked={toolSettings.allowBookingTool}
              onChange={(checked) =>
                setToolSettings((current) => ({
                  ...current,
                  allowBookingTool: checked,
                }))
              }
            />
            <ToggleRow
              label="Human handoff"
              checked={toolSettings.allowHumanHandoffTool}
              onChange={(checked) =>
                setToolSettings((current) => ({
                  ...current,
                  allowHumanHandoffTool: checked,
                }))
              }
            />
            <ToggleRow
              label="Lead-status update"
              checked={toolSettings.allowLeadStatusTool}
              onChange={(checked) =>
                setToolSettings((current) => ({
                  ...current,
                  allowLeadStatusTool: checked,
                }))
              }
            />
            <ToggleRow
              label="Explicit end-call permission"
              checked={toolSettings.allowEndCallTool}
              onChange={(checked) =>
                setToolSettings((current) => ({
                  ...current,
                  allowEndCallTool: checked,
                }))
              }
            />
          </section>

          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save AI Calling
          </button>
          {assistantLastSyncedAt && form.callingProvider === "VAPI" ? (
            <p className="text-xs text-muted-foreground">
              Vapi assistant synced: {new Date(assistantLastSyncedAt).toLocaleString()}
            </p>
          ) : null}
          {assistantSyncError ? (
            <p className="text-xs text-amber-600">{assistantSyncError}</p>
          ) : null}
        </div>

        <div className="space-y-5">
          <section className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Outbound Test Call</h4>
            </div>
            <Field label="Lead ID" value={leadId} onChange={setLeadId} />
            <button
              onClick={launchTestCall}
              disabled={calling || !leadId.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {calling ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
              Start {selectedProviderLabel} Call
            </button>
          </section>

          <section className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <h4 className="font-medium">Provider Webhooks</h4>
            </div>
            <RouteBlock label="Vapi End-Call Webhook" value={routes.vapiWebhook} />
            <RouteBlock label="Bolna End-Call Webhook" value={routes.bolnaWebhook} />
          </section>

          <section className="space-y-3 rounded-xl border p-4">
            <h4 className="font-medium">Tool Handler URLs</h4>
            <p className="text-xs text-muted-foreground">
              Bolna/direct tools use the provider-neutral URLs. App-managed Vapi
              assistants use the Vapi-compatible URLs because Vapi expects
              tool-call result envelopes.
            </p>
            <RouteBlock label="Interaction Memory" value={routes.memoryTool} />
            <RouteBlock label="Knowledge/RAG" value={routes.ragTool} />
            <RouteBlock label="Book Appointment" value={routes.bookTool} />
            <RouteBlock label="Human Handoff" value={routes.handoffTool} />
            <RouteBlock label="Lead Status" value={routes.leadStatusTool} />
            <RouteBlock label="Finalize Call Outcome" value={routes.finalizeTool} />
            <RouteBlock label="Vapi Interaction Memory" value={routes.vapiMemoryTool} />
            <RouteBlock label="Vapi Knowledge/RAG" value={routes.vapiRagTool} />
            <RouteBlock label="Vapi Book Appointment" value={routes.vapiBookTool} />
            <RouteBlock label="Vapi Human Handoff" value={routes.vapiHandoffTool} />
            <RouteBlock label="Vapi Lead Status" value={routes.vapiLeadStatusTool} />
            <RouteBlock label="Vapi Finalize Call" value={routes.vapiFinalizeTool} />
          </section>

          <section className="space-y-3 rounded-xl border p-4">
            <h4 className="font-medium">Prompt Tool Contract</h4>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-accent p-3 text-xs leading-relaxed">
              {promptContract}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}

function buildRoutes(origin: string) {
  const base = origin.replace(/\/$/, "");
  return {
    vapiWebhook: `${base}/api/webhooks/vapi`,
    bolnaWebhook: `${base}/api/webhooks/bolna`,
    memoryTool: `${base}/api/ai-calling/tools/interaction-memory`,
    ragTool: `${base}/api/ai-calling/tools/rag`,
    bookTool: `${base}/api/ai-calling/tools/book`,
    handoffTool: `${base}/api/ai-calling/tools/handoff`,
    leadStatusTool: `${base}/api/ai-calling/tools/lead-status`,
    finalizeTool: `${base}/api/ai-calling/tools/finalize-call`,
    vapiMemoryTool: `${base}/api/vapi/tools/interaction-memory`,
    vapiRagTool: `${base}/api/vapi/tools/rag`,
    vapiBookTool: `${base}/api/vapi/tools/book`,
    vapiHandoffTool: `${base}/api/vapi/tools/handoff`,
    vapiLeadStatusTool: `${base}/api/vapi/tools/lead-status`,
    vapiFinalizeTool: `${base}/api/vapi/tools/finalize-call`,
  };
}

function buildPromptContract(routes: ReturnType<typeof buildRoutes>) {
  return [
    "AI CALLING TOOL CONTRACT",
    "Before the first substantive answer, call lookupInteractionMemory with workspaceId and leadId.",
    "Before factual business, pricing, policy, inventory, or availability answers, call lookupKnowledgeBase.",
    "Only call bookCustomerAppointment after explicit agreement to schedule.",
    "Call requestHumanHandoff when the caller asks for a person, compliance risk appears, or confidence is low.",
    "Call updateLeadStatus when the caller clearly becomes interested, qualified, not interested, booked, converted, or lost.",
    "If the caller says they already spoke with the assigned consultant, greet them, stop qualification, mark the lead qualified, and finalize with alreadySpokeWithConsultant=true.",
    "Before ending the call, always call finalizeAiCallOutcome exactly once with outcome, summary, nextStep, followUpNeeded, bookingScheduled, and alreadySpokeWithConsultant.",
    "",
    `lookupInteractionMemory: ${routes.memoryTool}`,
    `lookupKnowledgeBase: ${routes.ragTool}`,
    `bookCustomerAppointment: ${routes.bookTool}`,
    `requestHumanHandoff: ${routes.handoffTool}`,
    `updateLeadStatus: ${routes.leadStatusTool}`,
    `finalizeAiCallOutcome: ${routes.finalizeTool}`,
  ].join("\n");
}

function Field({
  label,
  value,
  placeholder,
  type = "text",
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  type?: "text" | "password";
  onChange: (value: string) => void;
}) {
  const isSecret = type === "password";
  const maskedTextStyle = isSecret
    ? ({ WebkitTextSecurity: "disc" } as CSSProperties)
    : undefined;

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        autoComplete={isSecret ? "off" : undefined}
        spellCheck={isSecret ? false : undefined}
        style={maskedTextStyle}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
      />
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
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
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
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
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

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="rounded"
      />
    </label>
  );
}

function RouteBlock({ label, value }: { label: string; value: string }) {
  async function copy() {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  }

  return (
    <div className="rounded-lg border bg-background p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
        <button
          onClick={copy}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border hover:bg-accent"
          aria-label={`Copy ${label}`}
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mt-2 break-all text-xs text-muted-foreground">{value}</p>
    </div>
  );
}
