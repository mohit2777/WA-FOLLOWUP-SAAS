"use client";

import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  UserCheck,
} from "lucide-react";

import type { LeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import type { LeadMemoryRefreshMode } from "@/lib/lead-memory-health";

const refreshClasses: Record<LeadMemoryDashboardView["refresh"]["state"], string> = {
  READY: "border-emerald-200 bg-emerald-50 text-emerald-800",
  MISSING: "border-amber-200 bg-amber-50 text-amber-800",
  STALE: "border-orange-200 bg-orange-50 text-orange-800",
  FAILED: "border-rose-200 bg-rose-50 text-rose-800",
};

export default function LeadMemoryPanel({
  memory,
  compact = false,
  onRebuild,
  rebuildingMode = null,
}: {
  memory: LeadMemoryDashboardView | null | undefined;
  compact?: boolean;
  onRebuild?: (mode: LeadMemoryRefreshMode) => void;
  rebuildingMode?: LeadMemoryRefreshMode | null;
}) {
  if (!memory) {
    return (
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Memory</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              No memory view is available for this lead yet.
            </p>
          </div>
          <MemoryRebuildActions
            onRebuild={onRebuild}
            rebuildingMode={rebuildingMode}
          />
        </div>
      </section>
    );
  }

  const statusText =
    memory.refresh.state === "READY"
      ? "Memory is current"
      : memory.refresh.state === "STALE"
        ? "Memory may be stale"
        : memory.refresh.state === "FAILED"
          ? "Refresh failed"
          : "Memory has not been built";

  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            <h2 className="font-semibold">Priya Memory</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Workspace-scoped memory built from stored messages, lead memory,
            calls, bookings, outbound sends, and timeline events.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${refreshClasses[memory.refresh.state]}`}
          >
            {memory.refresh.state === "FAILED" ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {statusText}
          </span>
          <MemoryRebuildActions
            onRebuild={onRebuild}
            rebuildingMode={rebuildingMode}
            modes={memory.refresh.rebuildModes}
          />
        </div>
      </div>

      {memory.refresh.lastFailure ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            Latest memory failure
          </div>
          <p className="mt-1 text-rose-800">{memory.refresh.lastFailure.summary}</p>
          <p className="mt-1 text-xs text-rose-700">
            {formatDateTime(memory.refresh.lastFailure.occurredAt)}
            {memory.refresh.lastFailure.source
              ? ` - ${memory.refresh.lastFailure.source}`
              : ""}
          </p>
        </div>
      ) : null}

      <div className={compact ? "mt-4 grid gap-3" : "mt-4 grid gap-3 sm:grid-cols-3"}>
        <Metric
          label="Last refresh"
          value={formatDateTime(memory.refresh.lastRefreshedAt) || "Not built"}
        />
        <Metric
          label="Last activity"
          value={formatDateTime(memory.refresh.latestActivityAt) || "No activity"}
        />
        <Metric
          label="Session scope"
          value={memory.session.rawPhoneInSessionKey ? "Raw phone" : "Hashed phone"}
        />
      </div>

      <div className="mt-4 rounded-xl border bg-background p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Current lead brief
        </p>
        <p className="mt-2 text-sm leading-6">
          {memory.durable.summary || memory.handoffBrief.summary}
        </p>
        {memory.durable.latestUserIntent ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Latest intent: {memory.durable.latestUserIntent}
          </p>
        ) : null}
        {memory.durable.nextBestAction ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Next best action: {memory.durable.nextBestAction}
          </p>
        ) : null}
      </div>

      <div className={compact ? "mt-4 grid gap-4" : "mt-4 grid gap-4 lg:grid-cols-2"}>
        <div className="rounded-xl border bg-background p-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <p className="text-sm font-semibold">Known preferences</p>
          </div>
          {memory.durable.knownPreferences.length > 0 ? (
            <dl className="mt-3 space-y-2 text-sm">
              {memory.durable.knownPreferences.slice(0, compact ? 4 : 8).map((item) => (
                <div key={item.key} className="flex items-start justify-between gap-3">
                  <dt className="capitalize text-muted-foreground">
                    {item.key.replaceAll("_", " ")}
                  </dt>
                  <dd className="max-w-[60%] text-right">{item.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              No structured preferences are saved yet.
            </p>
          )}
        </div>

        <div className="rounded-xl border bg-background p-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-amber-600" />
            <p className="text-sm font-semibold">Open questions</p>
          </div>
          {memory.durable.openQuestions.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {memory.durable.openQuestions.slice(0, compact ? 3 : 5).map((question) => (
                <li key={question} className="text-muted-foreground">
                  {question}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              No open questions are stored.
            </p>
          )}
        </div>
      </div>

      <div className={compact ? "mt-4 grid gap-4" : "mt-4 grid gap-4 lg:grid-cols-2"}>
        <div className="rounded-xl border bg-background p-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-cyan-600" />
            <p className="text-sm font-semibold">Recent context</p>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            {memory.activity.recentMessages.slice(-(compact ? 3 : 5)).map((message) => (
              <div key={message.id} className="rounded-lg bg-muted/50 px-3 py-2">
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>{message.role}</span>
                  <span>{formatDateTime(message.createdAt)}</span>
                </div>
                <p className="mt-1 line-clamp-2">{message.content}</p>
              </div>
            ))}
            {memory.activity.recentMessages.length === 0 ? (
              <p className="text-muted-foreground">No recent messages found.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border bg-background p-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-violet-600" />
            <p className="text-sm font-semibold">Handoff brief</p>
          </div>
          <div className="mt-3 space-y-2 text-sm text-muted-foreground">
            <p>
              Consultant:{" "}
              {memory.handoffBrief.assignedConsultant?.name || "Unassigned"}
            </p>
            <p>
              Last assistant action:{" "}
              {memory.handoffBrief.lastAssistantAction?.description || "None"}
            </p>
            <p>
              Calls: {memory.activity.totals.callCount} - Bookings:{" "}
              {memory.activity.totals.bookingCount} - Outbound:{" "}
              {memory.activity.totals.outboundMessageCount}
            </p>
          </div>
        </div>
      </div>

      {!compact ? (
        <div className="mt-4 rounded-xl border bg-background p-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-600" />
            <p className="text-sm font-semibold">Recent timeline</p>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            {memory.activity.timelineEvents.map((event) => (
              <div key={event.id} className="flex items-start justify-between gap-3">
                <p>
                  <span className="font-medium">{event.type.replaceAll("_", " ")}</span>
                  <span className="text-muted-foreground"> - {event.summary}</span>
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(event.occurredAt)}
                </span>
              </div>
            ))}
            {memory.activity.timelineEvents.length === 0 ? (
              <p className="text-muted-foreground">No timeline events found.</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className="mt-4 break-all text-[11px] text-muted-foreground">
        Internal session key: {memory.session.key}
      </p>
    </section>
  );
}

function MemoryRebuildActions({
  onRebuild,
  rebuildingMode,
  modes = ["light", "full"],
}: {
  onRebuild?: (mode: LeadMemoryRefreshMode) => void;
  rebuildingMode: LeadMemoryRefreshMode | null;
  modes?: readonly LeadMemoryRefreshMode[];
}) {
  if (!onRebuild) {
    return null;
  }

  const disabled = Boolean(rebuildingMode);

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {modes.includes("light") ? (
        <button
          type="button"
          onClick={() => onRebuild("light")}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          {rebuildingMode === "light" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Rebuild
        </button>
      ) : null}
      {modes.includes("full") ? (
        <button
          type="button"
          onClick={() => onRebuild("full")}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          {rebuildingMode === "full" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Brain className="h-3.5 w-3.5" />
          )}
          Full rebuild
        </button>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function formatDateTime(value: string | null) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
