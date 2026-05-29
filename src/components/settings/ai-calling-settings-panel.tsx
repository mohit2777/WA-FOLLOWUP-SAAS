"use client";

import type { CSSProperties, Dispatch, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Database,
  KeyRound,
  Link2,
  Loader2,
  PhoneCall,
  Save,
  ShieldCheck,
  Webhook,
  Wrench,
} from "lucide-react";

import { readJsonResponse } from "@/lib/http";

type CallingProvider = "VAPI" | "BOLNA";

type ProviderGuide = {
  name: string;
  label: string;
  accent: string;
  webhookLabel: string;
  webhookUrl: string;
  secretLabel: string;
  toolHeader: string;
  tools: Array<{ name: string; url: string; hint: string }>;
  setupSteps: string[];
};

type VoiceConnectionForm = {
  callingProvider: CallingProvider;
  isActive: boolean;
  apiKey: string;
  phoneNumberId: string;
  assistantId: string;
  bolnaApiKey: string;
  bolnaAgentId: string;
  bolnaFromPhoneNumber: string;
  hasApiKey: boolean;
  hasBolnaApiKey: boolean;
};

type SettingsResponse = {
  calling?: Partial<VoiceConnectionForm> & {
    callingProvider?: string | null;
    managementMode?: string | null;
  } | null;
  vapi?: Partial<VoiceConnectionForm> & {
    callingProvider?: string | null;
    managementMode?: string | null;
  } | null;
};

const EMPTY_CONNECTION_FORM: VoiceConnectionForm = {
  callingProvider: "VAPI",
  isActive: false,
  apiKey: "",
  phoneNumberId: "",
  assistantId: "",
  bolnaApiKey: "",
  bolnaAgentId: "",
  bolnaFromPhoneNumber: "",
  hasApiKey: false,
  hasBolnaApiKey: false,
};

export function AICallingSettingsPanel({
  showConnection = true,
}: {
  showConnection?: boolean;
}) {
  const [connection, setConnection] = useState<VoiceConnectionForm>(
    EMPTY_CONNECTION_FORM
  );
  const [loadingConnection, setLoadingConnection] = useState(showConnection);
  const [savingConnection, setSavingConnection] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-production-domain.com";

  const routes = useMemo(() => buildRoutes(origin), [origin]);
  const providerGuides = useMemo(() => buildProviderGuides(routes), [routes]);
  const promptContract = useMemo(() => buildPromptContract(), []);

  useEffect(() => {
    if (!showConnection) {
      return;
    }

    let cancelled = false;

    async function loadConnection() {
      setLoadingConnection(true);
      try {
        const response = await fetch("/api/settings");
        const data = await readJsonResponse<SettingsResponse>(
          response,
          "Failed to load voice connection"
        );
        const calling = data.calling || data.vapi || null;
        if (cancelled) {
          return;
        }

        setConnection({
          callingProvider:
            calling?.callingProvider === "BOLNA" ? "BOLNA" : "VAPI",
          isActive: Boolean(calling?.isActive),
          apiKey: "",
          phoneNumberId: calling?.phoneNumberId || "",
          assistantId: calling?.assistantId || "",
          bolnaApiKey: "",
          bolnaAgentId: calling?.bolnaAgentId || "",
          bolnaFromPhoneNumber: calling?.bolnaFromPhoneNumber || "",
          hasApiKey: Boolean(calling?.hasApiKey),
          hasBolnaApiKey: Boolean(calling?.hasBolnaApiKey),
        });
      } catch (error) {
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load voice connection"
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingConnection(false);
        }
      }
    }

    loadConnection();

    return () => {
      cancelled = true;
    };
  }, [showConnection]);

  async function saveConnection() {
    setSavingConnection(true);
    try {
      const payload =
        connection.callingProvider === "BOLNA"
          ? {
              section: "calling",
              callingProvider: "BOLNA",
              isActive: connection.isActive,
              bolnaApiKey: connection.bolnaApiKey,
              bolnaAgentId: connection.bolnaAgentId,
              bolnaFromPhoneNumber: connection.bolnaFromPhoneNumber,
              managementMode: "managed_in_vapi",
            }
          : {
              section: "calling",
              callingProvider: "VAPI",
              isActive: connection.isActive,
              apiKey: connection.apiKey,
              phoneNumberId: connection.phoneNumberId,
              assistantId: connection.assistantId,
              managementMode: "managed_in_vapi",
            };

      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      await readJsonResponse(response, "Failed to save voice connection");

      setConnection((current) => ({
        ...current,
        apiKey: "",
        bolnaApiKey: "",
        hasApiKey:
          current.callingProvider === "VAPI" && current.apiKey.trim()
            ? true
            : current.hasApiKey,
        hasBolnaApiKey:
          current.callingProvider === "BOLNA" && current.bolnaApiKey.trim()
            ? true
            : current.hasBolnaApiKey,
      }));
      toast.success("Voice connection saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save voice connection"
      );
    } finally {
      setSavingConnection(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg border bg-background">
        <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="border-b p-5 lg:border-b-0 lg:border-r">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-accent/40 px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <PhoneCall className="h-3.5 w-3.5" />
              Native voice plus app trigger
            </div>
            <h3 className="text-xl font-semibold text-foreground">
              Build the caller in Vapi or Bolna, then let this app trigger it.
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Voice, model, prompt, and provider behavior stay in the native
              platform. This screen stores only the few connection values the
              app needs to start outbound calls and receive tool/webhook results.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 p-5">
            <MiniSignal icon={ShieldCheck} label="Minimal trigger keys only" />
            <MiniSignal icon={Webhook} label="Paste webhooks there" />
            <MiniSignal icon={Wrench} label="Tools save app data" />
            <MiniSignal icon={Database} label="App keeps the lead memory" />
          </div>
        </div>
      </section>

      {showConnection ? (
        <VoiceConnectionCard
          connection={connection}
          loading={loadingConnection}
          saving={savingConnection}
          onChange={setConnection}
          onSave={saveConnection}
        />
      ) : null}

      <section className="grid gap-4 md:grid-cols-4">
        <StepCard
          step="1"
          title="Make the caller"
          text="Create the assistant, voice, model, and phone number in Vapi or Bolna."
        />
        <StepCard
          step="2"
          title="Save the trigger"
          text="Paste the provider API key and caller IDs here so the app can start calls."
        />
        <StepCard
          step="3"
          title="Paste our URLs"
          text="Add the webhook and tool URLs from this page into that platform."
        />
        <StepCard
          step="4"
          title="Send two labels"
          text="Every call must carry workspaceId and leadId so the app knows the lead."
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {providerGuides.map((provider) => (
          <ProviderSetupCard
            key={provider.name}
            provider={provider}
            setupPack={buildSetupPack(provider)}
          />
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <SimpleFlowCard />
        <ContextKeysCard />
      </section>

      <section className="rounded-lg border bg-background p-5">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <div>
            <h4 className="font-semibold">Small Prompt Block To Paste</h4>
            <p className="text-sm text-muted-foreground">
              Add this to the native Vapi/Bolna agent prompt.
            </p>
          </div>
        </div>
        <CopyBlock label="Copy prompt block" value={promptContract} />
      </section>
    </div>
  );
}

function VoiceConnectionCard({
  connection,
  loading,
  saving,
  onChange,
  onSave,
}: {
  connection: VoiceConnectionForm;
  loading: boolean;
  saving: boolean;
  onChange: Dispatch<SetStateAction<VoiceConnectionForm>>;
  onSave: () => void;
}) {
  const isVapi = connection.callingProvider === "VAPI";
  const providerLabel = isVapi ? "Vapi" : "Bolna.ai";

  return (
    <section className="rounded-lg border bg-background p-5">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border bg-accent/30 px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <KeyRound className="h-3.5 w-3.5" />
            Outbound trigger connection
          </div>
          <h4 className="text-lg font-semibold text-foreground">
            Tell the app which native caller to use.
          </h4>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Store only the API key and caller IDs required to launch calls.
            Configure voice, prompt, language, model, tools, and call behavior
            inside {providerLabel}.
          </p>
        </div>

        <label className="inline-flex items-center gap-3 rounded-lg border bg-accent/10 px-3 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={connection.isActive}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                isActive: event.target.checked,
              }))
            }
          />
          Enable outbound calls
        </label>
      </div>

      {loading ? (
        <div className="flex min-h-36 items-center justify-center rounded-lg border bg-accent/10">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2 rounded-lg border bg-accent/10 p-2 sm:grid-cols-2">
            <ProviderChoice
              active={isVapi}
              title="Vapi"
              text="Use Vapi API key, phone number ID, and assistant ID."
              onClick={() =>
                onChange((current) => ({
                  ...current,
                  callingProvider: "VAPI",
                }))
              }
            />
            <ProviderChoice
              active={!isVapi}
              title="Bolna.ai"
              text="Use Bolna API key, agent ID, and outbound phone number."
              onClick={() =>
                onChange((current) => ({
                  ...current,
                  callingProvider: "BOLNA",
                }))
              }
            />
          </div>

          {isVapi ? (
            <div className="grid gap-4 md:grid-cols-3">
              <SecretField
                label="Vapi API Key"
                value={connection.apiKey}
                stored={connection.hasApiKey}
                onChange={(value) =>
                  onChange((current) => ({ ...current, apiKey: value }))
                }
              />
              <ConnectionField
                label="Vapi Phone Number ID"
                value={connection.phoneNumberId}
                placeholder="pn_..."
                onChange={(value) =>
                  onChange((current) => ({
                    ...current,
                    phoneNumberId: value,
                  }))
                }
              />
              <ConnectionField
                label="Vapi Assistant ID"
                value={connection.assistantId}
                placeholder="asst_..."
                onChange={(value) =>
                  onChange((current) => ({
                    ...current,
                    assistantId: value,
                  }))
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              <SecretField
                label="Bolna API Key"
                value={connection.bolnaApiKey}
                stored={connection.hasBolnaApiKey}
                onChange={(value) =>
                  onChange((current) => ({ ...current, bolnaApiKey: value }))
                }
              />
              <ConnectionField
                label="Bolna Agent ID"
                value={connection.bolnaAgentId}
                placeholder="agent id"
                onChange={(value) =>
                  onChange((current) => ({ ...current, bolnaAgentId: value }))
                }
              />
              <ConnectionField
                label="Outbound Phone Number"
                value={connection.bolnaFromPhoneNumber}
                placeholder="+15551234567"
                onChange={(value) =>
                  onChange((current) => ({
                    ...current,
                    bolnaFromPhoneNumber: value,
                  }))
                }
              />
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-lg border bg-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">
                App routing decides when to call.
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                The selected provider only executes the call and reports tool
                results back to the workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save connection
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function ProviderChoice({
  active,
  title,
  text,
  onClick,
}: {
  active: boolean;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border p-3 text-left transition ${
        active
          ? "border-primary bg-primary/10 text-foreground"
          : "border-transparent bg-background text-muted-foreground hover:border-border hover:text-foreground"
      }`}
    >
      <span className="text-sm font-semibold">{title}</span>
      <span className="mt-1 block text-xs leading-5">{text}</span>
    </button>
  );
}

function ConnectionField({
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
    <label className="space-y-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary"
      />
    </label>
  );
}

function SecretField({
  label,
  value,
  stored,
  onChange,
}: {
  label: string;
  value: string;
  stored: boolean;
  onChange: (value: string) => void;
}) {
  const maskedStyle = value
    ? ({ WebkitTextSecurity: "disc" } as CSSProperties)
    : undefined;

  return (
    <label className="space-y-1.5">
      <span className="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
        {label}
        {stored ? (
          <span className="text-xs font-normal text-emerald-500">
            Stored
          </span>
        ) : null}
      </span>
      <input
        type="text"
        value={value}
        placeholder={stored ? "Leave blank to keep saved key" : "Paste API key"}
        autoComplete="off"
        spellCheck={false}
        style={maskedStyle}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary"
      />
    </label>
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

function buildProviderGuides(routes: ReturnType<typeof buildRoutes>) {
  return [
    {
      name: "vapi",
      label: "Vapi",
      accent: "border-cyan-400/35 bg-cyan-400/10 text-cyan-200",
      webhookLabel: "Vapi webhook URL",
      webhookUrl: routes.vapiWebhook,
      secretLabel: "Secret header: Authorization: Bearer <VAPI_SERVER_SECRET>",
      toolHeader: "Use these Vapi tool URLs",
      setupSteps: [
        "Open Vapi and create the assistant there.",
        "Add workspaceId and leadId in call metadata.",
        "Paste the webhook URL as the server/webhook URL.",
        "Create tools with the URLs below and use the same server secret.",
      ],
      tools: [
        {
          name: "lookupInteractionMemory",
          url: routes.vapiMemoryTool,
          hint: "Reads previous WhatsApp, calls, bookings, and saved memory.",
        },
        {
          name: "lookupKnowledgeBase",
          url: routes.vapiRagTool,
          hint: "Finds exact business/project facts before answering.",
        },
        {
          name: "bookCustomerAppointment",
          url: routes.vapiBookTool,
          hint: "Creates a booking after the lead agrees.",
        },
        {
          name: "requestHumanHandoff",
          url: routes.vapiHandoffTool,
          hint: "Alerts a human when the caller asks or risk is high.",
        },
        {
          name: "updateLeadStatus",
          url: routes.vapiLeadStatusTool,
          hint: "Marks non-booking states such as interested, qualified, not interested, and lost.",
        },
        {
          name: "finalizeAiCallOutcome",
          url: routes.vapiFinalizeTool,
          hint: "Saves the final call result before the call ends.",
        },
      ],
    },
    {
      name: "bolna",
      label: "Bolna.ai",
      accent: "border-amber-400/35 bg-amber-400/10 text-amber-200",
      webhookLabel: "Bolna webhook URL",
      webhookUrl: routes.bolnaWebhook,
      secretLabel:
        "Secret/token: Authorization: Bearer <AI_CALLING_TOOL_SECRET>",
      toolHeader: "Use these Bolna custom-function URLs",
      setupSteps: [
        "Open Bolna and create the agent there.",
        "Add workspaceId and leadId in user_data or context_details.",
        "Paste the webhook URL for call status/end-call events.",
        "Create custom functions with the snake_case names below and pass the same token.",
      ],
      tools: [
        {
          name: "lookup_interaction_memory",
          url: routes.memoryTool,
          hint: "Reads previous WhatsApp, calls, bookings, and saved memory.",
        },
        {
          name: "lookup_knowledge_base",
          url: routes.ragTool,
          hint: "Finds exact business/project facts before answering.",
        },
        {
          name: "book_customer_appointment",
          url: routes.bookTool,
          hint: "Creates a booking after the lead agrees.",
        },
        {
          name: "request_human_handoff",
          url: routes.handoffTool,
          hint: "Alerts a human when the caller asks or risk is high.",
        },
        {
          name: "update_lead_status",
          url: routes.leadStatusTool,
          hint: "Marks non-booking states such as interested, qualified, not interested, and lost.",
        },
        {
          name: "finalize_ai_call_outcome",
          url: routes.finalizeTool,
          hint: "Saves the final call result before the call ends.",
        },
      ],
    },
  ] satisfies ProviderGuide[];
}

function buildPromptContract() {
  return [
    "You are the phone calling agent for this workspace.",
    "",
    "Tool names:",
    "- In Vapi, use camelCase names shown in the Vapi setup pack.",
    "- In Bolna, use snake_case names shown in the Bolna setup pack.",
    "",
    "Simple rules:",
    "1. First, use the memory tool so you know the lead history.",
    "2. Use the knowledge tool before giving project, pricing, policy, inventory, or availability facts.",
    "3. Use the booking tool only after the lead clearly agrees to schedule.",
    "4. Use the handoff tool if the caller asks for a person or you are unsure.",
    "5. Use the status tool when the lead becomes interested, qualified, not interested, converted, or lost. Use booking before any booked finality.",
    "6. If the lead says they already spoke with the consultant, be polite, mark QUALIFIED, finalize the call, and end.",
    "7. Before ending every call, use the finalize tool exactly once.",
  ].join("\n");
}

function MiniSignal({
  icon: Icon,
  label,
}: {
  icon: typeof ShieldCheck;
  label: string;
}) {
  return (
    <div className="rounded-lg border bg-accent/20 p-3">
      <Icon className="mb-2 h-4 w-4 text-primary" />
      <p className="text-xs font-medium text-foreground">{label}</p>
    </div>
  );
}

function StepCard({
  step,
  title,
  text,
}: {
  step: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {step}
      </div>
      <h4 className="font-semibold text-foreground">{title}</h4>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
    </div>
  );
}

function ProviderSetupCard({
  provider,
  setupPack,
}: {
  provider: ProviderGuide;
  setupPack: string;
}) {
  return (
    <section className="rounded-lg border bg-background p-5">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div
            className={`mb-2 inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${provider.accent}`}
          >
            {provider.label}
          </div>
          <h4 className="text-lg font-semibold text-foreground">
            Configure inside {provider.label}
          </h4>
        </div>
        <PhoneCall className="h-8 w-8 text-muted-foreground" />
      </div>

      <div className="mb-5 space-y-2">
        {provider.setupSteps.map((step, index) => (
          <div key={step} className="flex gap-3 rounded-lg border bg-accent/10 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold">
              {index + 1}
            </span>
            <p className="text-sm leading-6 text-muted-foreground">{step}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <IntegrationChip
          icon={Webhook}
          title="Webhook"
          text="Call status comes back to the app."
        />
        <IntegrationChip
          icon={Wrench}
          title="Tools"
          text={`${provider.tools.length} app tools stay active in background.`}
        />
        <IntegrationChip
          icon={KeyRound}
          title="Secret"
          text="Use the production secret, not provider API keys."
        />
      </div>

      <div className="mt-4 rounded-lg border bg-accent/10 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h5 className="font-medium">Copy the native setup pack</h5>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              This copies the hidden webhook and tool URLs for {provider.label}.
              Paste them inside {provider.label}; keep this app screen clean.
            </p>
          </div>
          <CopyButton
            value={setupPack}
            label={`${provider.label} setup pack`}
            text="Copy setup"
          />
        </div>
      </div>
    </section>
  );
}

function buildSetupPack(provider: ProviderGuide) {
  return [
    `${provider.label.toUpperCase()} VOICE INTEGRATION PACK`,
    "",
    provider.webhookLabel,
    provider.webhookUrl,
    "",
    "Secret",
    provider.secretLabel,
    "",
    provider.toolHeader,
    ...provider.tools.flatMap((tool) => [
      "",
      tool.name,
      tool.url,
      tool.hint,
    ]),
  ].join("\n");
}

function IntegrationChip({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Link2;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-lg border bg-background p-3">
      <Icon className="mb-2 h-4 w-4 text-primary" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p>
    </div>
  );
}

function SimpleFlowCard() {
  const flow = [
    "Lead answers call",
    "Voice agent uses tools",
    "App saves lead data",
    "Dashboard shows result",
  ];

  return (
    <section className="rounded-lg border bg-background p-5">
      <div className="mb-4 flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-primary" />
        <h4 className="font-semibold">What Happens After Setup</h4>
      </div>
      <div className="space-y-3">
        {flow.map((item, index) => (
          <div key={item} className="flex items-center gap-3">
            <div className="rounded-lg border bg-accent/20 px-3 py-2 text-sm font-medium">
              {item}
            </div>
            {index < flow.length - 1 ? (
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function ContextKeysCard() {
  const keys = [
    {
      keyName: "workspaceId",
      text: "Tells the app which client/workspace owns the call.",
    },
    {
      keyName: "leadId",
      text: "Tells the app which lead should be updated.",
    },
    {
      keyName: "providerCallId",
      text: "Optional provider call or execution ID.",
    },
    {
      keyName: "provider",
      text: "Use VAPI or BOLNA when the platform lets you send it.",
    },
  ];

  return (
    <section className="rounded-lg border bg-background p-5">
      <div className="mb-4 flex items-center gap-2">
        <Database className="h-5 w-5 text-primary" />
        <h4 className="font-semibold">Labels Every Call Must Carry</h4>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((item) => (
          <div key={item.keyName} className="rounded-lg border bg-accent/10 p-3">
            <p className="font-mono text-xs font-semibold text-foreground">
              {item.keyName}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function CopyBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-accent/10 p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <CopyButton value={value} label={label} />
      </div>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-background p-3 text-xs leading-6 text-muted-foreground">
        {value}
      </pre>
    </div>
  );
}

function CopyButton({
  value,
  label,
  text,
}: {
  value: string;
  label: string;
  text?: string;
}) {
  async function copy() {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-md border bg-background transition hover:bg-accent ${
        text ? "h-9 px-3 text-sm font-medium" : "h-8 w-8"
      }`}
      aria-label={`Copy ${label}`}
    >
      <ClipboardCopy className="h-4 w-4" />
      {text ? <span>{text}</span> : null}
    </button>
  );
}
