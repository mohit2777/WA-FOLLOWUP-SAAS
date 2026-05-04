"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock3,
  MessageSquareText,
  RefreshCw,
  Send,
  Wrench,
  Zap,
} from "lucide-react";

import { readJsonResponse } from "@/lib/http";
import { cn } from "@/lib/utils";

type ActivitySeverity = "info" | "running" | "success" | "warning" | "error";

type DashboardActivityItem = {
  id: string;
  kind: "message" | "job" | "agent" | "tool" | "reply" | "error";
  severity: ActivitySeverity;
  title: string;
  description: string | null;
  timestamp: string;
  lead: {
    id: string | null;
    name: string | null;
    whatsappName: string | null;
    whatsappPhone: string | null;
  };
  href: string | null;
  source: string;
};

type ActivityResponse = {
  items: DashboardActivityItem[];
  generatedAt: string;
  partial?: boolean;
  sourceErrors?: Array<{
    source: string;
    message: string;
  }>;
};

const severityClasses: Record<ActivitySeverity, string> = {
  info: "border-sky-200 bg-sky-50 text-sky-700",
  running: "border-amber-200 bg-amber-50 text-amber-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-orange-200 bg-orange-50 text-orange-700",
  error: "border-rose-200 bg-rose-50 text-rose-700",
};

const dotClasses: Record<ActivitySeverity, string> = {
  info: "bg-sky-500",
  running: "bg-amber-500",
  success: "bg-emerald-500",
  warning: "bg-orange-500",
  error: "bg-rose-500",
};

export function LiveActivityCard() {
  const [items, setItems] = useState<DashboardActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refreshIssue, setRefreshIssue] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const hasLoadedItemsRef = useRef(false);

  const loadActivity = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "initial") {
        setLoading(true);
        setError("");
      } else {
        setRefreshing(true);
      }

      try {
        const response = await fetch("/api/dashboard/activity?limit=45", {
          cache: "no-store",
        });
        const result = await readJsonResponse<ActivityResponse>(
          response,
          "Failed to load live activity"
        );
        const nextItems = Array.isArray(result.items) ? result.items : [];
        setItems(nextItems);
        hasLoadedItemsRef.current = nextItems.length > 0;
        setLastUpdated(result.generatedAt);
        setError("");
        const delayedSourceCount = result.sourceErrors?.length || 1;
        setRefreshIssue(
          result.partial
            ? `Live activity is partially updated; ${delayedSourceCount} ${
                delayedSourceCount === 1 ? "source is" : "sources are"
              } delayed. Showing everything that loaded successfully.`
            : ""
        );
      } catch (loadError) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Failed to load live activity";
        if (mode === "refresh" && hasLoadedItemsRef.current) {
          setRefreshIssue(
            "Latest live refresh was delayed. Showing the last successful activity feed."
          );
        } else {
          setError(message);
          setRefreshIssue("");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadActivity();

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void loadActivity("refresh");
      }
    }, 3500);

    return () => window.clearInterval(interval);
  }, [loadActivity]);

  const summary = useMemo(
    () => ({
      running: items.filter((item) => item.severity === "running").length,
      errors: items.filter((item) => item.severity === "error").length,
      tools: items.filter((item) => item.kind === "tool").length,
    }),
    [items]
  );

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 p-5 text-white lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
            </span>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-100">
              Real-time operations
            </p>
          </div>
          <h2 className="mt-2 text-xl font-semibold">Live Agent Activity</h2>
          <p className="mt-1 text-sm text-blue-100/80">
            Messages, AI jobs, tool usage, replies, and step errors refresh
            automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Pill label={`${summary.running} running`} tone="running" />
          <Pill label={`${summary.tools} tool events`} tone="success" />
          <Pill label={`${summary.errors} errors`} tone="error" />
          <button
            onClick={() => void loadActivity("refresh")}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
            />
            Refresh
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {lastUpdated
              ? `Last updated ${formatClock(lastUpdated)}`
              : "Waiting for first refresh"}
          </span>
          <Link
            href="/dashboard/ai-traces"
            className="font-medium text-primary hover:underline"
          >
            Open full AI traces
          </Link>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {!error && refreshIssue ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {refreshIssue}
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <Zap className="mx-auto h-9 w-9 text-muted-foreground/40" />
            <p className="mt-3 font-medium">No live activity yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Send a WhatsApp message and the agent/job/tool events will appear
              here.
            </p>
          </div>
        ) : (
          <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {items.map((item) => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Pill({ label, tone }: { label: string; tone: ActivitySeverity }) {
  return (
    <span
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-semibold",
        severityClasses[tone],
        "bg-white/95"
      )}
    >
      {label}
    </span>
  );
}

function ActivityRow({ item }: { item: DashboardActivityItem }) {
  const body = (
    <div className="group flex gap-3 rounded-xl border bg-background p-3 transition hover:border-primary/30 hover:bg-muted/40">
      <div className="mt-1 flex flex-col items-center gap-2">
        <span
          className={cn(
            "h-2.5 w-2.5 rounded-full",
            dotClasses[item.severity],
            item.severity === "running" && "animate-pulse"
          )}
        />
        <div className="min-h-8 w-px flex-1 bg-border" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]",
              severityClasses[item.severity]
            )}
          >
            <ActivityIcon item={item} />
            {item.kind}
          </span>
          <span className="text-xs text-muted-foreground">
            {formatRelative(item.timestamp)}
          </span>
          <span className="text-xs text-muted-foreground">| {item.source}</span>
        </div>

        <p className="mt-2 text-sm font-semibold leading-5 text-foreground">
          {item.title}
        </p>
        {item.description ? (
          <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">
            {item.description}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-muted-foreground">
          Lead:{" "}
          {item.lead.name ||
            item.lead.whatsappName ||
            item.lead.whatsappPhone ||
            "unknown"}
        </p>
      </div>
    </div>
  );

  return item.href ? (
    <Link href={item.href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

function ActivityIcon({ item }: { item: DashboardActivityItem }) {
  const className = "h-3.5 w-3.5";
  if (item.severity === "error") {
    return <AlertTriangle className={className} />;
  }
  if (item.severity === "running") {
    return <Clock3 className={className} />;
  }
  if (item.kind === "message") {
    return <MessageSquareText className={className} />;
  }
  if (item.kind === "reply") {
    return <Send className={className} />;
  }
  if (item.kind === "tool") {
    return <Wrench className={className} />;
  }
  if (item.kind === "agent") {
    return <Bot className={className} />;
  }
  return <CheckCircle2 className={className} />;
}

function formatClock(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function formatRelative(value: string) {
  const diffMs = Date.now() - Date.parse(value);
  if (!Number.isFinite(diffMs)) {
    return "just now";
  }

  const diffSeconds = Math.max(0, Math.round(diffMs / 1000));
  if (diffSeconds < 15) {
    return "just now";
  }
  if (diffSeconds < 60) {
    return `${diffSeconds}s ago`;
  }

  const diffMinutes = Math.round(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
