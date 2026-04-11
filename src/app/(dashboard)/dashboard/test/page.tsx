"use client";

import { useState, useCallback } from "react";
import {
  Play,
  MessageSquare,
  Phone,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  ChevronDown,
  Send,
  PhoneCall,
  Eye,
  RefreshCw,
} from "lucide-react";

type SimResult = {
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

const SCENARIOS = [
  {
    id: "qualified",
    label: "Qualified Lead (Real Estate)",
    description: "Sarah Johnson — interested lead who books a demo",
    icon: "🎯",
  },
  {
    id: "not_interested",
    label: "Not Interested",
    description: "Mike Chen — already using HubSpot, politely declines",
    icon: "👋",
  },
  {
    id: "tire_kicker",
    label: "Tire Kicker",
    description: "Alex Rivera — price-focused, wants free version",
    icon: "🤔",
  },
  {
    id: "warm_lead",
    label: "Warm Lead (E-commerce)",
    description: "Emily Park — referred by friend, needs help scaling",
    icon: "🔥",
  },
];

export default function TestSimulatorPage() {
  const [activeTab, setActiveTab] = useState<
    "conversation" | "single" | "call" | "status"
  >("conversation");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimResult | null>(null);
  const [workspaceId, setWorkspaceId] = useState("");
  const [conversationLog, setConversationLog] = useState<MessageEntry[]>([]);

  // Single message form
  const [singlePhone, setSinglePhone] = useState("+14155550199");
  const [singleName, setSingleName] = useState("Test User");
  const [singleMessage, setSingleMessage] = useState("");

  // Demo conversation form
  const [selectedScenario, setSelectedScenario] = useState("qualified");

  // Call simulation form
  const [callEvent, setCallEvent] = useState<
    "call_started" | "call_ended" | "call_analyzed"
  >("call_started");
  const [callLeadId, setCallLeadId] = useState("");

  // Status check form
  const [statusLeadId, setStatusLeadId] = useState("");
  const [statusData, setStatusData] = useState<any>(null);

  const simulate = useCallback(
    async (payload: any) => {
      setLoading(true);
      setResult(null);
      try {
        const res = await fetch("/api/test/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        setResult(data);
        return data;
      } catch (err: any) {
        const errResult = { success: false, error: err.message };
        setResult(errResult);
        return errResult;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const runDemoConversation = async () => {
    setConversationLog([]);
    const res = await simulate({
      type: "demo_conversation",
      workspaceId,
      scenario: selectedScenario,
    });

    if (res?.success && res.data?.results) {
      setConversationLog(
        res.data.results.map((r: any) => ({
          role: "user" as const,
          content: r.message,
          timestamp: new Date().toISOString(),
        }))
      );

      // Auto-set leadId for status checking
      if (res.data.leadId) {
        setStatusLeadId(res.data.leadId);
        setCallLeadId(res.data.leadId);
      }
    }
  };

  const sendSingleMessage = async () => {
    if (!singleMessage.trim()) return;
    const res = await simulate({
      type: "whatsapp_message",
      workspaceId,
      phone: singlePhone,
      name: singleName,
      message: singleMessage,
    });

    if (res?.success) {
      setConversationLog((prev) => [
        ...prev,
        {
          role: "user",
          content: singleMessage,
          timestamp: new Date().toISOString(),
        },
      ]);
      setSingleMessage("");

      if (res.data?.leadId) {
        setStatusLeadId(res.data.leadId);
        setCallLeadId(res.data.leadId);
      }
    }
  };

  const runCallSimulation = async () => {
    await simulate({
      type: "retell_call",
      workspaceId,
      leadId: callLeadId || undefined,
      event: callEvent,
    });
  };

  const checkStatus = async () => {
    setStatusData(null);
    const res = await simulate({
      type: "check_status",
      ...(statusLeadId ? { leadId: statusLeadId } : { workspaceId }),
    });
    if (res?.success) {
      setStatusData(res.data);
    }
  };

  const refreshConversation = async () => {
    if (!statusLeadId) return;
    const res = await simulate({
      type: "check_status",
      leadId: statusLeadId,
    });
    if (res?.success && res.data?.conversation?.messages) {
      setConversationLog(
        res.data.conversation.messages.map((m: any) => ({
          role: m.role.toLowerCase(),
          content: m.content,
          timestamp: m.createdAt,
        }))
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Test Simulator</h1>
        <p className="text-muted-foreground mt-1">
          Simulate WhatsApp conversations and AI calls to test your pipeline
          without real API traffic.
        </p>
      </div>

      {/* Workspace ID */}
      <div className="bg-card rounded-xl border border-border p-4">
        <label className="text-sm font-medium text-foreground mb-1.5 block">
          Workspace ID
        </label>
        <input
          type="text"
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Paste your workspace ID here (from Settings or URL)"
          value={workspaceId}
          onChange={(e) => setWorkspaceId(e.target.value)}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Find this in Settings → Workspace tab, or in the URL of your
          dashboard.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
        {[
          { id: "conversation", label: "Demo Conversation", icon: MessageSquare },
          { id: "single", label: "Single Message", icon: Send },
          { id: "call", label: "AI Call", icon: PhoneCall },
          { id: "status", label: "Check Status", icon: Eye },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Panel — Controls */}
        <div className="space-y-4">
          {/* Demo Conversation Tab */}
          {activeTab === "conversation" && (
            <div className="bg-card rounded-xl border border-border p-6 space-y-4">
              <h2 className="font-semibold text-lg">Run Demo Conversation</h2>
              <p className="text-sm text-muted-foreground">
                Send a pre-built multi-message scenario. Each message triggers
                the AI qualification pipeline.
              </p>

              <div className="space-y-3">
                {SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedScenario(s.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedScenario === s.id
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{s.icon}</span>
                      <div>
                        <div className="font-medium text-sm">{s.label}</div>
                        <div className="text-xs text-muted-foreground">
                          {s.description}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={runDemoConversation}
                disabled={loading || !workspaceId}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Run Scenario
              </button>
            </div>
          )}

          {/* Single Message Tab */}
          {activeTab === "single" && (
            <div className="bg-card rounded-xl border border-border p-6 space-y-4">
              <h2 className="font-semibold text-lg">Send Single Message</h2>
              <p className="text-sm text-muted-foreground">
                Simulate a single incoming WhatsApp message from a lead.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    value={singlePhone}
                    onChange={(e) => setSinglePhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Name</label>
                  <input
                    type="text"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    value={singleName}
                    onChange={(e) => setSingleName(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">
                  Message
                </label>
                <textarea
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm min-h-[80px] resize-y"
                  placeholder="Type a message as if you're a lead..."
                  value={singleMessage}
                  onChange={(e) => setSingleMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendSingleMessage();
                    }
                  }}
                />
              </div>

              <button
                onClick={sendSingleMessage}
                disabled={loading || !workspaceId || !singleMessage.trim()}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send Message
              </button>
            </div>
          )}

          {/* AI Call Tab */}
          {activeTab === "call" && (
            <div className="bg-card rounded-xl border border-border p-6 space-y-4">
              <h2 className="font-semibold text-lg">Simulate AI Call</h2>
              <p className="text-sm text-muted-foreground">
                Simulate Retell AI call webhook events (call started → ended →
                analyzed).
              </p>

              <div>
                <label className="text-sm font-medium mb-1 block">
                  Lead ID (optional)
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Leave empty to use most recent lead"
                  value={callLeadId}
                  onChange={(e) => setCallLeadId(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">
                  Call Event
                </label>
                <div className="flex gap-2">
                  {(
                    ["call_started", "call_ended", "call_analyzed"] as const
                  ).map((evt) => (
                    <button
                      key={evt}
                      onClick={() => setCallEvent(evt)}
                      className={`flex-1 text-center px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                        callEvent === evt
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border text-muted-foreground hover:border-muted-foreground/30"
                      }`}
                    >
                      {evt === "call_started" && "📞 Started"}
                      {evt === "call_ended" && "📴 Ended"}
                      {evt === "call_analyzed" && "📊 Analyzed"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
                <strong>Flow:</strong> Run all 3 events in order (started →
                ended → analyzed) to simulate a complete call lifecycle.
              </div>

              <button
                onClick={runCallSimulation}
                disabled={loading || !workspaceId}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PhoneCall className="h-4 w-4" />
                )}
                Fire {callEvent.replace("call_", "").replace("_", " ")} Event
              </button>
            </div>
          )}

          {/* Status Tab */}
          {activeTab === "status" && (
            <div className="bg-card rounded-xl border border-border p-6 space-y-4">
              <h2 className="font-semibold text-lg">Check Pipeline Status</h2>
              <p className="text-sm text-muted-foreground">
                Inspect a lead&apos;s full pipeline state — qualification,
                conversation, calls, bookings.
              </p>

              <div>
                <label className="text-sm font-medium mb-1 block">
                  Lead ID
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Paste lead ID (auto-filled after simulation)"
                  value={statusLeadId}
                  onChange={(e) => setStatusLeadId(e.target.value)}
                />
              </div>

              <button
                onClick={checkStatus}
                disabled={loading || (!statusLeadId && !workspaceId)}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Check Status
              </button>

              {/* Status Results */}
              {statusData && (
                <div className="space-y-3 mt-4">
                  {statusData.lead && (
                    <div className="p-4 rounded-lg border border-border bg-background">
                      <h3 className="font-medium text-sm mb-2">Lead</h3>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Name:</span>{" "}
                          {statusData.lead.name || "—"}
                        </div>
                        <div>
                          <span className="text-muted-foreground">Phone:</span>{" "}
                          {statusData.lead.phone}
                        </div>
                        <div>
                          <span className="text-muted-foreground">Score:</span>{" "}
                          <span className="font-mono font-bold">
                            {statusData.lead.score}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Status:</span>{" "}
                          <StatusBadge status={statusData.lead.status} />
                        </div>
                        {statusData.lead.email && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground">Email:</span>{" "}
                            {statusData.lead.email}
                          </div>
                        )}
                        {statusData.lead.company && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground">
                              Company:
                            </span>{" "}
                            {statusData.lead.company}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {statusData.calls?.length > 0 && (
                    <div className="p-4 rounded-lg border border-border bg-background">
                      <h3 className="font-medium text-sm mb-2">Calls</h3>
                      {statusData.calls.map((c: any) => (
                        <div
                          key={c.id}
                          className="flex justify-between items-center text-sm py-1"
                        >
                          <span className="font-mono text-xs text-muted-foreground">
                            {c.retellCallId?.slice(0, 16)}...
                          </span>
                          <StatusBadge status={c.status} />
                          {c.duration && (
                            <span className="text-muted-foreground">
                              {c.duration}s
                            </span>
                          )}
                          {c.outcome && <StatusBadge status={c.outcome} />}
                        </div>
                      ))}
                    </div>
                  )}

                  {statusData.sequences?.length > 0 && (
                    <div className="p-4 rounded-lg border border-border bg-background">
                      <h3 className="font-medium text-sm mb-2">Sequences</h3>
                      {statusData.sequences.map((s: any, i: number) => (
                        <div key={i} className="text-sm">
                          {s.sequenceName} — <StatusBadge status={s.status} />
                        </div>
                      ))}
                    </div>
                  )}

                  {statusData.summary && (
                    <div className="p-4 rounded-lg border border-border bg-background">
                      <h3 className="font-medium text-sm mb-2">
                        Workspace Summary
                      </h3>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          Leads:{" "}
                          <span className="font-bold">
                            {statusData.summary.leadCount}
                          </span>
                        </div>
                        <div>
                          Conversations:{" "}
                          <span className="font-bold">
                            {statusData.summary.conversationCount}
                          </span>
                        </div>
                        <div>
                          Messages:{" "}
                          <span className="font-bold">
                            {statusData.summary.messageCount}
                          </span>
                        </div>
                        <div>
                          Calls:{" "}
                          <span className="font-bold">
                            {statusData.summary.callCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel — Results */}
        <div className="space-y-4">
          {/* Conversation View */}
          {conversationLog.length > 0 && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Conversation Preview
                </h3>
                <button
                  onClick={refreshConversation}
                  disabled={!statusLeadId}
                  className="text-xs flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh (load AI replies)
                </button>
              </div>
              <div className="p-4 space-y-3 max-h-[500px] overflow-y-auto">
                {conversationLog.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] px-3 py-2 rounded-xl text-sm ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-muted text-foreground rounded-bl-sm"
                      }`}
                    >
                      {msg.role !== "user" && (
                        <div className="text-xs font-medium mb-1 opacity-70">
                          AI Assistant
                        </div>
                      )}
                      {msg.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Raw Result */}
          {result && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
                {result.success ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <h3 className="font-semibold text-sm">
                  {result.success ? "Simulation Result" : "Error"}
                </h3>
              </div>
              <pre className="p-4 text-xs overflow-auto max-h-[400px] bg-muted/30 font-mono whitespace-pre-wrap">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}

          {/* Empty State */}
          {!result && conversationLog.length === 0 && (
            <div className="bg-card rounded-xl border border-border p-8 text-center">
              <AlertTriangle className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <h3 className="font-medium text-muted-foreground">
                No simulation run yet
              </h3>
              <p className="text-sm text-muted-foreground/70 mt-1 max-w-sm mx-auto">
                Enter your workspace ID above and run a demo scenario to test
                your WhatsApp → AI qualification → response pipeline.
              </p>
              <div className="mt-4 text-xs text-muted-foreground/50 space-y-1">
                <p>Prerequisites:</p>
                <ul className="list-disc list-inside">
                  <li>Database migrated (npx prisma db push)</li>
                  <li>At least one workspace created</li>
                  <li>AI config with API key (for full pipeline)</li>
                  <li>Inngest dev server running (npx inngest-cli@latest dev)</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-700",
    QUALIFYING: "bg-yellow-100 text-yellow-700",
    QUALIFIED: "bg-green-100 text-green-700",
    INTERESTED: "bg-emerald-100 text-emerald-700",
    NOT_INTERESTED: "bg-gray-100 text-gray-600",
    BOOKED: "bg-purple-100 text-purple-700",
    CONVERTED: "bg-green-200 text-green-800",
    LOST: "bg-red-100 text-red-700",
    ACTIVE: "bg-green-100 text-green-700",
    COMPLETED: "bg-blue-100 text-blue-700",
    PAUSED: "bg-yellow-100 text-yellow-700",
    INITIATED: "bg-gray-100 text-gray-600",
    IN_PROGRESS: "bg-yellow-100 text-yellow-700",
    FAILED: "bg-red-100 text-red-700",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        colors[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {status}
    </span>
  );
}
