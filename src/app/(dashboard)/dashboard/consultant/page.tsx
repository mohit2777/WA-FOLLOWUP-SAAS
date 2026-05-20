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
      lead: {
        id: string;
        name: string | null;
        whatsappName: string | null;
        whatsappPhone: string;
      };
    }>;
  } | null;
  role: string;
};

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
            {consultant.title ? ` · ${consultant.title}` : ""}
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

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard label="Assigned leads" value={consultant.assignedLeads.length} />
        <StatCard label="Upcoming bookings" value={consultant.bookings.length} />
        <StatCard
          label="Qualified"
          value={
            consultant.assignedLeads.filter((lead) => lead.status === "QUALIFIED")
              .length
          }
        />
      </div>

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
                      </div>
                    </div>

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
                          ? `${latestCall.status}${latestCall.outcome ? ` · ${latestCall.outcome}` : ""}`
                          : "No call yet"
                      }
                    />
                    <MiniPanel
                      icon={CalendarCheck}
                      label="Next booking"
                      value={
                        lead.bookings[0]
                          ? `${lead.bookings[0].title} · ${new Date(
                              lead.bookings[0].startTime
                            ).toLocaleString()}`
                          : "No booking"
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

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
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
