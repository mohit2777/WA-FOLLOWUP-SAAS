"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  type Edge,
  MarkerType,
  type Node,
  default as ReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";

import AgentBlueprintNode, {
  type AgentBlueprintNodeData,
} from "@/components/agents/agent-blueprint-node";
import type { AgentTurnTraceDetail } from "@/lib/ai/turn-trace";
import { cn } from "@/lib/utils";

const nodeTypes = {
  blueprint: AgentBlueprintNode,
};

const statusClasses: Record<string, string> = {
  QUEUED: "border-amber-200 bg-amber-50 text-amber-900",
  RUNNING: "border-cyan-200 bg-cyan-50 text-cyan-900",
  SUCCEEDED: "border-emerald-200 bg-emerald-50 text-emerald-900",
  FAILED: "border-rose-200 bg-rose-50 text-rose-900",
};

const toneCardClasses: Record<string, string> = {
  slate: "border-slate-200 bg-white",
  cyan: "border-cyan-200 bg-cyan-50/70",
  amber: "border-amber-200 bg-amber-50/80",
  violet: "border-violet-200 bg-violet-50/80",
  emerald: "border-emerald-200 bg-emerald-50/80",
  rose: "border-rose-200 bg-rose-50/80",
};

const toneBadgeClasses: Record<string, string> = {
  slate: "bg-slate-950 text-slate-100",
  cyan: "bg-cyan-950 text-cyan-50",
  amber: "bg-amber-950 text-amber-50",
  violet: "bg-violet-950 text-violet-50",
  emerald: "bg-emerald-950 text-emerald-50",
  rose: "bg-rose-950 text-rose-50",
};

export default function TraceDetailClient({ traceId }: { traceId: string }) {
  const [trace, setTrace] = useState<AgentTurnTraceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadTrace = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "initial") {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError("");

    try {
      const response = await fetch(`/api/ai-traces/${traceId}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load AI trace");
      }

      setTrace(data);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load trace"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [traceId]);

  useEffect(() => {
    void loadTrace();
  }, [loadTrace]);

  const graph = useMemo(() => {
    if (!trace) {
      return { nodes: [] as Node<AgentBlueprintNodeData>[], edges: [] as Edge[] };
    }

    const nodes: Node<AgentBlueprintNodeData>[] = [
      {
        id: "input",
        type: "blueprint",
        position: { x: 0, y: 60 },
        data: {
          category: "Inbound",
          title: "Lead Message",
          subtitle: trace.messageContent || "No message content recorded",
          bullets: [
            `Trigger: ${trace.triggerSource}`,
            `Channel: ${trace.channel}`,
            `Inbound ID: ${trace.inboundExternalMessageId || "None"}`,
          ],
          tone: "slate",
        },
      },
      {
        id: "prompt",
        type: "blueprint",
        position: { x: 330, y: 0 },
        data: {
          category: "Prompt",
          title: "Layered System Prompt",
          subtitle: `${trace.promptLayers.length} stored layers`,
          bullets: trace.promptLayers
            .slice(0, 5)
            .map((layer) => `${layer.title}: ${truncate(layer.content, 92)}`),
          tone: "amber",
        },
      },
      {
        id: "runtime",
        type: "blueprint",
        position: { x: 330, y: 230 },
        data: {
          category: "Runtime",
          title: "Conversation Context",
          subtitle: trace.runtimeContext
            ? `${trace.runtimeContext.chatHistory.length} selected messages`
            : "No runtime context recorded",
          bullets: trace.runtimeContext
            ? [
                `Lead status: ${trace.runtimeContext.leadProfile.status}`,
                `Asset options: ${trace.runtimeContext.businessAssets.length}`,
                `Call context: ${
                  trace.runtimeContext.callContext ? "present" : "none"
                }`,
              ]
            : ["No runtime snapshot was stored for this run."],
          tone: "cyan",
        },
      },
      {
        id: "knowledge",
        type: "blueprint",
        position: { x: 670, y: 0 },
        data: {
          category: "Knowledge",
          title: "KB Retrieval",
          subtitle: `${trace.knowledgeMatches.length} match(es) recorded`,
          bullets:
            trace.knowledgeMatches.length > 0
              ? trace.knowledgeMatches
                  .slice(0, 4)
                  .map(
                    (match) =>
                      `${String(match.title || "Untitled")} (${String(
                        match.label || "Unlabeled"
                      )})`
                  )
              : ["No knowledge matches were recorded for this run."],
          tone: "emerald",
        },
      },
      {
        id: "tools",
        type: "blueprint",
        position: { x: 670, y: 230 },
        data: {
          category: "Tools",
          title: "Available vs Executed",
          subtitle: `${trace.executedTools.length} tool call(s) executed`,
          bullets: [
            `Available: ${trace.availableTools.map((tool) => tool.name).join(", ") || "None"}`,
            `Executed: ${trace.executedTools.map((tool) => tool.name).join(", ") || "None"}`,
          ],
          tone: "violet",
        },
      },
      {
        id: "result",
        type: "blueprint",
        position: { x: 1010, y: 115 },
        data: {
          category: trace.status === "FAILED" ? "Failure" : "Output",
          title:
            trace.status === "FAILED"
              ? "Run Failed"
              : trace.finalReplyText
                ? "Reply Prepared"
                : "Turn Completed",
          subtitle:
            trace.status === "FAILED"
              ? trace.errorStage || "No failure stage recorded"
              : trace.finalReplyText || "No final reply text stored",
          bullets:
            trace.status === "FAILED"
              ? [trace.errorMessage || "No error message recorded"]
              : [
                  `Provider: ${trace.provider || "Unknown"}`,
                  `Model: ${trace.model || "Unknown"}`,
                  `Fallbacks: ${describeFallback(trace)}`,
                ],
          tone: trace.status === "FAILED" ? "rose" : "rose",
        },
      },
    ];

    const edges: Edge[] = [
      edge("input", "prompt"),
      edge("input", "runtime"),
      edge("prompt", "knowledge"),
      edge("runtime", "tools"),
      edge("knowledge", "result"),
      edge("tools", "result"),
    ];

    return { nodes, edges };
  }, [trace]);
  const traceMemory = trace ? readTraceMemory(trace) : null;
  const traceProgress = trace ? readTraceProgress(trace) : [];

  if (loading) {
    return <div className="h-[760px] animate-pulse rounded-[32px] bg-card" />;
  }

  if (!trace) {
    return (
      <div className="rounded-[32px] border border-rose-200 bg-rose-50 p-8">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-rose-700">
              AI Turn Trace
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-rose-950">
              This trace could not be loaded
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-800/80">
              {error || "The trace view is unavailable right now."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/ai-traces"
              className="inline-flex items-center gap-2 rounded-full bg-rose-950 px-4 py-2 text-sm font-medium text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to traces
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.16),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(124,58,237,0.14),_transparent_34%),linear-gradient(135deg,_#020617,_#111827_58%,_#1e293b)] p-6 text-white shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:p-8">
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-4xl">
            <Link
              href="/dashboard/ai-traces"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.22em] text-white/80 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All traces
            </Link>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span
                className={cn(
                  "inline-flex rounded-full border px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em]",
                  statusClasses[trace.status] ||
                    "border-white/15 bg-white/10 text-white"
                )}
              >
                {trace.status}
              </span>
              <span className="inline-flex rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-white/70">
                {trace.provider || "No provider"} / {trace.model || "No model"}
              </span>
              <span className="inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100">
                {trace.agentId}
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              {trace.lead.name ||
                trace.lead.whatsappName ||
                trace.lead.whatsappPhone ||
                "Unknown lead"}
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-200 sm:text-base">
              This is the preserved runtime view of one actual WhatsApp turn,
              including the stored prompt, runtime context, KB matches, tools,
              fallbacks, and the final outcome.
            </p>
          </div>

          <div className="w-full max-w-md rounded-[28px] border border-white/12 bg-white/6 p-5 backdrop-blur-md">
            <div className="grid gap-3 text-sm">
              <Metric label="Created" value={formatDateTime(trace.createdAt)} />
              <Metric
                label="Started"
                value={trace.startedAt ? formatDateTime(trace.startedAt) : "Not started"}
              />
              <Metric
                label="Completed"
                value={
                  trace.completedAt ? formatDateTime(trace.completedAt) : "Not completed"
                }
              />
              <Metric
                label="Fallback mode"
                value={describeFallback(trace)}
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => void loadTrace("refresh")}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                {refreshing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Refresh trace
              </button>
            </div>

            {error ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                {error}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-slate-200 bg-slate-950 p-4 text-white shadow-[0_24px_60px_rgba(15,23,42,0.12)] sm:p-6">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">
              Trace Map
            </p>
            <h2 className="mt-2 text-2xl font-semibold">One-run execution path</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
              This node map comes from the stored trace record, not a fresh
              render of today’s config.
            </p>
          </div>
        </div>

        <div className="mt-5 h-[680px] overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,_rgba(2,6,23,0.92),_rgba(15,23,42,0.84))]">
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.35}
            maxZoom={1.25}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            panOnDrag
            zoomOnDoubleClick={false}
            proOptions={{ hideAttribution: true }}
          >
            <MiniMap
              pannable
              zoomable
              nodeStrokeWidth={3}
              nodeColor={(node) => miniMapColor((node.data as AgentBlueprintNodeData).tone)}
              className="!bg-slate-900"
            />
            <Controls className="!bg-slate-900 !text-white" />
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.2}
              color="rgba(148,163,184,0.18)"
            />
          </ReactFlow>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.35fr,0.95fr]">
        <div className="space-y-6">
          <DetailSection
            eyebrow="Prompt"
            title="Stored System Prompt"
            description="This is the exact system prompt stored for this turn."
          >
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-[24px] border border-slate-200 bg-slate-950 p-5 text-xs leading-6 text-slate-100">
              {trace.systemPrompt || "No system prompt was stored for this run."}
            </pre>
          </DetailSection>

          <DetailSection
            eyebrow="Prompt Stack"
            title="Layered Prompt Parts"
            description="These are the stored layers for this exact turn."
          >
            <div className="grid gap-4">
              {trace.promptLayers.map((layer) => (
                <div
                  key={layer.id}
                  className={cn(
                    "rounded-[24px] border p-5",
                    toneCardClasses[layer.contrastTone]
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]",
                        toneBadgeClasses[layer.contrastTone]
                      )}
                    >
                      {layer.source.replaceAll("_", " ")}
                    </span>
                    <h3 className="text-lg font-semibold text-slate-950">
                      {layer.title}
                    </h3>
                  </div>
                  <pre className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                    {layer.content}
                  </pre>
                </div>
              ))}
            </div>
          </DetailSection>
        </div>

        <div className="space-y-6">
          <DetailSection
            eyebrow="Memory"
            title="Memory Used By Priya"
            description="This is the memory snapshot stored with this exact turn."
          >
            {traceMemory ? (
              <div className="grid gap-4">
                <div className="rounded-[24px] border border-cyan-200 bg-cyan-50/80 p-4">
                  <div className="flex items-center gap-2">
                    <Brain className="h-4 w-4 text-cyan-700" />
                    <p className="text-sm font-semibold text-cyan-950">
                      Compact Priya memory
                    </p>
                  </div>
                  <dl className="mt-3 grid gap-2 text-sm text-cyan-950/80">
                    <TraceMetric label="Session key" value={traceMemory.sessionKey} />
                    <TraceMetric
                      label="Durable summary"
                      value={traceMemory.hasDurableSummary ? "present" : "missing"}
                    />
                    <TraceMetric
                      label="Known preferences"
                      value={
                        traceMemory.knownPreferenceKeys.length > 0
                          ? traceMemory.knownPreferenceKeys.join(", ")
                          : "none"
                      }
                    />
                    <TraceMetric
                      label="Open questions"
                      value={String(traceMemory.openQuestionCount)}
                    />
                    <TraceMetric
                      label="Recent messages"
                      value={String(traceMemory.recentMessageCount)}
                    />
                    <TraceMetric
                      label="Last assistant action"
                      value={traceMemory.hasLastAssistantAction ? "present" : "missing"}
                    />
                  </dl>
                </div>

                <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-950">
                    Durable lead memory
                  </p>
                  <p className="mt-3 text-sm leading-6 text-slate-700">
                    {trace.runtimeContext?.leadMemory?.summary ||
                      "No durable memory summary was recorded in runtime context."}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState text="This trace does not include a compact Priya memory summary." />
            )}
          </DetailSection>

          <DetailSection
            eyebrow="Progress"
            title="Execution Progress"
            description="These breadcrumbs are written during the live worker run so stuck WhatsApp turns show the last completed stage."
          >
            {traceProgress.length > 0 ? (
              <div className="grid gap-3">
                {traceProgress.map((entry, index) => (
                  <div
                    key={`${entry.at}-${entry.stage}-${index}`}
                    className="rounded-[22px] border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          {entry.stage.replaceAll("_", " ")}
                        </p>
                        <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                          {formatDateTime(entry.at)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em]",
                          progressStatusClass(entry.status)
                        )}
                      >
                        {entry.status}
                      </span>
                    </div>
                    {entry.message ? (
                      <p className="mt-3 text-sm leading-6 text-slate-700">
                        {entry.message}
                      </p>
                    ) : null}
                    {entry.details ? (
                      <pre className="mt-3 max-h-44 overflow-auto whitespace-pre-wrap rounded-[18px] border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600">
                        {JSON.stringify(entry.details, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState text="No execution progress breadcrumbs were recorded for this trace." />
            )}
          </DetailSection>

          <DetailSection
            eyebrow="Knowledge"
            title="Retrieved KB Matches"
            description="These are the stored knowledge chunks or document references from the run."
          >
            <div className="grid gap-3">
              {trace.knowledgeMatches.length > 0 ? (
                trace.knowledgeMatches.map((match, index) => (
                  <div
                    key={`${String(match.title || "match")}-${index}`}
                    className="rounded-[22px] border border-emerald-200 bg-emerald-50/80 p-4"
                  >
                    <p className="text-sm font-semibold text-emerald-950">
                      {String(match.title || "Untitled match")}
                    </p>
                    <p className="mt-1 text-xs font-medium uppercase tracking-[0.16em] text-emerald-700">
                      {String(match.label || "Unlabeled")} • similarity{" "}
                      {String(match.similarity || "n/a")}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-emerald-950/80">
                      {truncate(String(match.content || ""), 280)}
                    </p>
                  </div>
                ))
              ) : (
                <EmptyState text="No knowledge matches were stored for this run." />
              )}
            </div>
          </DetailSection>

          <DetailSection
            eyebrow="Tools"
            title="Available And Executed Tools"
            description="The left side is what the model could call. The right side is what it actually called."
          >
            <div className="grid gap-4">
              <div className="rounded-[24px] border border-violet-200 bg-violet-50/80 p-4">
                <p className="text-sm font-semibold text-violet-950">
                  Available tools
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {trace.availableTools.map((tool) => (
                    <span
                      key={tool.name}
                      className="inline-flex rounded-full bg-violet-950 px-3 py-1 text-xs font-semibold text-violet-50"
                    >
                      {tool.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-950">
                  Executed tools
                </p>
                <div className="mt-3 grid gap-3">
                  {trace.executedTools.length > 0 ? (
                    trace.executedTools.map((tool, index) => (
                      <div
                        key={`${tool.name}-${index}`}
                        className="rounded-[20px] border border-slate-200 bg-white p-4"
                      >
                        <p className="text-sm font-semibold text-slate-950">
                          {tool.name}
                        </p>
                        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs leading-6 text-slate-700">
                          {JSON.stringify(tool.arguments, null, 2)}
                        </pre>
                      </div>
                    ))
                  ) : (
                    <EmptyState text="This run did not record any executed tool calls." />
                  )}
                </div>
              </div>
            </div>
          </DetailSection>

          <DetailSection
            eyebrow="Outcome"
            title="Final Reply And Diagnostics"
            description="This is the final stored outcome of the run."
          >
            <div className="grid gap-4">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2">
                  {trace.status === "FAILED" ? (
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <p className="text-sm font-semibold text-slate-950">
                    Final reply
                  </p>
                </div>
                <p className="mt-3 text-sm leading-7 text-slate-700">
                  {trace.finalReplyText || "No final reply text was stored."}
                </p>
              </div>

              {trace.errorMessage ? (
                <div className="rounded-[24px] border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                  <p className="font-semibold">
                    Failure stage: {trace.errorStage || "Unknown"}
                  </p>
                  <p className="mt-2 leading-6">{trace.errorMessage}</p>
                </div>
              ) : null}

              <pre className="overflow-x-auto whitespace-pre-wrap rounded-[24px] border border-slate-200 bg-slate-950 p-5 text-xs leading-6 text-slate-100">
                {JSON.stringify(
                  {
                    finalPayload: trace.finalPayload,
                    diagnostics: trace.diagnostics,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </DetailSection>
        </div>
      </section>
    </div>
  );
}

function DetailSection({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/12 bg-slate-950/60 px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-white">{value}</p>
    </div>
  );
}

function TraceMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-cyan-950/60">{label}</dt>
      <dd className="max-w-[62%] break-words text-right font-medium">{value}</dd>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[20px] border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
      {text}
    </div>
  );
}

function edge(source: string, target: string): Edge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, width: 24, height: 24 },
    style: {
      stroke: "rgba(148,163,184,0.58)",
      strokeWidth: 2,
    },
  };
}

function miniMapColor(tone: AgentBlueprintNodeData["tone"]) {
  switch (tone) {
    case "cyan":
      return "#0891b2";
    case "amber":
      return "#d97706";
    case "violet":
      return "#7c3aed";
    case "emerald":
      return "#059669";
    case "rose":
      return "#e11d48";
    default:
      return "#0f172a";
  }
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength)}...`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function describeFallback(trace: AgentTurnTraceDetail) {
  if (trace.usedTechnicalFallback) {
    return "technical fallback";
  }
  if (trace.usedDirectAiFallback) {
    return "direct AI fallback";
  }
  return "none";
}

function readTraceMemory(trace: AgentTurnTraceDetail) {
  const candidate = trace.diagnostics?.priyaMemory;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return null;
  }

  const record = candidate as Record<string, unknown>;
  return {
    sessionKey: readString(record.sessionKey) || "not recorded",
    hasDurableSummary: Boolean(record.hasDurableSummary),
    knownPreferenceKeys: Array.isArray(record.knownPreferenceKeys)
      ? record.knownPreferenceKeys.map(String)
      : [],
    openQuestionCount: readNumber(record.openQuestionCount),
    recentMessageCount: readNumber(record.recentMessageCount),
    hasLastAssistantAction: Boolean(record.hasLastAssistantAction),
  };
}

type TraceProgressEntry = {
  at: string;
  stage: string;
  status: string;
  message: string | null;
  details: Record<string, unknown> | null;
};

function readTraceProgress(trace: AgentTurnTraceDetail): TraceProgressEntry[] {
  const value = trace.diagnostics?.progress;
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) =>
      entry && typeof entry === "object" && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : null
    )
    .filter((entry): entry is Record<string, unknown> => Boolean(entry))
    .map((entry) => ({
      at: readString(entry.at) || "",
      stage: readString(entry.stage) || "unknown_stage",
      status: readString(entry.status) || "unknown",
      message: readString(entry.message),
      details:
        entry.details && typeof entry.details === "object" && !Array.isArray(entry.details)
          ? (entry.details as Record<string, unknown>)
          : null,
    }))
    .filter((entry) => entry.at);
}

function progressStatusClass(status: string) {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800";
    case "started":
      return "bg-cyan-100 text-cyan-800";
    case "failed":
      return "bg-rose-100 text-rose-800";
    case "skipped":
      return "bg-amber-100 text-amber-800";
    case "deferred":
      return "bg-violet-100 text-violet-800";
    default:
      return "bg-slate-200 text-slate-700";
  }
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
