"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import { readJsonResponse } from "@/lib/http";
import { cn } from "@/lib/utils";

type RecoveryResponse = {
  recovery: RecoveryView;
};

type RecoveryView = {
  generatedAt: string;
  worker: {
    mode: "inngest" | "cron";
    status: "ready" | "fallback" | "not_ready";
    lastDispatch: WorkerTimestamp | null;
    lastWorkerRun: WorkerTimestamp | null;
    lastRecoverySweep: WorkerTimestamp | null;
  };
  queue: {
    totals: QueueTotals;
    oldestDuePending: QueueTypeState | null;
    byType: QueueTypeState[];
  };
  latency: {
    sampleSize: number;
    p95ReplyMs: number | null;
    replySlaMs: number;
    slaStatus: "ok" | "degraded";
  };
  deadLetters: DeadLetterJob[];
  providerEvents: ProviderEventItem[];
};

type QueueTotals = {
  pending: number;
  leased: number;
  failed: number;
  deadLetter: number;
  cancelled: number;
  succeeded: number;
};

type QueueTypeState = QueueTotals & {
  type: string;
  oldestPendingAt: string | null;
  oldestPendingAgeMinutes: number | null;
};

type WorkerTimestamp = {
  at: string;
  source: string | null;
  status?: string | null;
  jobId?: string;
  jobType?: string;
  reason?: string | null;
};

type LeadSnapshot = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string | null;
  status: string;
  score: number;
};

type DeadLetterJob = {
  id: string;
  type: string;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  updatedAt: string;
  lastError: string | null;
  lead: LeadSnapshot | null;
  leadHref: string | null;
  trace: {
    id: string;
    status: string;
    errorMessage: string | null;
    href: string;
  } | null;
  providerEventId: string | null;
};

type ProviderEventItem = {
  id: string;
  provider: string;
  eventType: string;
  status: string;
  error: string | null;
  receivedAt: string;
  processedAt: string | null;
  lead: LeadSnapshot | null;
  leadHref: string | null;
  linkedJob: {
    id: string;
    type: string;
    status: string;
    leadId: string | null;
    lastError: string | null;
    updatedAt: string;
  } | null;
  actions: {
    replay: boolean;
    replayDisabledReason: string | null;
  };
};

type ActionState = {
  key: string;
  message: string;
  tone: "success" | "error";
} | null;

export function ReliabilityControlRoom() {
  const [recovery, setRecovery] = useState<RecoveryView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingKey, setActingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<ActionState>(null);
  const [error, setError] = useState("");

  const loadRecovery = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "initial") {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError("");
    try {
      const response = await fetch("/api/automation/recovery", {
        cache: "no-store",
      });
      const result = await readJsonResponse<RecoveryResponse>(
        response,
        "Failed to load reliability controls"
      );
      setRecovery(result.recovery);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load reliability controls"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRecovery();
  }, [loadRecovery]);

  const runAction = useCallback(
    async (key: string, path: string, body?: Record<string, unknown>) => {
      setActingKey(key);
      setMessage(null);
      try {
        const response = await fetch(path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: body ? JSON.stringify(body) : "{}",
        });
        await readJsonResponse(response, "Recovery action failed");
        setMessage({
          key,
          message: "Recovery action applied. Queue state refreshed.",
          tone: "success",
        });
        await loadRecovery("refresh");
      } catch (actionError) {
        setMessage({
          key,
          message:
            actionError instanceof Error
              ? actionError.message
              : "Recovery action failed",
          tone: "error",
        });
      } finally {
        setActingKey(null);
      }
    },
    [loadRecovery]
  );

  if (loading) {
    return (
      <section className="rounded-lg border bg-card p-5" aria-busy="true">
        <div className="h-6 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      </section>
    );
  }

  if (error || !recovery) {
    return (
      <section className="rounded-lg border bg-card p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-500" />
          <div>
            <h2 className="font-semibold">Reliability controls unavailable</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {error || "Recovery data did not load."}
            </p>
            <button
              onClick={() => void loadRecovery("refresh")}
              className="mt-3 inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="reliability-control-room" className="rounded-lg border bg-card p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Reliability Control Room</h2>
          <p className="text-sm text-muted-foreground">
            Queue state, dead letters, provider events, and recovery actions.
          </p>
        </div>
        <button
          onClick={() => void loadRecovery("refresh")}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition hover:bg-accent disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          Refresh
        </button>
      </div>

      {message ? (
        <div
          className={cn(
            "mt-4 rounded-md border p-3 text-sm",
            message.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          )}
        >
          {message.message}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <HealthTile
          label="Dead letters"
          value={recovery.queue.totals.deadLetter}
          helper="Jobs needing action"
          danger={recovery.queue.totals.deadLetter > 0}
        />
        <HealthTile
          label="Provider issues"
          value={recovery.providerEvents.length}
          helper="Pending or failed events"
          danger={recovery.providerEvents.length > 0}
        />
        <HealthTile
          label="Reply P95"
          value={
            recovery.latency.p95ReplyMs === null
              ? "n/a"
              : formatDuration(recovery.latency.p95ReplyMs)
          }
          helper={`${recovery.latency.sampleSize} traces, SLA ${formatDuration(
            recovery.latency.replySlaMs
          )}`}
          danger={recovery.latency.slaStatus === "degraded"}
        />
        <HealthTile
          label="Oldest pending"
          value={
            recovery.queue.oldestDuePending?.oldestPendingAgeMinutes === null ||
            !recovery.queue.oldestDuePending
              ? "none"
              : `${recovery.queue.oldestDuePending.oldestPendingAgeMinutes}m`
          }
          helper={recovery.queue.oldestDuePending?.type || "No pending queue"}
          danger={Boolean(recovery.queue.oldestDuePending)}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <WorkerPanel recovery={recovery} />
        <QueueByTypeTable rows={recovery.queue.byType} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <DeadLetterList
          jobs={recovery.deadLetters}
          actingKey={actingKey}
          onRetry={(jobId) =>
            void runAction(
              `retry:${jobId}`,
              `/api/automation/jobs/${encodeURIComponent(jobId)}/retry`
            )
          }
          onCancel={(jobId) => {
            if (
              window.confirm(
                "Cancel this queued job? This marks it resolved and it will not be processed."
              )
            ) {
              void runAction(
                `cancel:${jobId}`,
                `/api/automation/jobs/${encodeURIComponent(jobId)}/cancel`,
                { reason: "Cancelled from Control Room after operator review." }
              );
            }
          }}
        />
        <ProviderEventList
          events={recovery.providerEvents}
          actingKey={actingKey}
          onReplay={(eventId) =>
            void runAction(
              `replay:${eventId}`,
              `/api/automation/provider-events/${encodeURIComponent(eventId)}/replay`
            )
          }
        />
      </div>
    </section>
  );
}

function HealthTile({
  label,
  value,
  helper,
  danger,
}: {
  label: string;
  value: number | string;
  helper: string;
  danger: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-md border p-3",
        danger
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-emerald-200 bg-emerald-50 text-emerald-900"
      )}
    >
      <p className="text-xs opacity-75">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs opacity-75">{helper}</p>
    </div>
  );
}

function WorkerPanel({ recovery }: { recovery: RecoveryView }) {
  return (
    <div className="rounded-md border p-4 xl:col-span-1">
      <h3 className="font-medium">Worker</h3>
      <div className="mt-3 space-y-2 text-sm text-muted-foreground">
        <Fact label="Mode" value={formatWorkerMode(recovery.worker)} />
        <Fact
          label="Last dispatch"
          value={formatWorkerTimestamp(recovery.worker.lastDispatch)}
        />
        <Fact
          label="Last worker run"
          value={formatWorkerTimestamp(recovery.worker.lastWorkerRun)}
        />
        <Fact
          label="Last recovery sweep"
          value={formatWorkerTimestamp(recovery.worker.lastRecoverySweep)}
        />
        <Fact label="Generated" value={formatDateTime(recovery.generatedAt)} />
      </div>
    </div>
  );
}

function QueueByTypeTable({ rows }: { rows: QueueTypeState[] }) {
  return (
    <div className="rounded-md border p-4 xl:col-span-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">Queue By Job Type</h3>
        <span className="text-xs text-muted-foreground">{rows.length} types</span>
      </div>
      {rows.length === 0 ? (
        <EmptyState label="No automation jobs found." />
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Pending</th>
                <th className="py-2 pr-3 font-medium">Running</th>
                <th className="py-2 pr-3 font-medium">Dead</th>
                <th className="py-2 pr-3 font-medium">Oldest</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.type} className="border-b last:border-b-0">
                  <td className="py-2 pr-3 font-medium">{formatJobType(row.type)}</td>
                  <td className="py-2 pr-3">{row.pending}</td>
                  <td className="py-2 pr-3">{row.leased}</td>
                  <td className={cn("py-2 pr-3", row.deadLetter > 0 && "text-rose-700")}>
                    {row.deadLetter}
                  </td>
                  <td className="py-2 pr-3 text-muted-foreground">
                    {row.oldestPendingAgeMinutes === null
                      ? "none"
                      : `${row.oldestPendingAgeMinutes}m`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DeadLetterList({
  jobs,
  actingKey,
  onRetry,
  onCancel,
}: {
  jobs: DeadLetterJob[];
  actingKey: string | null;
  onRetry: (jobId: string) => void;
  onCancel: (jobId: string) => void;
}) {
  return (
    <div className="rounded-md border">
      <ListHeader title="Dead-Letter Jobs" count={jobs.length} />
      {jobs.length === 0 ? (
        <EmptyState label="No dead-letter jobs." />
      ) : (
        <div className="divide-y">
          {jobs.map((job) => (
            <div key={job.id} className="p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{formatJobType(job.type)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Attempts {job.attempts}/{job.maxAttempts} | Updated{" "}
                    {formatDateTime(job.updatedAt)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-rose-700">
                    {job.lastError || "No error message recorded."}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    {job.leadHref ? (
                      <Link className="text-primary" href={job.leadHref}>
                        {leadLabel(job.lead)}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">No lead</span>
                    )}
                    {job.trace ? (
                      <Link className="text-primary" href={job.trace.href}>
                        Trace {job.trace.status.toLowerCase()}
                      </Link>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <ActionButton
                    label="Retry"
                    icon="retry"
                    disabled={actingKey !== null}
                    busy={actingKey === `retry:${job.id}`}
                    onClick={() => onRetry(job.id)}
                  />
                  <ActionButton
                    label="Cancel"
                    icon="cancel"
                    disabled={actingKey !== null}
                    busy={actingKey === `cancel:${job.id}`}
                    onClick={() => onCancel(job.id)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderEventList({
  events,
  actingKey,
  onReplay,
}: {
  events: ProviderEventItem[];
  actingKey: string | null;
  onReplay: (eventId: string) => void;
}) {
  return (
    <div className="rounded-md border">
      <ListHeader title="Provider Events" count={events.length} />
      {events.length === 0 ? (
        <EmptyState label="No pending or failed provider events." />
      ) : (
        <div className="divide-y">
          {events.map((event) => (
            <div key={event.id} className="p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">
                      {event.provider} / {formatStatus(event.status)}
                    </p>
                    <span className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">
                      {event.eventType}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Received {formatDateTime(event.receivedAt)}
                  </p>
                  {event.error ? (
                    <p className="mt-2 line-clamp-2 text-sm text-rose-700">
                      {event.error}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    {event.leadHref ? (
                      <Link className="text-primary" href={event.leadHref}>
                        {leadLabel(event.lead)}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">No lead link</span>
                    )}
                    {event.linkedJob ? (
                      <span className="text-muted-foreground">
                        Linked job {formatJobType(event.linkedJob.type)} /{" "}
                        {formatStatus(event.linkedJob.status)}
                      </span>
                    ) : null}
                  </div>
                  {!event.actions.replay && event.actions.replayDisabledReason ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {event.actions.replayDisabledReason}
                    </p>
                  ) : null}
                </div>
                <ActionButton
                  label="Replay"
                  icon="retry"
                  disabled={actingKey !== null || !event.actions.replay}
                  busy={actingKey === `replay:${event.id}`}
                  onClick={() => onReplay(event.id)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionButton({
  label,
  icon,
  disabled,
  busy,
  onClick,
}: {
  label: string;
  icon: "retry" | "cancel";
  disabled: boolean;
  busy: boolean;
  onClick: () => void;
}) {
  const Icon = busy ? RefreshCw : icon === "cancel" ? Ban : RotateCcw;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Icon className={cn("h-4 w-4", busy && "animate-spin")} />
      {label}
    </button>
  );
}

function ListHeader({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b p-4">
      <h3 className="font-medium">{title}</h3>
      <span className="text-xs text-muted-foreground">{count} shown</span>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="p-6 text-center text-sm text-muted-foreground">
      <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
      {label}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span>{label}</span>
      <span className="max-w-[65%] text-right font-medium text-foreground">
        {value}
      </span>
    </div>
  );
}

function formatWorkerMode(worker: RecoveryView["worker"]) {
  const mode = worker.mode === "inngest" ? "Inngest primary" : "Cron primary";
  if (worker.status === "ready") return mode;
  if (worker.status === "fallback") return `${mode}, fallback`;
  return `${mode}, not ready`;
}

function formatWorkerTimestamp(value: WorkerTimestamp | null) {
  if (!value) return "not recorded";
  const source = value.source ? ` via ${value.source}` : "";
  const status = value.status ? ` (${formatStatus(value.status)})` : "";
  return `${formatDateTime(value.at)}${source}${status}`;
}

function leadLabel(lead: LeadSnapshot | null) {
  return lead?.name || lead?.whatsappName || lead?.whatsappPhone || "Lead";
}

function formatJobType(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatStatus(value: string) {
  return formatJobType(value);
}

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
