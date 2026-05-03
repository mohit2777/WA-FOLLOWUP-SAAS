"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, Search, Workflow } from "lucide-react";

import type { AgentTurnTraceListItem } from "@/lib/ai/turn-trace";
import { cn } from "@/lib/utils";

const statusClasses: Record<string, string> = {
  QUEUED: "border-amber-200 bg-amber-50 text-amber-900",
  RUNNING: "border-cyan-200 bg-cyan-50 text-cyan-900",
  SUCCEEDED: "border-emerald-200 bg-emerald-50 text-emerald-900",
  FAILED: "border-rose-200 bg-rose-50 text-rose-900",
};

export default function TraceListClient() {
  const [traces, setTraces] = useState<AgentTurnTraceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  async function loadTraces(mode: "initial" | "refresh" = "initial") {
    if (mode === "initial") {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError("");

    try {
      const response = await fetch("/api/ai-traces?limit=80", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load AI traces");
      }

      setTraces(Array.isArray(data.traces) ? data.traces : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load AI traces"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadTraces();
  }, []);

  const filteredTraces = useMemo(() => {
    const query = search.trim().toLowerCase();
    return traces.filter((trace) => {
      if (statusFilter !== "ALL" && trace.status !== statusFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      const haystack = [
        trace.agentId,
        trace.channel,
        trace.provider || "",
        trace.model || "",
        trace.lead.name || "",
        trace.lead.whatsappName || "",
        trace.lead.whatsappPhone || "",
        trace.finalReplyPreview || "",
        trace.errorMessage || "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [search, statusFilter, traces]);

  const summary = useMemo(() => {
    return {
      total: traces.length,
      failed: traces.filter((trace) => trace.status === "FAILED").length,
      running: traces.filter((trace) => trace.status === "RUNNING").length,
      fallback: traces.filter(
        (trace) => trace.usedDirectAiFallback || trace.usedTechnicalFallback
      ).length,
    };
  }, [traces]);

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.18),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.18),_transparent_34%),linear-gradient(135deg,_#f8fafc,_#eef2ff_52%,_#ffffff)] p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-4xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              AI Turn Traces
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Inspect every real WhatsApp agent turn, not just logs and guesses.
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">
              Each trace preserves the actual provider, model, layered prompt,
              KB hits, tools, reply, fallbacks, and failure stage from a queued
              run. This is the operational truth for what the agent really did.
            </p>
          </div>

          <button
            onClick={() => void loadTraces("refresh")}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh traces
          </button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-4">
          <SummaryCard label="Total traces" value={summary.total.toString()} />
          <SummaryCard label="Failed" value={summary.failed.toString()} />
          <SummaryCard label="Running" value={summary.running.toString()} />
          <SummaryCard label="Fallback used" value={summary.fallback.toString()} />
        </div>
      </section>

      <section className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by lead, provider, model, reply preview, or error"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-11 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-300"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none"
          >
            <option value="ALL">All statuses</option>
            <option value="QUEUED">Queued</option>
            <option value="RUNNING">Running</option>
            <option value="SUCCEEDED">Succeeded</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>

        {error ? (
          <div className="mt-5 rounded-[24px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-6 grid gap-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-[24px] bg-slate-100"
              />
            ))}
          </div>
        ) : filteredTraces.length === 0 ? (
          <div className="mt-6 rounded-[28px] border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center">
            <Workflow className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-4 text-xl font-semibold text-slate-950">
              No traces match this view
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Send or receive a WhatsApp message through the queued AI path to
              create the first persistent trace.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4">
            {filteredTraces.map((trace) => (
              <Link
                key={trace.id}
                href={`/dashboard/ai-traces/${trace.id}`}
                className="rounded-[26px] border border-slate-200 bg-slate-50/70 p-5 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md"
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]",
                          statusClasses[trace.status] ||
                            "border-slate-200 bg-slate-50 text-slate-900"
                        )}
                      >
                        {trace.status}
                      </span>
                      <span className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                        {trace.agentId}
                      </span>
                      <span className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                        {trace.provider || "No provider"} /{" "}
                        {trace.model || "No model"}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-lg font-semibold text-slate-950">
                        {trace.lead.name ||
                          trace.lead.whatsappName ||
                          trace.lead.whatsappPhone ||
                          "Unknown lead"}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {trace.lead.whatsappPhone || "No phone"} •{" "}
                        {trace.lead.status || "No lead status"} •{" "}
                        {formatDateTime(trace.createdAt)}
                      </p>
                    </div>

                    <p className="text-sm leading-6 text-slate-700">
                      {trace.finalReplyPreview ||
                        trace.errorMessage ||
                        "This trace has no reply preview yet."}
                    </p>
                  </div>

                  <div className="grid gap-2 text-sm text-slate-600 xl:min-w-[260px]">
                    <Metric label="Trigger" value={trace.triggerSource} />
                    <Metric
                      label="Failure stage"
                      value={trace.errorStage || "None"}
                    />
                    <Metric
                      label="Fallbacks"
                      value={
                        trace.usedTechnicalFallback
                          ? "technical"
                          : trace.usedDirectAiFallback
                            ? "direct-ai"
                            : "none"
                      }
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[26px] border border-slate-200 bg-white/80 p-5 backdrop-blur-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
