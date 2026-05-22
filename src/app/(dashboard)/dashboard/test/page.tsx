"use client";

import type { ComponentType, ReactNode } from "react";
import { useCallback, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Loader2,
  MessageSquare,
  PhoneCall,
  Play,
  RefreshCw,
  Search,
  Send,
  Workflow,
  XCircle,
} from "lucide-react";

type SimulationResult = {
  success: boolean;
  simulation?: string;
  data?: any;
  error?: string;
};

type MessageEntry = {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
};

type TestTab = "conversation" | "single" | "call" | "sequence" | "status";
type SequenceFlow = "send_message" | "scheduled_message" | "ai_call" | "all";

const SCENARIOS = [
  {
    id: "qualified",
    label: "Qualified Lead",
    description: "Interested lead who is ready to move toward booking.",
  },
  {
    id: "not_interested",
    label: "Not Interested",
    description: "Lead is already using another system and opts out.",
  },
  {
    id: "tire_kicker",
    label: "Price Shopper",
    description: "Lead focuses on free options and lower commitment.",
  },
  {
    id: "warm_lead",
    label: "Warm Lead",
    description: "Growing business with real follow-up pain and active interest.",
  },
];

const SEQUENCE_FLOWS: Array<{
  id: SequenceFlow;
  label: string;
  description: string;
}> = [
  {
    id: "send_message",
    label: "Send Message",
    description: "Runs a direct sequence follow-up message path.",
  },
  {
    id: "scheduled_message",
    label: "Scheduled Template",
    description: "Stages a scheduled template send and pushes it through cron.",
  },
  {
    id: "ai_call",
    label: "AI Call",
    description: "Triggers the Vapi calling layer and simulates end-of-call analysis.",
  },
  {
    id: "all",
    label: "Run All",
    description: "Executes all three smoke tests back to back.",
  },
];

export default function TestSimulatorPage() {
  const [activeTab, setActiveTab] = useState<TestTab>("conversation");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [conversationLog, setConversationLog] = useState<MessageEntry[]>([]);

  const [singlePhone, setSinglePhone] = useState("+14155550199");
  const [singleName, setSingleName] = useState("Test User");
  const [singleMessage, setSingleMessage] = useState("");

  const [selectedScenario, setSelectedScenario] = useState("qualified");

  const [callEvent, setCallEvent] = useState<
    "call_started" | "call_ended" | "call_analyzed"
  >("call_started");
  const [callLeadId, setCallLeadId] = useState("");

  const [sequenceFlow, setSequenceFlow] = useState<SequenceFlow>("all");

  const [statusLeadId, setStatusLeadId] = useState("");
  const [statusData, setStatusData] = useState<any>(null);

  const simulate = useCallback(async (payload: any): Promise<SimulationResult> => {
    setLoading(true);
    setResult(null);

    try {
      const response = await fetch("/api/test/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      setResult(data);
      return data as SimulationResult;
    } catch (error: any) {
      const fallback: SimulationResult = {
        success: false,
        error: error?.message || "Simulation request failed",
      };
      setResult(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  }, []);

  const runDemoConversation = async () => {
    setConversationLog([]);
    const response = await simulate({
      type: "demo_conversation",
      workspaceId,
      scenario: selectedScenario,
    });

    if (!response.success || !response.data?.results) {
      return;
    }

    setConversationLog(
      response.data.results.map((entry: any) => ({
        role: "user" as const,
        content: entry.message,
        timestamp: new Date().toISOString(),
      }))
    );

    if (response.data.leadId) {
      setStatusLeadId(response.data.leadId);
      setCallLeadId(response.data.leadId);
    }
  };

  const sendSingleMessage = async () => {
    if (!singleMessage.trim()) {
      return;
    }

    const response = await simulate({
      type: "whatsapp_message",
      workspaceId,
      phone: singlePhone,
      name: singleName,
      message: singleMessage,
    });

    if (!response.success) {
      return;
    }

    setConversationLog((current) => [
      ...current,
      {
        role: "user",
        content: singleMessage,
        timestamp: new Date().toISOString(),
      },
    ]);
    setSingleMessage("");

    if (response.data?.leadId) {
      setStatusLeadId(response.data.leadId);
      setCallLeadId(response.data.leadId);
    }
  };

  const runCallSimulation = async () => {
    const trimmedWorkspaceId = workspaceId.trim();
    const trimmedLeadId = callLeadId.trim();
    await simulate({
      type: "vapi_call",
      ...(trimmedWorkspaceId ? { workspaceId: trimmedWorkspaceId } : {}),
      ...(trimmedLeadId ? { leadId: trimmedLeadId } : {}),
      event: callEvent,
    });
  };

  const runSequenceSmoke = async () => {
    const response = await simulate({
      type: "sequence_smoke_test",
      workspaceId: workspaceId || undefined,
      flow: sequenceFlow,
    });

    const firstLeadId = response.data?.flows?.[0]?.leadId;
    if (firstLeadId) {
      setStatusLeadId(firstLeadId);
      setCallLeadId(firstLeadId);
    }
  };

  const checkStatus = async () => {
    setStatusData(null);
    const response = await simulate({
      type: "check_status",
      ...(statusLeadId ? { leadId: statusLeadId } : { workspaceId }),
    });

    if (response.success) {
      setStatusData(response.data);
    }
  };

  const refreshConversation = async () => {
    if (!statusLeadId) {
      return;
    }

    const response = await simulate({
      type: "check_status",
      leadId: statusLeadId,
    });

    if (!response.success || !response.data?.conversation?.messages) {
      return;
    }

    setConversationLog(
      response.data.conversation.messages.map((message: any) => ({
        role:
          String(message.role || "").toLowerCase() === "assistant"
            ? "assistant"
            : String(message.role || "").toLowerCase() === "system"
              ? "system"
              : "user",
        content: message.content,
        timestamp: message.createdAt,
      }))
    );
    setStatusData(response.data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Test Simulator</h1>
        <p className="mt-1 text-muted-foreground">
          Run protected WhatsApp, sequence, and Vapi simulations without
          touching live inbound webhooks.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Production-safe message, demo-conversation, call-lifecycle, and status
        simulations are available for authorized admins. Advanced smoke-test
        fixtures can stay gated separately when you want stricter production
        control.
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <label className="mb-1.5 block text-sm font-medium text-foreground">
          Workspace ID
        </label>
        <input
          type="text"
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          placeholder="Paste your workspace ID from Settings or the dashboard URL"
          value={workspaceId}
          onChange={(event) => setWorkspaceId(event.target.value)}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          The sequence smoke tests can auto-pick the earliest workspace when
          this is left blank, but using the exact workspace ID is safer.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
        {[
          { id: "conversation", label: "Demo Conversation", icon: MessageSquare },
          { id: "single", label: "Single Message", icon: Send },
          { id: "call", label: "AI Call", icon: PhoneCall },
          { id: "sequence", label: "Sequence Smoke Tests", icon: Workflow },
          { id: "status", label: "Check Status", icon: Eye },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as TestTab)}
            className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {activeTab === "conversation" && (
            <Panel
              title="Run Demo Conversation"
              description="Sends a multi-message lead scenario through the inbound WhatsApp qualification path."
            >
              <div className="space-y-3">
                {SCENARIOS.map((scenario) => (
                  <button
                    key={scenario.id}
                    type="button"
                    onClick={() => setSelectedScenario(scenario.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      selectedScenario === scenario.id
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="text-sm font-medium">{scenario.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {scenario.description}
                    </div>
                  </button>
                ))}
              </div>

              <PrimaryButton
                onClick={runDemoConversation}
                disabled={loading || !workspaceId}
                loading={loading}
                icon={Play}
              >
                Run Scenario
              </PrimaryButton>
            </Panel>
          )}

          {activeTab === "single" && (
            <Panel
              title="Send Single Message"
              description="Simulates one incoming WhatsApp message from a lead."
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="Phone Number">
                  <input
                    type="text"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    value={singlePhone}
                    onChange={(event) => setSinglePhone(event.target.value)}
                  />
                </Field>
                <Field label="Name">
                  <input
                    type="text"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    value={singleName}
                    onChange={(event) => setSingleName(event.target.value)}
                  />
                </Field>
              </div>

              <Field label="Message">
                <textarea
                  className="min-h-[90px] w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Type the lead message here"
                  value={singleMessage}
                  onChange={(event) => setSingleMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendSingleMessage();
                    }
                  }}
                />
              </Field>

              <PrimaryButton
                onClick={sendSingleMessage}
                disabled={loading || !workspaceId || !singleMessage.trim()}
                loading={loading}
                icon={Send}
              >
                Send Message
              </PrimaryButton>
            </Panel>
          )}

          {activeTab === "call" && (
            <Panel
              title="Simulate AI Call"
              description="Fires Vapi webhook lifecycle events without creating live phone traffic."
            >
              <Field label="Lead ID">
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Leave blank to use the latest lead in the workspace"
                  value={callLeadId}
                  onChange={(event) => setCallLeadId(event.target.value)}
                />
              </Field>
              <p className="text-xs text-muted-foreground">
                Paste a lead ID to run this directly. Workspace ID is only
                needed when you want the simulator to auto-pick the latest lead.
              </p>

              <div className="space-y-2">
                <div className="text-sm font-medium">Call Event</div>
                <div className="flex flex-wrap gap-2">
                  {(
                    ["call_started", "call_ended", "call_analyzed"] as const
                  ).map((eventName) => (
                    <button
                      key={eventName}
                      type="button"
                      onClick={() => setCallEvent(eventName)}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        callEvent === eventName
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {eventName.replace("call_", "").replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                Run all three events in order if you want a manual full call
                lifecycle test. The sequence smoke test below already covers the
                AI-call orchestration path automatically.
              </div>

              <PrimaryButton
                onClick={runCallSimulation}
                disabled={loading || (!workspaceId.trim() && !callLeadId.trim())}
                loading={loading}
                icon={PhoneCall}
              >
                Fire {callEvent.replace("call_", "").replace("_", " ")} Event
              </PrimaryButton>
            </Panel>
          )}

          {activeTab === "sequence" && (
            <Panel
              title="Run Sequence Smoke Tests"
              description="Verifies the three reliability gaps directly: send message, scheduled template send, and AI call."
            >
              <div className="space-y-3">
                {SEQUENCE_FLOWS.map((flow) => (
                  <button
                    key={flow.id}
                    type="button"
                    onClick={() => setSequenceFlow(flow.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      sequenceFlow === flow.id
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="text-sm font-medium">{flow.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {flow.description}
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                These flows use mock WhatsApp, mock Vapi, mock calendar, and
                mock CRM credentials seeded into the selected workspace. The
                result panel will include sequence state, automation state,
                outbound messages, memory, timeline, and provider events.
              </div>

              <PrimaryButton
                onClick={runSequenceSmoke}
                disabled={loading}
                loading={loading}
                icon={Workflow}
              >
                Run {sequenceFlow === "all" ? "All Smoke Tests" : "Smoke Test"}
              </PrimaryButton>
            </Panel>
          )}

          {activeTab === "status" && (
            <Panel
              title="Check Pipeline Status"
              description="Inspect lead-level orchestration state or workspace-wide simulator activity."
            >
              <Field label="Lead ID">
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Paste a lead ID, or leave blank to inspect the whole workspace"
                  value={statusLeadId}
                  onChange={(event) => setStatusLeadId(event.target.value)}
                />
              </Field>

              <PrimaryButton
                onClick={checkStatus}
                disabled={loading || (!statusLeadId && !workspaceId)}
                loading={loading}
                icon={Search}
              >
                Check Status
              </PrimaryButton>

              {statusData && <StatusSummary data={statusData} />}
            </Panel>
          )}
        </div>

        <div className="space-y-4">
          {conversationLog.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <MessageSquare className="h-4 w-4" />
                  Conversation Preview
                </h3>
                <button
                  type="button"
                  onClick={refreshConversation}
                  disabled={!statusLeadId}
                  className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh
                </button>
              </div>
              <div className="max-h-[520px] space-y-3 overflow-y-auto p-4">
                {conversationLog.map((message, index) => (
                  <div
                    key={`${message.timestamp}-${index}`}
                    className={`flex ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
                        message.role === "user"
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm bg-muted text-foreground"
                      }`}
                    >
                      {message.role !== "user" && (
                        <div className="mb-1 text-xs font-medium opacity-70">
                          {message.role === "assistant" ? "AI Assistant" : "System"}
                        </div>
                      )}
                      {message.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                {result.success ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <h3 className="text-sm font-semibold">
                  {result.success ? "Simulation Result" : "Simulation Error"}
                </h3>
              </div>
              <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap bg-muted/30 p-4 text-xs font-mono">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}

          {!result && conversationLog.length === 0 && (
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
              <h3 className="font-medium text-muted-foreground">
                No simulation run yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground/70">
                Start with a demo conversation or run the sequence smoke tests to
                verify the system without touching real providers.
              </p>
              <div className="mt-4 space-y-1 text-xs text-muted-foreground/60">
                <p>Recommended order:</p>
                <p>1. Demo conversation</p>
                <p>2. Sequence smoke tests</p>
                <p>3. Lead status inspection</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function PrimaryButton({
  onClick,
  disabled,
  loading,
  icon: Icon,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  loading: boolean;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      {children}
    </button>
  );
}

function StatusSummary({ data }: { data: any }) {
  return (
    <div className="space-y-3">
      {data.lead && (
        <StatusCard title="Lead">
          <TwoColumnRow label="Name" value={data.lead.name || "-"} />
          <TwoColumnRow label="Phone" value={data.lead.phone || "-"} />
          <TwoColumnRow
            label="Status"
            value={<StatusBadge status={data.lead.status} />}
          />
          <TwoColumnRow
            label="Score"
            value={typeof data.lead.score === "number" ? data.lead.score : "-"}
          />
          {data.lead.email && <TwoColumnRow label="Email" value={data.lead.email} />}
          {data.lead.company && (
            <TwoColumnRow label="Company" value={data.lead.company} />
          )}
        </StatusCard>
      )}

      {data.automationState && (
        <StatusCard title="Automation State">
          <TwoColumnRow
            label="Status"
            value={<StatusBadge status={data.automationState.status} />}
          />
          <TwoColumnRow
            label="Current Step"
            value={data.automationState.currentStepKey || "-"}
          />
          <TwoColumnRow
            label="Handoff Reason"
            value={data.automationState.handoffReason || "-"}
          />
          <TwoColumnRow
            label="Reply Required"
            value={data.automationState.replyRequired ? "Yes" : "No"}
          />
        </StatusCard>
      )}

      {data.memory && (
        <StatusCard title="Lead Memory">
          <TwoColumnRow
            label="Latest Intent"
            value={data.memory.latestUserIntent || "-"}
          />
          <TwoColumnRow
            label="Next Best Action"
            value={data.memory.nextBestAction || "-"}
          />
          <TwoColumnRow
            label="Last Channel"
            value={data.memory.lastChannel || "-"}
          />
          <div className="text-xs text-muted-foreground">
            {data.memory.summary || "No summary stored yet."}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.outboundMessages) && data.outboundMessages.length > 0 && (
        <StatusCard title="Outbound Messages">
          <div className="space-y-2 text-sm">
            {data.outboundMessages.slice(0, 5).map((message: any) => (
              <div key={message.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{message.sendMode}</span>
                  <StatusBadge status={message.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {message.content}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.calls) && data.calls.length > 0 && (
        <StatusCard title="Calls">
          <div className="space-y-2 text-sm">
            {data.calls.map((call: any) => (
              <div key={call.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs">{call.providerCallId}</span>
                  <StatusBadge status={call.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Outcome: {call.outcome || "-"}
                </div>
                {call.summary && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    {call.summary}
                  </div>
                )}
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.sequences) && data.sequences.length > 0 && (
        <StatusCard title="Sequences">
          <div className="space-y-2 text-sm">
            {data.sequences.map((sequence: any) => (
              <div key={`${sequence.sequenceId}-${sequence.startedAt}`} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{sequence.sequenceName}</span>
                  <StatusBadge status={sequence.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Current node: {sequence.currentNodeId || "-"}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.timeline) && data.timeline.length > 0 && (
        <StatusCard title="Timeline">
          <div className="space-y-2 text-sm">
            {data.timeline.slice(0, 6).map((event: any) => (
              <div key={event.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{event.type}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(event.occurredAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {event.summary}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.automationJobs) && data.automationJobs.length > 0 && (
        <StatusCard title="Automation Jobs">
          <div className="space-y-2 text-sm">
            {data.automationJobs.slice(0, 6).map((job: any) => (
              <div key={job.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{job.type}</span>
                  <StatusBadge status={job.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Attempts: {job.attempts} / {job.maxAttempts}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.providerEvents) && data.providerEvents.length > 0 && (
        <StatusCard title="Provider Events">
          <div className="space-y-2 text-sm">
            {data.providerEvents.slice(0, 6).map((event: any) => (
              <div key={event.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">
                    {event.provider} / {event.eventType}
                  </span>
                  <StatusBadge status={event.processStatus} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {event.externalEventId}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {data.summary && (
        <StatusCard title="Workspace Summary">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <StatItem label="Leads" value={data.summary.leadCount} />
            <StatItem label="Conversations" value={data.summary.conversationCount} />
            <StatItem label="Messages" value={data.summary.messageCount} />
            <StatItem label="Calls" value={data.summary.callCount} />
            <StatItem label="Outbound" value={data.summary.outboundMessageCount} />
            <StatItem label="Handoffs" value={data.summary.handoffCount} />
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.recentJobs) && data.recentJobs.length > 0 && (
        <StatusCard title="Recent Workspace Jobs">
          <div className="space-y-2 text-sm">
            {data.recentJobs.slice(0, 6).map((job: any) => (
              <div key={job.id} className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{job.type}</span>
                  <StatusBadge status={job.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Attempts: {job.attempts} / {job.maxAttempts}
                </div>
              </div>
            ))}
          </div>
        </StatusCard>
      )}

      {Array.isArray(data.recentProviderEvents) &&
        data.recentProviderEvents.length > 0 && (
          <StatusCard title="Recent Workspace Provider Events">
            <div className="space-y-2 text-sm">
              {data.recentProviderEvents.slice(0, 6).map((event: any) => (
                <div key={event.id} className="rounded-lg bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">
                      {event.provider} / {event.eventType}
                    </span>
                    <StatusBadge status={event.processStatus} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {event.externalEventId}
                  </div>
                </div>
              ))}
            </div>
          </StatusCard>
        )}
    </div>
  );
}

function StatusCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function TwoColumnRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const palette: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-700",
    QUALIFYING: "bg-yellow-100 text-yellow-700",
    QUALIFIED: "bg-green-100 text-green-700",
    INTERESTED: "bg-emerald-100 text-emerald-700",
    NOT_INTERESTED: "bg-gray-100 text-gray-600",
    BOOKED: "bg-purple-100 text-purple-700",
    CONVERTED: "bg-green-200 text-green-800",
    ACTIVE: "bg-green-100 text-green-700",
    WAITING_FOR_REPLY: "bg-amber-100 text-amber-700",
    WAITING_FOR_CALL_RESULT: "bg-orange-100 text-orange-700",
    HANDOFF_REQUIRED: "bg-red-100 text-red-700",
    COMPLETED: "bg-blue-100 text-blue-700",
    PAUSED: "bg-yellow-100 text-yellow-700",
    INITIATED: "bg-gray-100 text-gray-600",
    IN_PROGRESS: "bg-yellow-100 text-yellow-700",
    FAILED: "bg-red-100 text-red-700",
    SENT: "bg-blue-100 text-blue-700",
    DELIVERED: "bg-green-100 text-green-700",
    READ: "bg-emerald-100 text-emerald-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
        palette[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}
