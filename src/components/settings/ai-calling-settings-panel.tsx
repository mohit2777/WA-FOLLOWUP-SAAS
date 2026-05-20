"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Database,
  KeyRound,
  Link2,
  PhoneCall,
  ShieldCheck,
  Webhook,
  Wrench,
} from "lucide-react";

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

export function AICallingSettingsPanel() {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-production-domain.com";

  const routes = useMemo(() => buildRoutes(origin), [origin]);
  const providerGuides = useMemo(() => buildProviderGuides(routes), [routes]);
  const promptContract = useMemo(() => buildPromptContract(), []);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg border bg-background">
        <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="border-b p-5 lg:border-b-0 lg:border-r">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-accent/40 px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <PhoneCall className="h-3.5 w-3.5" />
              Native voice setup only
            </div>
            <h3 className="text-xl font-semibold text-foreground">
              Build the voice agent inside Vapi or Bolna.
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              This app does not configure the voice, model, phone number, or API
              keys here. Use this page only as a wiring map: copy our URLs into
              the native voice platform, then that platform talks back to this
              app.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 p-5">
            <MiniSignal icon={ShieldCheck} label="No provider keys here" />
            <MiniSignal icon={Webhook} label="Paste webhooks there" />
            <MiniSignal icon={Wrench} label="Tools save app data" />
            <MiniSignal icon={Database} label="App keeps the lead memory" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        <StepCard
          step="1"
          title="Make the caller"
          text="Create the assistant, voice, model, and phone number in Vapi or Bolna."
        />
        <StepCard
          step="2"
          title="Paste our URLs"
          text="Add the webhook and tool URLs from this page into that platform."
        />
        <StepCard
          step="3"
          title="Send two labels"
          text="Every call must carry workspaceId and leadId so the app knows the lead."
        />
        <StepCard
          step="4"
          title="Let the app save"
          text="When tools or call-end webhooks run, the app updates memory, status, and bookings."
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
          hint: "Marks interested, qualified, not interested, booked, and more.",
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
        "Create custom functions with the URLs below and pass the same token.",
      ],
      tools: [
        {
          name: "lookupInteractionMemory",
          url: routes.memoryTool,
          hint: "Reads previous WhatsApp, calls, bookings, and saved memory.",
        },
        {
          name: "lookupKnowledgeBase",
          url: routes.ragTool,
          hint: "Finds exact business/project facts before answering.",
        },
        {
          name: "bookCustomerAppointment",
          url: routes.bookTool,
          hint: "Creates a booking after the lead agrees.",
        },
        {
          name: "requestHumanHandoff",
          url: routes.handoffTool,
          hint: "Alerts a human when the caller asks or risk is high.",
        },
        {
          name: "updateLeadStatus",
          url: routes.leadStatusTool,
          hint: "Marks interested, qualified, not interested, booked, and more.",
        },
        {
          name: "finalizeAiCallOutcome",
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
    "Simple rules:",
    "1. First, use lookupInteractionMemory so you know the lead history.",
    "2. Use lookupKnowledgeBase before giving project, pricing, policy, inventory, or availability facts.",
    "3. Use bookCustomerAppointment only after the lead clearly agrees to schedule.",
    "4. Use requestHumanHandoff if the caller asks for a person or you are unsure.",
    "5. Use updateLeadStatus when the lead becomes interested, qualified, not interested, booked, converted, or lost.",
    "6. If the lead says they already spoke with the consultant, be polite, mark QUALIFIED, finalize the call, and end.",
    "7. Before ending every call, use finalizeAiCallOutcome exactly once.",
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
