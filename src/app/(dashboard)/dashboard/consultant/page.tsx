"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Phone,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";

type ConsultantLead = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string;
  status: string;
  score: number;
  updatedAt: string;
  bookings: Array<{
    id: string;
    title: string;
    startTime: string;
    status: string;
    source: string;
    calendarEventId: string | null;
    metadata: Record<string, unknown> | null;
  }>;
  callLogs: Array<{
    id: string;
    status: string;
    outcome: string | null;
    summary: string | null;
    createdAt: string;
  }>;
  conversations: Array<{
    id: string;
    messages: Array<{
      content: string;
      createdAt: string;
    }>;
  }>;
  automationState: {
    status: string;
    handoffReason: string | null;
    nextActionAt: string | null;
    metadata: Record<string, unknown> | null;
    updatedAt: string;
  } | null;
  qualificationIntelligence: QualificationIntelligence;
};

type RealEstateDataPointKey =
  | "budget"
  | "timeline"
  | "location"
  | "propertyType"
  | "purpose"
  | "loanApproval";

type QualificationIntelligence = {
  message: string | null;
  intent: string | null;
  summary: string | null;
  dataPoints: Record<RealEstateDataPointKey, string | null>;
  missingDataPoints: RealEstateDataPointKey[];
  askedFor: RealEstateDataPointKey[];
  consultantNextBestAction: string | null;
  shouldTriggerCall: boolean | null;
  updatedAt: string | null;
};

type ConsultantPayload = {
  consultant: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    title: string | null;
    assignedLeads: ConsultantLead[];
    bookings: Array<{
      id: string;
      title: string;
      startTime: string;
      endTime: string;
      status: string;
      source: string;
      calendarEventId: string | null;
      metadata: Record<string, unknown> | null;
      lead: {
        id: string;
        name: string | null;
        whatsappName: string | null;
        whatsappPhone: string;
      };
    }>;
    performance: {
      assignedLeads: number;
      activeLeads: number;
      handoffsReceived: number;
      handoffsAccepted: number;
      handoffsResolved: number;
      averageTimeToFirstActionMinutes: number | null;
      bookingsCreated: number;
      completedBookings: number;
      noShowBookings: number;
      convertedLeads: number;
      conversionRate: number;
      missedOrOverdueLeads: number;
    } | null;
    routingLoad: {
      activeLeadCount: number;
      openHandoffCount: number;
      overdueHandoffCount: number;
      staleActiveLeadCount: number;
      assignedTodayCount: number;
      upcomingBookingCount: number;
      capacityState: string;
    } | null;
  } | null;
  unassignedHandoffs: ConsultantLead[];
  routingPolicy: {
    handoffSlaHours: number;
  };
  role: string;
};

const dataPointLabels: Record<RealEstateDataPointKey, string> = {
  budget: "Budget",
  timeline: "Timeline",
  location: "Location",
  propertyType: "Property",
  purpose: "Purpose",
  loanApproval: "Loan",
};

const dataPointOrder: RealEstateDataPointKey[] = [
  "budget",
  "timeline",
  "location",
  "propertyType",
  "purpose",
  "loanApproval",
];

const statusClass: Record<string, string> = {
  NEW: "bg-slate-100 text-slate-700",
  QUALIFYING: "bg-cyan-100 text-cyan-700",
  INTERESTED: "bg-amber-100 text-amber-800",
  QUALIFIED: "bg-emerald-100 text-emerald-700",
  BOOKED: "bg-violet-100 text-violet-700",
  CONVERTED: "bg-emerald-100 text-emerald-800",
  NOT_INTERESTED: "bg-slate-100 text-slate-500",
  LOST: "bg-rose-100 text-rose-700",
};

export default function ConsultantDeskPage() {
  const [payload, setPayload] = useState<ConsultantPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingLeadId, setSavingLeadId] = useState<string | null>(null);
  const [handoffActionLeadId, setHandoffActionLeadId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadDesk = useCallback(async ({ background = false } = {}) => {
    if (background) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const response = await fetch("/api/consultants/me", { cache: "no-store" });
      const data = await readJsonResponse<ConsultantPayload>(
        response,
        "Failed to load consultant desk"
      );
      setPayload(data);
    } catch (loadError) {
      setPayload(null);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load consultant desk"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDesk();
  }, [loadDesk]);

  async function markQualified(leadId: string) {
    setSavingLeadId(leadId);
    try {
      const response = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "QUALIFIED" }),
      });
      await readJsonResponse(response, "Failed to mark lead qualified");
      toast.success("Lead marked qualified");
      await loadDesk({ background: true });
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Failed to mark lead qualified"
      );
    } finally {
      setSavingLeadId(null);
    }
  }

  async function updateHandoff(leadId: string, action: "claim" | "accept" | "resolve") {
    setHandoffActionLeadId(leadId);
    try {
      const response = await fetch(`/api/consultants/handoffs/${leadId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await readJsonResponse(response, "Failed to update handoff");
      toast.success(
        action === "resolve"
          ? "Handoff resolved"
          : action === "accept"
            ? "Handoff accepted"
            : "Handoff claimed"
      );
      await loadDesk({ background: true });
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Failed to update handoff"
      );
    } finally {
      setHandoffActionLeadId(null);
    }
  }

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-card" />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <p className="font-medium">Consultant desk could not be loaded</p>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  const consultant = payload?.consultant;
  const unassignedHandoffs = payload?.unassignedHandoffs || [];

  if (!consultant) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">My Leads</h1>
          <p className="text-sm text-muted-foreground">
            A consultant profile must be linked to your user or email before
            assigned leads appear here.
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-8 text-center">
          <UserCheck className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="font-medium">No consultant profile linked</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ask a workspace admin to create a consultant profile and link it to
            your user account or email.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Leads</h1>
          <p className="text-sm text-muted-foreground">
            {consultant.name}
            {consultant.title ? ` - ${consultant.title}` : ""}
          </p>
        </div>
        <button
          onClick={() => void loadDesk({ background: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Refresh
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <StatCard
          label="Active leads"
          value={consultant.performance?.activeLeads ?? consultant.assignedLeads.length}
        />
        <StatCard
          label="Open handoffs"
          value={consultant.routingLoad?.openHandoffCount ?? 0}
        />
        <StatCard
          label="Bookings"
          value={consultant.performance?.bookingsCreated ?? consultant.bookings.length}
        />
        <StatCard
          label="Conversion"
          value={`${consultant.performance?.conversionRate ?? 0}%`}
        />
      </div>

      <div className="rounded-xl border bg-card p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Handoff SLA</p>
            <p className="text-muted-foreground">
              Respond within {payload?.routingPolicy.handoffSlaHours || 2} hours.
              Overdue or stale leads appear in your workload counters.
            </p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
            {consultant.performance?.missedOrOverdueLeads ?? 0} overdue
          </span>
        </div>
      </div>

      {unassignedHandoffs.length > 0 ? (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <h2 className="font-semibold">Unassigned Handoff Alerts</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                These leads asked for or require human attention but have no
                consultant assigned yet.
              </p>
            </div>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
              {unassignedHandoffs.length} open
            </span>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {unassignedHandoffs.slice(0, 6).map((lead) => (
              <HandoffAlert
                key={lead.id}
                lead={lead}
                saving={handoffActionLeadId === lead.id}
                onClaim={() => void updateHandoff(lead.id, "claim")}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Assigned Lead Queue</h2>
          <span className="text-xs text-muted-foreground">
            Mark leads qualified after a real consultant conversation.
          </span>
        </div>

        {consultant.assignedLeads.length === 0 ? (
          <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
            No assigned leads yet
          </div>
        ) : (
          <div className="space-y-3">
            {consultant.assignedLeads.map((lead) => {
              const latestConversation = lead.conversations[0] || null;
              const latestMessage = latestConversation?.messages[0] || null;
              const latestCall = lead.callLogs[0] || null;

              return (
                <div key={lead.id} className="rounded-2xl border bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dashboard/leads/${lead.id}`}
                          className="font-semibold hover:text-primary"
                        >
                          {lead.name || lead.whatsappName || lead.whatsappPhone}
                        </Link>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            statusClass[lead.status] || statusClass.NEW
                          }`}
                        >
                          {lead.status.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                          Score {lead.score}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" />
                          {lead.whatsappPhone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Updated {new Date(lead.updatedAt).toLocaleString()}
                        </span>
                        {lead.automationState?.status === "HANDOFF_REQUIRED" ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Handoff required
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {lead.automationState?.status === "HANDOFF_REQUIRED" ? (
                        <button
                          onClick={() =>
                            void updateHandoff(
                              lead.id,
                              isHandoffAccepted(lead.automationState)
                                ? "resolve"
                                : "accept"
                            )
                          }
                          disabled={handoffActionLeadId === lead.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {handoffActionLeadId === lead.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                          {isHandoffAccepted(lead.automationState)
                            ? "Resolve handoff"
                            : "Accept handoff"}
                        </button>
                      ) : null}
                      <button
                        onClick={() => void markQualified(lead.id)}
                        disabled={
                          savingLeadId === lead.id || lead.status === "QUALIFIED"
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingLeadId === lead.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Mark qualified
                      </button>
                    </div>
                  </div>

                  <PriyaBrief
                    intelligence={lead.qualificationIntelligence}
                    automationState={lead.automationState}
                  />

                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <MiniPanel
                      icon={MessageSquare}
                      label="Latest WhatsApp"
                      value={latestMessage?.content || "No message yet"}
                    />
                    <MiniPanel
                      icon={Phone}
                      label="Latest AI Call"
                      value={
                        latestCall
                          ? `${latestCall.status}${latestCall.outcome ? ` - ${latestCall.outcome}` : ""}`
                          : "No call yet"
                      }
                    />
                    <MiniPanel
                      icon={CalendarCheck}
                      label="Next booking"
                      value={
                        formatConsultantBookingValue(lead.bookings)
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function HandoffAlert({
  lead,
  saving,
  onClaim,
}: {
  lead: ConsultantLead;
  saving: boolean;
  onClaim: () => void;
}) {
  const intelligence = lead.qualificationIntelligence;
  const leadName = lead.name || lead.whatsappName || lead.whatsappPhone;
  const nextAction =
    intelligence.consultantNextBestAction ||
    intelligence.summary ||
    "Open the lead and assign a consultant.";

  return (
    <div className="rounded-xl border border-amber-500/30 bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href={`/dashboard/leads/${lead.id}`}
            className="font-medium hover:text-amber-700 dark:hover:text-amber-300"
          >
            {leadName}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {lead.automationState?.handoffReason || "HANDOFF_REQUIRED"}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
          Score {lead.score}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 text-sm">{nextAction}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={onClaim}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserCheck className="h-4 w-4" />
          )}
          Claim handoff
        </button>
        <Link
          href={`/dashboard/leads/${lead.id}`}
          className="inline-flex items-center rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
        >
          Open lead
        </Link>
      </div>
    </div>
  );
}

function PriyaBrief({
  intelligence,
  automationState,
}: {
  intelligence: QualificationIntelligence;
  automationState: ConsultantLead["automationState"];
}) {
  const knownDataPoints = dataPointOrder.filter(
    (key) => intelligence.dataPoints[key]
  );
  const hasBrief =
    Boolean(intelligence.summary) ||
    Boolean(intelligence.consultantNextBestAction) ||
    knownDataPoints.length > 0 ||
    intelligence.missingDataPoints.length > 0 ||
    intelligence.askedFor.length > 0 ||
    Boolean(automationState?.handoffReason);

  if (!hasBrief) {
    return null;
  }

  return (
    <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-700 dark:text-cyan-300">
            Priya Brief
          </p>
          <p className="mt-1 text-sm text-foreground">
            {intelligence.summary || "No qualification summary yet."}
          </p>
        </div>
        {intelligence.intent ? (
          <span className="rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground">
            {intelligence.intent.replaceAll("_", " ")}
          </span>
        ) : null}
      </div>

      {knownDataPoints.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {knownDataPoints.map((key) => (
            <span
              key={key}
              className="rounded-full bg-background px-2.5 py-1 text-xs text-foreground"
            >
              <span className="font-medium">{dataPointLabels[key]}:</span>{" "}
              {intelligence.dataPoints[key]}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <BriefField
          label="Missing"
          value={formatDataPointList(intelligence.missingDataPoints)}
        />
        <BriefField
          label="Asked by Priya"
          value={formatDataPointList(intelligence.askedFor)}
        />
        <BriefField
          label="Next best action"
          value={
            intelligence.consultantNextBestAction ||
            automationState?.handoffReason ||
            "Review lead before next contact."
          }
        />
      </div>
    </div>
  );
}

function BriefField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
        {label}
      </p>
      <p className="mt-1 text-sm text-foreground">{value}</p>
    </div>
  );
}

function formatConsultantBookingValue(bookings: ConsultantLead["bookings"]) {
  const nextBooking = bookings.find(
    (booking) =>
      booking.status === "CONFIRMED" &&
      new Date(booking.startTime).getTime() >= Date.now()
  );
  if (!nextBooking) {
    return "No active booking";
  }

  const metadata = nextBooking.metadata || {};
  const syncStatus =
    typeof metadata.calendarSyncStatus === "string"
      ? metadata.calendarSyncStatus
      : nextBooking.calendarEventId
        ? "SYNCED"
        : "LOCAL_ONLY";
  const mode = nextBooking.calendarEventId
    ? typeof metadata.calendarProvider === "string"
      ? `${metadata.calendarProvider} calendar`
      : "External calendar"
    : "Local only";
  const syncWarning = syncStatus.startsWith("FAILED")
    ? " - calendar sync failed"
    : syncStatus === "SYNCED_WITH_OLD_EVENT_CANCEL_FAILED"
      ? " - calendar needs review"
      : "";

  return `${nextBooking.title} - ${new Date(
    nextBooking.startTime
  ).toLocaleString()} - ${mode}${syncWarning}`;
}

function formatDataPointList(keys: RealEstateDataPointKey[]) {
  return keys.length > 0
    ? keys.map((key) => dataPointLabels[key]).join(", ")
    : "None";
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function isHandoffAccepted(
  automationState: ConsultantLead["automationState"]
) {
  const metadata = automationState?.metadata;
  const handoff =
    metadata && typeof metadata === "object" && !Array.isArray(metadata)
      ? (metadata.handoff as Record<string, unknown> | undefined)
      : undefined;
  return handoff?.status === "ACCEPTED";
}

function MiniPanel({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MessageSquare;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1 line-clamp-2 text-sm">{value}</p>
    </div>
  );
}
