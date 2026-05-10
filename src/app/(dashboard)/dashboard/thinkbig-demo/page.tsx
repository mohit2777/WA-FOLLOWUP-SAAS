"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  Headphones,
  IndianRupee,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";

import { readJsonResponse } from "@/lib/http";
import { cn } from "@/lib/utils";

type DemoLead = {
  id: string;
  phone: string | null;
  name: string | null;
  intent: string | null;
  property_type: string | null;
  location_pref: string | null;
  budget: string | null;
  timeline: string | null;
  conversation_stage: number | null;
  lead_quality: string | null;
  handoff_ready: boolean | null;
  meeting_booked: boolean | null;
  site_visit_date: string | null;
  site_visit_status: string | null;
  assigned_agent: string | null;
  lead_summary: string | null;
  crm_notes: string | null;
  next_action: string | null;
  last_interaction_at: string | null;
  last_interaction_channel: string | null;
  call_outcome: string | null;
  call_summary: string | null;
  recording_url: string | null;
  conversion_status: string | null;
  deal_stage: string | null;
  revenue_amount: number | null;
  revenue_currency: string | null;
  nurture_status: string | null;
  nurture_step: number | null;
  message_count: number | null;
  call_event_count: number | null;
};

type DemoResponse = {
  generatedAt: string;
  metrics: {
    totalLeads: number;
    hotLeads: number;
    bookedVisits: number;
    nurtureActive: number;
    consultantQueue: number;
    totalRevenue: number;
    currency: string;
  };
  leads: DemoLead[];
};

const qualityStyles: Record<string, string> = {
  hot: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warm: "border-amber-200 bg-amber-50 text-amber-700",
  cold: "border-slate-200 bg-slate-50 text-slate-500",
  unknown: "border-slate-200 bg-slate-50 text-slate-600",
};

export default function ThinkBigDemoPage() {
  const [data, setData] = useState<DemoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/thinkbig-demo", { cache: "no-store" });
      setData(await readJsonResponse<DemoResponse>(response, "Failed to load ThinkBig demo"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load demo");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const priorityLeads = useMemo(() => {
    const leads = data?.leads || [];
    return [...leads].sort((a, b) => {
      const aScore = scoreLead(a);
      const bScore = scoreLead(b);
      return bScore - aScore;
    });
  }, [data]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-lg border bg-card" />;
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <DemoHeader refreshing={refreshing} onRefresh={() => void load(true)} />
        <div className="rounded-lg border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">ThinkBig demo data could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DemoHeader refreshing={refreshing} onRefresh={() => void load(true)} />

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Metric label="Total leads" value={data.metrics.totalLeads} icon={Users} />
        <Metric label="Hot leads" value={data.metrics.hotLeads} icon={UserCheck} tone="good" />
        <Metric label="Site visits" value={data.metrics.bookedVisits} icon={CalendarCheck} tone="info" />
        <Metric label="Nurture queue" value={data.metrics.nurtureActive} icon={MessageSquare} tone="warning" />
        <Metric
          label="Revenue tracked"
          value={formatMoney(data.metrics.totalRevenue, data.metrics.currency)}
          icon={IndianRupee}
          tone="good"
        />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-lg border bg-card">
          <div className="border-b p-4">
            <h2 className="font-semibold">Owner Pipeline</h2>
            <p className="text-sm text-muted-foreground">
              WhatsApp, AI calls, site visits, and nurture in one view.
            </p>
          </div>
          <div className="divide-y">
            {priorityLeads.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Leads will appear here after WhatsApp or AI call activity.
              </div>
            ) : (
              priorityLeads.slice(0, 18).map((lead) => <LeadRow key={lead.id} lead={lead} />)
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Panel title="Consultant Queue" helper="Leads ready for human attention">
            {priorityLeads.filter((lead) => lead.handoff_ready && !lead.meeting_booked).slice(0, 6).map((lead) => (
              <MiniLead key={lead.id} lead={lead} />
            ))}
          </Panel>

          <Panel title="Upcoming Visits" helper="Booked or confirmed property visits">
            {priorityLeads.filter((lead) => lead.meeting_booked || lead.site_visit_status === "confirmed").slice(0, 6).map((lead) => (
              <MiniLead key={lead.id} lead={lead} showVisit />
            ))}
          </Panel>
        </div>
      </section>
    </div>
  );
}

function DemoHeader({
  refreshing,
  onRefresh,
}: {
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <header className="flex flex-col gap-3 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          ThinkBig Property Management
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Real Estate AI Control Room</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Demo view for owners: lead qualification, WhatsApp follow-up, AI calls, visits, recordings, and revenue.
        </p>
      </div>
      <button
        onClick={onRefresh}
        disabled={refreshing}
        className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-60"
      >
        <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        Refresh
      </button>
    </header>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  icon: typeof Users;
  tone?: "neutral" | "good" | "info" | "warning";
}) {
  const toneClass = {
    neutral: "text-foreground",
    good: "text-emerald-700",
    info: "text-sky-700",
    warning: "text-amber-700",
  }[tone];

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className={cn("mt-3 text-2xl font-semibold", toneClass)}>{value}</div>
    </div>
  );
}

function LeadRow({ lead }: { lead: DemoLead }) {
  const quality = lead.lead_quality || "unknown";
  return (
    <article className="grid gap-4 p-4 lg:grid-cols-[0.9fr_1.3fr_0.8fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{lead.name || "Unknown lead"}</h3>
          <span className={cn("rounded-full border px-2 py-0.5 text-xs", qualityStyles[quality] || qualityStyles.unknown)}>
            {quality}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{lead.phone}</p>
        <p className="mt-2 text-sm">
          {[lead.intent, lead.property_type, lead.location_pref].filter(Boolean).join(" / ") || "Qualification pending"}
        </p>
        <p className="text-sm text-muted-foreground">
          {[lead.budget, lead.timeline].filter(Boolean).join(" / ")}
        </p>
      </div>

      <div>
        <p className="line-clamp-3 text-sm">{lead.lead_summary || lead.crm_notes || "No summary yet."}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Next: {lead.next_action || "Continue qualification"}
        </p>
      </div>

      <div className="space-y-2 text-sm">
        <StatusLine icon={MessageSquare} label={`${lead.message_count || 0} messages`} />
        <StatusLine icon={PhoneCall} label={`${lead.call_event_count || 0} call events`} />
        <StatusLine icon={CalendarCheck} label={lead.site_visit_status || (lead.meeting_booked ? "visit booked" : "no visit")} />
        <StatusLine icon={Headphones} label={lead.assigned_agent || "agent unassigned"} />
        {lead.recording_url ? (
          <Link href={lead.recording_url} target="_blank" className="text-xs font-medium text-primary hover:underline">
            Open call recording
          </Link>
        ) : null}
      </div>
    </article>
  );
}

function StatusLine({ icon: Icon, label }: { icon: typeof MessageSquare; label: string }) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <Icon className="h-3.5 w-3.5" />
      <span>{label}</span>
    </div>
  );
}

function Panel({
  title,
  helper,
  children,
}: {
  title: string;
  helper: string;
  children: ReactNode;
}) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <section className="rounded-lg border bg-card">
      <div className="border-b p-4">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{helper}</p>
      </div>
      <div className="divide-y">
        {hasChildren ? children : <p className="p-4 text-sm text-muted-foreground">Nothing pending.</p>}
      </div>
    </section>
  );
}

function MiniLead({ lead, showVisit = false }: { lead: DemoLead; showVisit?: boolean }) {
  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{lead.name || lead.phone || "Unknown lead"}</p>
        <span className="rounded-full border px-2 py-0.5 text-xs">{lead.lead_quality || "unknown"}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {showVisit ? formatDate(lead.site_visit_date) : lead.next_action || "Consultant follow-up"}
      </p>
    </div>
  );
}

function scoreLead(lead: DemoLead) {
  let score = 0;
  if (lead.lead_quality === "hot") score += 40;
  if (lead.handoff_ready) score += 30;
  if (lead.meeting_booked) score += 25;
  if (lead.next_action) score += 10;
  score += Math.min(lead.conversation_stage || 0, 5);
  return score;
}

function formatMoney(value: number, currency: string) {
  if (!value) return "0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Date pending";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
