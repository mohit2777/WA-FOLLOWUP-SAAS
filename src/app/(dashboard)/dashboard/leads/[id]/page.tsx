"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import LeadMemoryPanel from "@/components/memory/lead-memory-panel";
import LeadProfileSummary from "@/components/real-estate/lead-profile-summary";
import type { LeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import type { LeadMemoryRefreshMode } from "@/lib/lead-memory-health";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  Calendar,
  CalendarPlus,
  Clock,
  ExternalLink,
  FileText,
  GitBranch,
  Headphones,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  Shield,
  Star,
  UserCheck,
} from "lucide-react";

interface LeadDetail {
  id: string;
  whatsappPhone: string;
  whatsappName: string | null;
  name: string | null;
  email: string | null;
  company: string | null;
  status: string;
  score: number;
  tags: string[];
  metadata: Record<string, unknown> | null;
  profilePictureUrl: string | null;
  createdAt: string;
  assignedConsultant: ConsultantOption | null;
  conversations: Array<{
    id: string;
    channel: string;
    isAiEnabled: boolean;
    updatedAt: string;
    messages: Array<{
      id: string;
      role: string;
      content: string;
      createdAt: string;
    }>;
  }>;
  bookings: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    meetingLink: string | null;
    status: string;
    source: string;
    calendarEventId: string | null;
    metadata: Record<string, unknown> | null;
    consultant: ConsultantOption | null;
  }>;
  callLogs: Array<{
    id: string;
    providerCallId: string;
    status: string;
    duration: number | null;
    transcript: string | null;
    recordingUrl: string | null;
    summary: string | null;
    outcome: string | null;
    createdAt: string;
    endedAt: string | null;
  }>;
  sequenceEnrollments: Array<{
    id: string;
    status: string;
    sequence: { id: string; name: string };
    startedAt: string;
  }>;
  timelineEvents: Array<{
    id: string;
    type: string;
    source: string | null;
    summary: string;
    details: Record<string, unknown> | null;
    occurredAt: string;
  }>;
  memoryView?: LeadMemoryDashboardView | null;
}

interface ConsultantOption {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  bio?: string | null;
  isActive?: boolean;
}

const statusColors: Record<string, string> = {
  NEW: "bg-blue-100 text-blue-700",
  QUALIFYING: "bg-yellow-100 text-yellow-700",
  QUALIFIED: "bg-emerald-100 text-emerald-700",
  INTERESTED: "bg-green-100 text-green-700",
  NOT_INTERESTED: "bg-gray-100 text-gray-500",
  BOOKED: "bg-purple-100 text-purple-700",
  CONVERTED: "bg-emerald-100 text-emerald-800",
  LOST: "bg-red-100 text-red-600",
};

export default function LeadDetailPage() {
  const params = useParams();
  const leadId = params.id as string;

  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("conversation");
  const [syncing, setSyncing] = useState(false);
  const [handoffSaving, setHandoffSaving] = useState(false);
  const [consultants, setConsultants] = useState<ConsultantOption[]>([]);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [memoryRebuildingMode, setMemoryRebuildingMode] =
    useState<LeadMemoryRefreshMode | null>(null);

  const fetchLead = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await fetch(`/api/leads/${leadId}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load lead");
        }
        setLead(data);
        fetch("/api/consultants", { cache: "no-store" })
          .then((response) => response.json())
          .then((payload) => {
            setConsultants(
              Array.isArray(payload.consultants)
                ? payload.consultants.filter(
                    (consultant: ConsultantOption) =>
                      consultant.isActive !== false
                  )
                : []
            );
          })
          .catch(() => setConsultants([]));
        setError("");
      } catch (loadError) {
        setError(
          loadError instanceof Error ? loadError.message : "Failed to load lead"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [leadId]
  );

  useEffect(() => {
    void fetchLead();
  }, [fetchLead]);

  async function syncToCrm() {
    if (!lead) return;

    setSyncing(true);
    try {
      const res = await fetch("/api/crm/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "CRM sync failed");
      }

      toast.success(
        `Lead ${data.action === "UPDATE_LEAD" ? "updated" : "synced"} to CRM`
      );
    } catch (syncError) {
      toast.error(
        syncError instanceof Error ? syncError.message : "Failed to sync to CRM"
      );
    } finally {
      setSyncing(false);
    }
  }

  async function toggleHandoff() {
    if (!lead || !primaryConversation) return;

    const nextIsAiEnabled = !primaryConversation.isAiEnabled;
    setHandoffSaving(true);
    try {
      const res = await fetch(`/api/conversations/${primaryConversation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAiEnabled: nextIsAiEnabled }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to update conversation mode");
      }

      setLead((current) =>
        current
          ? {
              ...current,
              conversations: current.conversations.map((conversation) =>
                conversation.id === primaryConversation.id
                  ? { ...conversation, isAiEnabled: result.isAiEnabled }
                  : conversation
              ),
            }
          : current
      );

      toast.success(
        nextIsAiEnabled
          ? "AI chatbot re-enabled"
          : "Lead conversation switched to Human Mode"
      );
    } catch (toggleError) {
      toast.error(
        toggleError instanceof Error
          ? toggleError.message
          : "Failed to update conversation mode"
      );
    } finally {
      setHandoffSaving(false);
    }
  }

  const primaryConversation = useMemo(
    () => lead?.conversations[0] || null,
    [lead]
  );

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-card" />;
  }

  if (!lead) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Lead Detail</h1>
            <p className="text-sm text-muted-foreground">
              Review qualification, activity, bookings, and inbox ownership for
              a single lead.
            </p>
          </div>
          <button
            onClick={() => void fetchLead()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Lead could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  async function assignConsultant(consultantId: string) {
    if (!lead) return;

    setAssignmentSaving(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedConsultantId: consultantId }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to assign consultant");
      }
      setLead((current) =>
        current
          ? {
              ...current,
              assignedConsultant: result.assignedConsultant || null,
            }
          : current
      );
      toast.success(
        consultantId ? "Consultant assigned" : "Consultant assignment removed"
      );
      await fetchLead({ background: true });
    } catch (assignError) {
      toast.error(
        assignError instanceof Error
          ? assignError.message
          : "Failed to assign consultant"
      );
    } finally {
      setAssignmentSaving(false);
    }
  }

  async function markLeadQualified() {
    if (!lead) return;

    setStatusSaving(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "QUALIFIED" }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to mark lead qualified");
      }
      setLead((current) =>
        current
          ? {
              ...current,
              status: result.status || "QUALIFIED",
              assignedConsultant:
                result.assignedConsultant || current.assignedConsultant,
            }
          : current
      );
      toast.success("Lead marked qualified");
      await fetchLead({ background: true });
    } catch (statusError) {
      toast.error(
        statusError instanceof Error
          ? statusError.message
          : "Failed to mark lead qualified"
      );
    } finally {
      setStatusSaving(false);
    }
  }

  async function rebuildLeadMemory(mode: LeadMemoryRefreshMode) {
    if (!lead || memoryRebuildingMode) return;

    setMemoryRebuildingMode(mode);
    try {
      const res = await fetch(`/api/leads/${lead.id}/memory/rebuild`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const result = await res.json();
      if (result.memoryView) {
        setLead((current) =>
          current ? { ...current, memoryView: result.memoryView } : current
        );
      }
      if (!res.ok) {
        throw new Error(result.error || "Failed to rebuild lead memory");
      }
      toast.success(
        mode === "full" ? "Full memory rebuild completed" : "Memory rebuilt"
      );
    } catch (rebuildError) {
      toast.error(
        rebuildError instanceof Error
          ? rebuildError.message
          : "Failed to rebuild lead memory"
      );
    } finally {
      setMemoryRebuildingMode(null);
    }
  }

  const extractedMetadataEntries = lead.metadata
    ? Object.entries(lead.metadata).filter(([key]) => key !== "realEstateProfile")
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <Link
          href="/dashboard/leads"
          className="mt-1 rounded-lg p-1.5 hover:bg-accent"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>

        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">
              {lead.name || lead.whatsappName || "Unknown Lead"}
            </h1>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                statusColors[lead.status] || "bg-gray-100 text-gray-500"
              }`}
            >
              {lead.status.replaceAll("_", " ")}
            </span>
            {primaryConversation ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                  primaryConversation.isAiEnabled
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-orange-100 text-orange-700"
                }`}
              >
                {primaryConversation.isAiEnabled ? (
                  <>
                    <Bot className="h-3.5 w-3.5" />
                    AI Active
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Human Mode
                  </>
                )}
              </span>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Phone className="h-3.5 w-3.5" />
              {lead.whatsappPhone}
            </div>
            {lead.email ? (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                {lead.email}
              </div>
            ) : null}
            {lead.company ? (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" />
                {lead.company}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-yellow-500" />
            <span
              className={`text-2xl font-bold ${
                lead.score >= 70
                  ? "text-green-600"
                  : lead.score >= 40
                    ? "text-yellow-600"
                    : "text-red-600"
              }`}
            >
              {lead.score}
            </span>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={() => void fetchLead({ background: true })}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              {refreshing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh
            </button>
            <button
              onClick={() => void syncToCrm()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              {syncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Shield className="h-3.5 w-3.5" />
              )}
              Sync to CRM
            </button>
            <button
              onClick={() => void markLeadQualified()}
              disabled={statusSaving || lead.status === "QUALIFIED"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {statusSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              Mark qualified
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {error}
        </div>
      ) : null}

      <LeadProfileSummary metadata={lead.metadata} score={lead.score} />

      <LeadMemoryPanel
        memory={lead.memoryView}
        onRebuild={(mode) => void rebuildLeadMemory(mode)}
        rebuildingMode={memoryRebuildingMode}
      />

      <div className="grid gap-3 md:grid-cols-4">
        <StatCard
          label="Conversations"
          value={String(lead.conversations.length)}
          detail="Inbox threads for this lead."
        />
        <StatCard
          label="Bookings"
          value={String(lead.bookings.length)}
          detail="Scheduled meetings and appointments."
        />
        <StatCard
          label="AI Calls"
          value={String(lead.callLogs.length)}
          detail="Voice outreach history."
        />
        <StatCard
          label="Sequences"
          value={String(lead.sequenceEnrollments.length)}
          detail="Automation flows this lead entered."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-semibold">Conversation Ownership</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Use human handoff to take control of the live thread, then
                  reply manually from the inbox.
                </p>
              </div>

              {primaryConversation ? (
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/dashboard/conversations/${primaryConversation.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Open Inbox Thread
                  </Link>
                  <button
                    onClick={() => void toggleHandoff()}
                    disabled={handoffSaving}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                      primaryConversation.isAiEnabled
                        ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                        : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                    }`}
                  >
                    {handoffSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : primaryConversation.isAiEnabled ? (
                      <UserCheck className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                    {primaryConversation.isAiEnabled
                      ? "Human handoff"
                      : "Re-enable AI"}
                  </button>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">
                  No active conversation yet
                </span>
              )}
            </div>

            {primaryConversation ? (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  primaryConversation.isAiEnabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-orange-200 bg-orange-50 text-orange-800"
                }`}
              >
                {primaryConversation.isAiEnabled
                  ? "AI is currently answering this lead. Switch to Human Mode when your team wants to reply manually."
                  : "Human Mode is active for this lead. Your team can answer from the inbox thread now."}
              </div>
            ) : null}
          </div>

          <div className="flex gap-4 border-b">
            {[
              { id: "conversation", label: "Conversation", icon: MessageSquare },
              { id: "bookings", label: "Bookings", icon: Calendar },
              { id: "calls", label: "AI Calls", icon: PhoneCall },
              { id: "sequences", label: "Sequences", icon: GitBranch },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "conversation" ? (
            <div className="max-h-[600px] overflow-y-auto rounded-xl border bg-card">
              {!primaryConversation || primaryConversation.messages.length === 0 ? (
                <p className="p-8 text-center text-muted-foreground">
                  No messages yet
                </p>
              ) : (
                <div className="space-y-3 p-4">
                  {primaryConversation.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.role === "USER"
                          ? "justify-start"
                          : "justify-end"
                      }`}
                    >
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                          message.role === "USER"
                            ? "rounded-bl-md bg-muted"
                            : "rounded-br-md bg-primary text-primary-foreground"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        <p
                          className={`mt-1 text-[10px] ${
                            message.role === "USER"
                              ? "text-muted-foreground"
                              : "text-primary-foreground/70"
                          }`}
                        >
                          {new Date(message.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {activeTab === "bookings" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Bookings</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    App-owned booking records for this lead.
                  </p>
                </div>
                <Link
                  href={`/dashboard/bookings?leadId=${lead.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Create booking
                </Link>
              </div>
              {lead.bookings.length === 0 ? (
                <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                  No bookings yet
                </p>
              ) : (
                lead.bookings.map((booking) => {
                  const calendarState = describeBookingCalendarState(booking);
                  return (
                  <div key={booking.id} className="rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h3 className="font-medium">{booking.title}</h3>
                      <Link
                        href={`/dashboard/bookings?leadId=${lead.id}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                      >
                        Manage
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(booking.startTime).toLocaleDateString()}{" "}
                      {new Date(booking.startTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      -{" "}
                      {new Date(booking.endTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-green-100 px-2 py-1 font-medium text-green-700">
                        {booking.status.replaceAll("_", " ")}
                      </span>
                      <span className={calendarState.className}>
                        {calendarState.label}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                        Source {booking.source}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                        Owner {booking.consultant?.name || "Unassigned"}
                      </span>
                    </div>
                    {calendarState.message ? (
                      <p className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs text-muted-foreground">
                        {calendarState.message}
                      </p>
                    ) : null}
                    {booking.meetingLink && booking.status === "CONFIRMED" ? (
                      <a
                        href={booking.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        Join meeting
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                  );
                })
              )}
            </div>
          ) : null}

          {activeTab === "calls" ? (
            <div className="space-y-3">
              {lead.callLogs.length === 0 ? (
                <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                  No AI calls made yet
                </p>
              ) : (
                lead.callLogs.map((call) => (
                  <div key={call.id} className="rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="font-medium text-sm">
                          AI Call - {call.status.replaceAll("_", " ")}
                        </span>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Started {new Date(call.createdAt).toLocaleString()}
                          {call.endedAt
                            ? ` - Ended ${new Date(call.endedAt).toLocaleString()}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
                        {call.duration ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
                            <Clock className="h-3 w-3" />
                            {formatDuration(call.duration)}
                          </span>
                        ) : null}
                        <span className="rounded-full bg-muted px-2 py-1 font-mono">
                          {call.providerCallId}
                        </span>
                      </div>
                    </div>
                    {call.outcome ? (
                      <span className="mt-2 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                        {call.outcome}
                      </span>
                    ) : null}
                    {call.summary ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {call.summary}
                      </p>
                    ) : null}
                    {call.recordingUrl ? (
                      <div className="mt-3 rounded-lg border bg-background p-3">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            <Headphones className="h-3.5 w-3.5" />
                            Recording
                          </span>
                          <a
                            href={call.recordingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            Open
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <audio
                          controls
                          preload="none"
                          src={call.recordingUrl}
                          className="w-full"
                        />
                      </div>
                    ) : null}
                    {call.transcript ? (
                      <details className="mt-3 rounded-lg border bg-background p-3">
                        <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
                          <FileText className="h-3.5 w-3.5" />
                          Transcript
                        </summary>
                        <div className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap text-sm text-muted-foreground">
                          {call.transcript}
                        </div>
                      </details>
                    ) : !call.recordingUrl &&
                      (call.status === "COMPLETED" ||
                        call.status === "NO_ANSWER") ? (
                      <p className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                        Vapi has not sent a recording or transcript for this call yet.
                      </p>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}

          {activeTab === "sequences" ? (
            <div className="space-y-3">
              {lead.sequenceEnrollments.length === 0 ? (
                <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
                  Not enrolled in any sequences
                </p>
              ) : (
                lead.sequenceEnrollments.map((enrollment) => (
                  <div
                    key={enrollment.id}
                    className="flex items-center justify-between rounded-xl border bg-card p-4"
                  >
                    <div>
                      <Link
                        href={`/dashboard/sequences/${enrollment.sequence.id}`}
                        className="text-sm font-medium hover:text-primary"
                      >
                        {enrollment.sequence.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Started{" "}
                        {new Date(enrollment.startedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        enrollment.status === "ACTIVE"
                          ? "bg-green-100 text-green-700"
                          : enrollment.status === "COMPLETED"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {enrollment.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">Assigned Consultant</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The WhatsApp and voice agents use this person when explaining the
              human callback path.
            </p>

            <div className="mt-4 space-y-3">
              <select
                value={lead.assignedConsultant?.id || ""}
                onChange={(event) => void assignConsultant(event.target.value)}
                disabled={assignmentSaving}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
              >
                <option value="">Unassigned</option>
                {consultants.map((consultant) => (
                  <option key={consultant.id} value={consultant.id}>
                    {consultant.name}
                    {consultant.title ? ` - ${consultant.title}` : ""}
                  </option>
                ))}
              </select>

              {assignmentSaving ? (
                <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving assignment
                </div>
              ) : lead.assignedConsultant ? (
                <div className="rounded-xl border bg-background p-3 text-sm">
                  <p className="font-medium">{lead.assignedConsultant.name}</p>
                  {lead.assignedConsultant.title ? (
                    <p className="text-muted-foreground">
                      {lead.assignedConsultant.title}
                    </p>
                  ) : null}
                  {lead.assignedConsultant.phone ? (
                    <p className="mt-2 text-muted-foreground">
                      {lead.assignedConsultant.phone}
                    </p>
                  ) : null}
                  {lead.assignedConsultant.email ? (
                    <p className="text-muted-foreground">
                      {lead.assignedConsultant.email}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">
                  No consultant is assigned yet.
                </p>
              )}
              <RoutingHistory events={lead.timelineEvents || []} />
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">Lead Snapshot</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Created</span>
                <span>{new Date(lead.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Score</span>
                <span className="font-medium">{lead.score}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Phone</span>
                <span>{lead.whatsappPhone}</span>
              </div>
              {lead.email ? (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">Email</span>
                  <span className="truncate">{lead.email}</span>
                </div>
              ) : null}
              {lead.company ? (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">Company</span>
                  <span>{lead.company}</span>
                </div>
              ) : null}
            </div>
          </div>

          {extractedMetadataEntries.length > 0 ? (
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="font-semibold">Other Extracted Details</h2>
              <div className="mt-4 space-y-2 text-sm">
                {extractedMetadataEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-start justify-between gap-4"
                  >
                    <span className="capitalize text-muted-foreground">
                      {key.replaceAll("_", " ")}
                    </span>
                    <span className="max-w-[60%] text-right">
                      {typeof value === "string"
                        ? value
                        : JSON.stringify(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {primaryConversation ? (
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="font-semibold">Inbox Control</h2>
              <div className="mt-4 space-y-3">
                <div
                  className={`rounded-xl border px-4 py-3 text-sm ${
                    primaryConversation.isAiEnabled
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-orange-200 bg-orange-50 text-orange-800"
                  }`}
                >
                  {primaryConversation.isAiEnabled
                    ? "AI owns this thread right now."
                    : "Human Mode is active for this thread."}
                </div>
                <Link
                  href={`/dashboard/conversations/${primaryConversation.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
                >
                  <MessageSquare className="h-4 w-4" />
                  Open Inbox Thread
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function RoutingHistory({
  events,
}: {
  events: LeadDetail["timelineEvents"];
}) {
  const routingEvents = events.filter(
    (event) =>
      event.source === "CONSULTANT_ASSIGNMENT" ||
      event.source === "CONSULTANT_HANDOFF" ||
      event.type === "HANDOFF_CHANGED"
  );

  if (routingEvents.length === 0) {
    return (
      <p className="rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">
        No routing history has been recorded yet.
      </p>
    );
  }

  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Routing history
      </p>
      <div className="mt-3 space-y-3">
        {routingEvents.slice(0, 4).map((event) => {
          const details = event.details || {};
          const reason = readDetail(details.reason) || readDetail(details.action);
          const policy = readRoutingPolicy(details);
          return (
            <div key={event.id} className="text-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{event.summary}</p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(event.occurredAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {[reason ? `Reason: ${reason}` : "", policy ? `Policy: ${policy}` : ""]
                  .filter(Boolean)
                  .join(" / ") || "No extra routing details"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function readRoutingPolicy(details: Record<string, unknown>) {
  const routing = details.routing;
  if (!routing || typeof routing !== "object" || Array.isArray(routing)) {
    return "";
  }
  const policy = (routing as Record<string, unknown>).policy;
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) {
    return "";
  }
  return readDetail((policy as Record<string, unknown>).name);
}

function readDetail(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function describeBookingCalendarState(booking: LeadDetail["bookings"][number]) {
  const metadata = booking.metadata || {};
  const syncStatus =
    typeof metadata.calendarSyncStatus === "string"
      ? metadata.calendarSyncStatus
      : booking.calendarEventId
        ? "SYNCED"
        : "LOCAL_ONLY";
  const provider =
    typeof metadata.calendarProvider === "string"
      ? metadata.calendarProvider
      : booking.calendarEventId
        ? "UNKNOWN"
        : "LOCAL";
  const message =
    typeof metadata.calendarSyncMessage === "string"
      ? metadata.calendarSyncMessage
      : null;

  if (syncStatus.startsWith("FAILED")) {
    return {
      label: "Calendar sync failed",
      message,
      className:
        "rounded-full bg-amber-100 px-2 py-1 font-medium text-amber-800",
    };
  }

  if (syncStatus === "SYNCED_WITH_OLD_EVENT_CANCEL_FAILED") {
    return {
      label: "Calendar needs review",
      message,
      className:
        "rounded-full bg-amber-100 px-2 py-1 font-medium text-amber-800",
    };
  }

  if (!booking.calendarEventId) {
    return {
      label: "Local only",
      message:
        message || "Local booking only. No external calendar event was created.",
      className:
        "rounded-full bg-slate-100 px-2 py-1 font-medium text-slate-700",
    };
  }

  return {
    label: `${provider} calendar`,
    message,
    className: "rounded-full bg-cyan-100 px-2 py-1 font-medium text-cyan-700",
  };
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}
