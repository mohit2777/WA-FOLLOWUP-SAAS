"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarCheck,
  CheckCircle2,
  GitBranch,
  MessageSquare,
  RefreshCw,
  ServerCog,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";

import { LiveActivityCard } from "@/components/dashboard/live-activity-card";
import { ReliabilityControlRoom } from "@/components/dashboard/reliability-control-room";
import { readJsonResponse } from "@/lib/http";
import { cn } from "@/lib/utils";

interface DashboardData {
  stats: {
    totalLeads: number;
    qualifiedLeads: number;
    bookedLeads: number;
    activeSequences: number;
    activeConsultants: number;
    openHandoffs: number;
    conversionRate: number;
  };
  operator: {
    isSuperAdmin: boolean;
    workspaceRole: string | null;
  };
  recentLeads: Array<{
    id: string;
    name: string | null;
    whatsappName: string | null;
    status: string;
    score: number;
    createdAt: string;
  }>;
  upcomingBookings: Array<{
    id: string;
    title: string;
    startTime: string;
    meetingLink: string | null;
    lead: { name: string | null; whatsappName: string | null };
  }>;
  statusDistribution: Array<{ status: string; count: number }>;
  system?: {
    generatedAt: string;
    queue: {
      pending: number;
      running: number;
      failed: number;
      deadLetter: number;
      staleLeases: number;
    };
    ai: {
      queued: number;
      running: number;
      failed: number;
      recentTechnicalFallbacks: number;
    };
    providerEvents: {
      pending: number;
      failed: number;
    };
    memory: {
      total: number;
      missing: number;
      stale: number;
      failures24h: number;
      latestFailure: {
        leadId: string;
        source: string | null;
        summary: string;
        occurredAt: string;
      } | null;
    };
    worker: {
      mode: "app_worker";
      status: "ready" | "not_ready";
      appWorkerConfigured: boolean;
      cronFallbackConfigured: boolean;
      lastDispatch: WorkerTimestamp | null;
      lastWorkerRun: WorkerTimestamp | null;
      lastRecoverySweep: WorkerTimestamp | null;
    };
  };
}

type WorkerTimestamp = {
  at: string;
  source: string | null;
  provider?: string | null;
  status?: string | null;
  jobId?: string;
  jobType?: string;
  reason?: string | null;
};

type Tone = "neutral" | "good" | "info" | "warning" | "danger";

const statusStyles: Record<string, string> = {
  NEW: "border-slate-200 bg-slate-50 text-slate-700",
  QUALIFYING: "border-sky-200 bg-sky-50 text-sky-700",
  QUALIFIED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  INTERESTED: "border-amber-200 bg-amber-50 text-amber-700",
  NOT_INTERESTED: "border-rose-200 bg-rose-50 text-rose-700",
  BOOKED: "border-violet-200 bg-violet-50 text-violet-700",
  CONVERTED: "border-teal-200 bg-teal-50 text-teal-700",
  LOST: "border-slate-200 bg-slate-50 text-slate-500",
};

const toneStyles: Record<Tone, string> = {
  neutral: "border-border bg-card text-foreground",
  good: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-800",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "initial") {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError("");
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      const result = await readJsonResponse<DashboardData>(
        response,
        "Failed to load dashboard"
      );
      setData(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load dashboard"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          isSuperAdmin={false}
          onRefresh={() => void loadDashboard("refresh")}
          refreshing={refreshing}
        />
        <div className="rounded-lg border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Dashboard data could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => void loadDashboard()}
            className="mt-4 inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const isSuperAdmin = data.operator.isSuperAdmin;
  const systemHealth =
    isSuperAdmin && data.system ? getSystemHealth(data.system) : null;
  const leadTotal = Math.max(1, data.stats.totalLeads);
  const qualifiedRate = Math.round((data.stats.qualifiedLeads / leadTotal) * 100);
  const bookedRate = data.stats.conversionRate;

  return (
    <div className="space-y-7">
      <PageHeader
        isSuperAdmin={isSuperAdmin}
        onRefresh={() => void loadDashboard("refresh")}
        refreshing={refreshing}
      />

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Lead intake"
          value={formatNumber(data.stats.totalLeads)}
          helper={`${qualifiedRate}% qualified`}
          icon={Users}
          href="/dashboard/leads"
        />
        {isSuperAdmin ? (
          <>
            <MetricTile
              label="Bookings"
              value={formatNumber(data.stats.bookedLeads)}
              helper={`${bookedRate}% lead-to-booked`}
              icon={CalendarCheck}
              href="/dashboard/bookings"
            />
            <MetricTile
              label="Follow-up rules"
              value={formatNumber(data.stats.activeSequences)}
              helper="Active automation paths"
              icon={GitBranch}
              href="/dashboard/sequences"
            />
            {systemHealth ? <SystemTile health={systemHealth} /> : null}
          </>
        ) : (
          <>
            <MetricTile
              label="Qualified leads"
              value={formatNumber(data.stats.qualifiedLeads)}
              helper="Ready for consultant focus"
              icon={UserCheck}
              href="/dashboard/leads?status=QUALIFIED"
            />
            <MetricTile
              label="Bookings"
              value={formatNumber(data.stats.bookedLeads)}
              helper={`${bookedRate}% lead-to-booked`}
              icon={CalendarCheck}
              href="/dashboard/bookings"
            />
            <MetricTile
              label="Consultants"
              value={formatNumber(data.stats.activeConsultants)}
              helper={`${formatNumber(data.stats.openHandoffs)} open handoffs`}
              icon={Users}
              href="/dashboard/consultants"
            />
          </>
        )}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <PipelinePanel
          totalLeads={data.stats.totalLeads}
          distribution={data.statusDistribution}
        />
        {isSuperAdmin && data.system ? (
          <SystemPanel system={data.system} />
        ) : (
          <AgencyFocusPanel
            activeConsultants={data.stats.activeConsultants}
            openHandoffs={data.stats.openHandoffs}
          />
        )}
      </section>

      {isSuperAdmin ? (
        <>
          <ReliabilityControlRoom />
          <LiveActivityCard />
        </>
      ) : null}

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <RecentLeadsPanel leads={data.recentLeads} />
        <BookingsPanel bookings={data.upcomingBookings} />
      </section>
    </div>
  );
}

function PageHeader({
  isSuperAdmin,
  onRefresh,
  refreshing,
}: {
  isSuperAdmin: boolean;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <header className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {isSuperAdmin ? "Workspace system" : "Agency operations"}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {isSuperAdmin ? "System Health" : "Overview"}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {isSuperAdmin
            ? "Leads, replies, jobs, traces, and bookings in one internal view."
            : "Leads, inbox, bookings, consultants, and content readiness in one working view."}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <QuickLink href="/dashboard/conversations" label="Inbox" icon={MessageSquare} />
        {isSuperAdmin ? (
          <QuickLink href="/dashboard/ai-traces" label="AI traces" icon={Bot} />
        ) : (
          <QuickLink href="/consultant" label="Consultant desk" icon={UserCheck} />
        )}
        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition hover:bg-accent disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          Refresh
        </button>
      </div>
    </header>
  );
}

function MetricTile({
  label,
  value,
  helper,
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper: string;
  href: string;
  icon: typeof Users;
}) {
  return (
    <Link
      href={href}
      className="group rounded-lg border bg-card p-4 transition hover:border-primary/40 hover:bg-accent/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
        </div>
        <span className="rounded-md border bg-background p-2 text-muted-foreground group-hover:text-primary">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{helper}</p>
    </Link>
  );
}

function SystemTile({ health }: { health: { tone: Tone; label: string; detail: string } }) {
  return (
    <Link
      href="#reliability-control-room"
      className={cn(
        "group rounded-lg border p-4 transition hover:border-primary/40",
        toneStyles[health.tone]
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm opacity-80">System state</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">
            {health.label}
          </p>
        </div>
        <span className="rounded-md border border-current/20 bg-white/55 p-2">
          {health.tone === "danger" ? (
            <ShieldAlert className="h-5 w-5" />
          ) : (
            <ServerCog className="h-5 w-5" />
          )}
        </span>
      </div>
      <p className="mt-3 text-sm opacity-80">{health.detail}</p>
    </Link>
  );
}

function PipelinePanel({
  totalLeads,
  distribution,
}: {
  totalLeads: number;
  distribution: Array<{ status: string; count: number }>;
}) {
  const total = distribution.reduce((sum, item) => sum + item.count, 0);
  const visibleTotal = Math.max(total, 1);

  return (
    <section className="rounded-lg border bg-card p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Pipeline</h2>
          <p className="text-sm text-muted-foreground">
            {formatNumber(totalLeads)} leads across active statuses.
          </p>
        </div>
        <Link
          href="/dashboard/leads"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary"
        >
          Open leads <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {distribution.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed p-8 text-center">
          <p className="font-medium">No lead movement yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            New WhatsApp leads will appear here after intake.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex h-3 overflow-hidden rounded-md bg-muted">
            {distribution.map((item) => {
              const width = Math.max((item.count / visibleTotal) * 100, 3);
              return (
                <div
                  key={item.status}
                  className={statusBarClass(item.status)}
                  style={{ width: `${width}%` }}
                  title={`${formatStatus(item.status)}: ${item.count}`}
                />
              );
            })}
          </div>
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {distribution.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <span className="text-sm text-muted-foreground">
                  {formatStatus(item.status)}
                </span>
                <span className="font-semibold">{formatNumber(item.count)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function SystemPanel({ system }: { system: DashboardData["system"] }) {
  if (!system) {
    return (
      <section className="rounded-lg border bg-card p-5">
        <h2 className="text-lg font-semibold">System</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          System counters are not available for this refresh.
        </p>
      </section>
    );
  }

  const rows = [
    {
      label: "AI running",
      value: system.ai.running,
      tone: system.ai.running > 0 ? "info" : "neutral",
    },
    {
      label: "AI failed",
      value: system.ai.failed,
      tone: system.ai.failed > 0 ? "warning" : "good",
    },
    {
      label: "Fallbacks 24h",
      value: system.ai.recentTechnicalFallbacks,
      tone: system.ai.recentTechnicalFallbacks > 0 ? "warning" : "good",
    },
    {
      label: "Memory missing",
      value: system.memory.missing,
      tone: system.memory.missing > 0 ? "warning" : "good",
    },
    {
      label: "Memory stale",
      value: system.memory.stale,
      tone: system.memory.stale > 0 ? "warning" : "good",
    },
    {
      label: "Memory failures 24h",
      value: system.memory.failures24h,
      tone: system.memory.failures24h > 0 ? "danger" : "good",
    },
  ] satisfies Array<{ label: string; value: number; tone: Tone }>;

  return (
    <section className="rounded-lg border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">System</h2>
          <p className="text-sm text-muted-foreground">
            Updated {formatClock(system.generatedAt)}
          </p>
        </div>
        <Link
          href="#reliability-control-room"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary"
        >
          Recover <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div
        className={cn(
          "mt-5 rounded-md border p-3",
          toneStyles[getWorkerTone(system.worker.status)]
        )}
      >
        <div className="flex items-start gap-3">
          <ServerCog className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">
              Worker mode: {formatWorkerMode(system.worker)}
            </p>
            <p className="text-xs opacity-80">
              Last dispatch: {formatWorkerTimestamp(system.worker.lastDispatch)}
            </p>
            <p className="text-xs opacity-80">
              Last worker run: {formatWorkerTimestamp(system.worker.lastWorkerRun)}
            </p>
            <p className="text-xs opacity-80">
              Last recovery sweep:{" "}
              {formatWorkerTimestamp(system.worker.lastRecoverySweep)}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className={cn("rounded-md border p-3", toneStyles[row.tone])}
          >
            <p className="text-xs opacity-75">{row.label}</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatNumber(row.value)}
            </p>
          </div>
        ))}
      </div>
      {system.memory.latestFailure ? (
        <Link
          href={`/dashboard/leads/${system.memory.latestFailure.leadId}`}
          className="mt-4 block rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 transition hover:bg-rose-100"
        >
          <span className="font-medium">Latest memory failure</span>
          <span className="mt-1 block text-rose-800">
            {system.memory.latestFailure.summary}
          </span>
          <span className="mt-1 block text-xs text-rose-700">
            {formatDateTime(system.memory.latestFailure.occurredAt)}
          </span>
        </Link>
      ) : null}
    </section>
  );
}

function AgencyFocusPanel({
  activeConsultants,
  openHandoffs,
}: {
  activeConsultants: number;
  openHandoffs: number;
}) {
  return (
    <section className="rounded-lg border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">Agency Focus</h2>
        <p className="text-sm text-muted-foreground">
          The admin surface stays on sales work: consultants, lead replies,
          project details, images, and bookings.
        </p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link href="/dashboard/consultants" className="rounded-md border p-3 hover:bg-accent/40">
          <p className="text-xs text-muted-foreground">Active consultants</p>
          <p className="mt-1 text-2xl font-semibold">{formatNumber(activeConsultants)}</p>
        </Link>
        <Link href="/dashboard/conversations" className="rounded-md border p-3 hover:bg-accent/40">
          <p className="text-xs text-muted-foreground">Open handoffs</p>
          <p className="mt-1 text-2xl font-semibold">{formatNumber(openHandoffs)}</p>
        </Link>
      </div>
      <div className="mt-5 grid gap-2">
        <QuickAction href="/dashboard/knowledge-base" label="Update project details" />
        <QuickAction href="/dashboard/assets" label="Manage project images" />
        <QuickAction href="/dashboard/consultants" label="Review consultant performance" />
      </div>
    </section>
  );
}

function QuickAction({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-md border px-3 py-2 text-sm font-medium transition hover:bg-accent/40"
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function getWorkerTone(
  status: NonNullable<DashboardData["system"]>["worker"]["status"]
): Tone {
  if (status === "ready") return "good";
  return "danger";
}

function formatWorkerMode(worker: NonNullable<DashboardData["system"]>["worker"]) {
  const mode = "App worker";
  if (worker.status === "ready") {
    return mode;
  }
  return `${mode}, not ready`;
}

function formatWorkerTimestamp(value: WorkerTimestamp | null) {
  if (!value) {
    return "not recorded yet";
  }

  const source = value.source ? ` via ${value.source}` : "";
  const status = value.status ? ` (${formatStatus(value.status)})` : "";
  return `${formatDateTime(value.at)}${source}${status}`;
}

function RecentLeadsPanel({ leads }: { leads: DashboardData["recentLeads"] }) {
  return (
    <section className="rounded-lg border bg-card">
      <PanelHeader title="Recent Leads" href="/dashboard/leads" />
      <div className="divide-y">
        {leads.length === 0 ? (
          <EmptyPanel
            title="No leads yet"
            description="WhatsApp intake will create lead records here."
          />
        ) : (
          leads.map((lead) => (
            <Link
              key={lead.id}
              href={`/dashboard/leads/${lead.id}`}
              className="flex items-center justify-between gap-4 p-4 transition hover:bg-accent/40"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {lead.name || lead.whatsappName || "Unknown lead"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Score {lead.score}/100
                </p>
              </div>
              <StatusBadge status={lead.status} />
            </Link>
          ))
        )}
      </div>
    </section>
  );
}

function BookingsPanel({
  bookings,
}: {
  bookings: DashboardData["upcomingBookings"];
}) {
  return (
    <section className="rounded-lg border bg-card">
      <PanelHeader title="Upcoming Bookings" href="/dashboard/bookings" />
      <div className="divide-y">
        {bookings.length === 0 ? (
          <EmptyPanel
            title="No upcoming bookings"
            description="Confirmed appointments will appear here."
          />
        ) : (
          bookings.map((booking) => (
            <div key={booking.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{booking.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {booking.lead.name || booking.lead.whatsappName || "Lead"} |{" "}
                    {formatDateTime(booking.startTime)}
                  </p>
                </div>
                {booking.meetingLink ? (
                  <a
                    href={booking.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition hover:bg-accent"
                  >
                    Join
                  </a>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function PanelHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b p-4">
      <h2 className="font-semibold">{title}</h2>
      <Link
        href={href}
        className="inline-flex items-center gap-1 text-sm font-medium text-primary"
      >
        View all <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function EmptyPanel({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="p-8 text-center">
      <CheckCircle2 className="mx-auto h-8 w-8 text-muted-foreground/40" />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium",
        statusStyles[status] || statusStyles.NEW
      )}
    >
      {formatStatus(status)}
    </span>
  );
}

function QuickLink({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: typeof MessageSquare;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition hover:bg-accent"
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-7" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-24 rounded-lg bg-muted" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}

function getSystemHealth(system: DashboardData["system"]) {
  if (!system) {
    return {
      tone: "warning" as const,
      label: "Unknown",
      detail: "System counters did not load.",
    };
  }

  if (
    system.queue.deadLetter > 0 ||
    system.queue.staleLeases > 0 ||
    system.providerEvents.failed > 0
  ) {
    return {
      tone: "danger" as const,
      label: "Needs attention",
      detail: "Queue or provider work has stalled.",
    };
  }

  if (system.memory.failures24h > 0 || system.memory.stale > 0) {
    return {
      tone: "warning" as const,
      label: "Memory review",
      detail: "Some lead memory needs rebuild or recovery.",
    };
  }

  if (system.queue.pending > 0 || system.ai.running > 0 || system.queue.running > 0) {
    return {
      tone: "info" as const,
      label: "Working",
      detail: "Automation is processing current work.",
    };
  }

  return {
    tone: "good" as const,
    label: "Clear",
    detail: "No queued or stalled work detected.",
  };
}

function statusBarClass(status: string) {
  const classes: Record<string, string> = {
    NEW: "bg-slate-300",
    QUALIFYING: "bg-sky-400",
    QUALIFIED: "bg-emerald-400",
    INTERESTED: "bg-amber-400",
    NOT_INTERESTED: "bg-rose-400",
    BOOKED: "bg-violet-400",
    CONVERTED: "bg-teal-400",
    LOST: "bg-slate-400",
  };
  return classes[status] || "bg-slate-300";
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

function formatClock(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
