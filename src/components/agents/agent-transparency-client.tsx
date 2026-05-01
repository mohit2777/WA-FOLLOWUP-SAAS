"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  default as ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  type Edge,
  MarkerType,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  ArrowLeft,
  Loader2,
  MessageSquare,
  PhoneCall,
  RefreshCw,
} from "lucide-react";

import AgentBlueprintNode, {
  type AgentBlueprintNodeData,
} from "@/components/agents/agent-blueprint-node";
import type {
  AgentTransparencyPayload,
  TransparencyAgentId,
} from "@/lib/agent-transparency";
import { cn, truncate } from "@/lib/utils";

type LeadOption = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string;
  status: string;
};

const nodeTypes = {
  blueprint: AgentBlueprintNode,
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

export default function AgentTransparencyClient({
  agentId,
}: {
  agentId: TransparencyAgentId;
}) {
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [payload, setPayload] = useState<AgentTransparencyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [leadResponse, payloadResponse] = await Promise.all([
          fetch("/api/leads?limit=100", { cache: "no-store" }),
          fetch(`/api/agents/${agentId}`, { cache: "no-store" }),
        ]);

        const leadData = await leadResponse.json();
        const payloadData = await payloadResponse.json();

        if (!leadResponse.ok) {
          throw new Error(leadData.error || "Failed to load leads");
        }
        if (!payloadResponse.ok) {
          throw new Error(payloadData.error || "Failed to load agent details");
        }

        if (!active) {
          return;
        }

        setLeads(Array.isArray(leadData.leads) ? leadData.leads : []);
        setPayload(payloadData);
        setSelectedLeadId(payloadData.lead?.id || "");
      } catch (loadError) {
        if (!active) {
          return;
        }
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load agent details"
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [agentId]);

  async function refreshPayload(leadId?: string) {
    setRefreshing(true);
    setError("");

    try {
      const url = leadId
        ? `/api/agents/${agentId}?leadId=${encodeURIComponent(leadId)}`
        : `/api/agents/${agentId}`;
      const response = await fetch(url, { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to refresh agent details");
      }

      setPayload(data);
      setSelectedLeadId(leadId || "");
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Failed to refresh agent details"
      );
    } finally {
      setRefreshing(false);
    }
  }

  const selectedLeadLabel = useMemo(() => {
    if (!selectedLeadId) {
      return "No lead selected";
    }

    const lead = leads.find((item) => item.id === selectedLeadId);
    if (!lead) {
      return "Selected lead is outside the current list";
    }

    return `${lead.name || lead.whatsappName || lead.whatsappPhone} (${lead.status})`;
  }, [leads, selectedLeadId]);

  const graph = useMemo(() => {
    if (!payload) {
      return { nodes: [] as Node<AgentBlueprintNodeData>[], edges: [] as Edge[] };
    }

    return buildBlueprintGraph(payload);
  }, [payload]);

  if (loading) {
    return <div className="h-[760px] animate-pulse rounded-[32px] bg-card" />;
  }

  if (!payload) {
    return (
      <div className="rounded-[32px] border border-rose-200 bg-rose-50 p-8">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-rose-700">
              Agent Transparency
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-rose-950">
              This agent could not be loaded
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-800/80">
              {error || "The dedicated agent view is unavailable right now."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/agents"
              className="inline-flex items-center gap-2 rounded-full bg-rose-950 px-4 py-2 text-sm font-medium text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Agents
            </Link>
            <button
              onClick={() => void refreshPayload(selectedLeadId || undefined)}
              className="inline-flex items-center gap-2 rounded-full border border-rose-300 px-4 py-2 text-sm font-medium text-rose-900"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ChannelIcon =
    payload.agent.channel === "VAPI" ? PhoneCall : MessageSquare;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.16),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(124,58,237,0.14),_transparent_34%),linear-gradient(135deg,_#020617,_#111827_58%,_#1e293b)] p-6 text-white shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:p-8">
        <div className="absolute inset-y-0 right-0 hidden w-80 bg-[linear-gradient(180deg,rgba(255,255,255,0.10),transparent)] md:block" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <Link
              href="/dashboard/agents"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.22em] text-white/80 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Agents
            </Link>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/90">
                <ChannelIcon className="h-4 w-4" />
                {payload.agent.channel}
              </span>
              <span className="inline-flex rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-white/70">
                {formatTokenLabel(payload.agent.executionMode)}
              </span>
              <span className="inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-100">
                {payload.model.provider || "No provider"} /{" "}
                {payload.model.model || "No model"}
              </span>
            </div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              {payload.agent.name}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">
              {payload.agent.summary}
            </p>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <StatChip
                label="Prompt Surface"
                value={payload.systemPrompt.layers.length.toString()}
                helper="Layered prompt sections"
              />
              <StatChip
                label="Tool Surfaces"
                value={payload.tools.length.toString()}
                helper="Policy, server, and callable paths"
              />
              <StatChip
                label="Knowledge Docs"
                value={payload.connectedKnowledge.documents.length.toString()}
                helper={
                  payload.connectedKnowledge.enabled
                    ? "Connected to this agent path"
                    : "Shared KB gate is disabled"
                }
              />
            </div>
          </div>

          <div className="w-full max-w-md rounded-[28px] border border-white/12 bg-white/6 p-5 backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/60">
              Runtime Preview
            </p>
            <p className="mt-3 text-sm leading-6 text-white/78">
              Pick a lead to render the live context blocks this agent receives.
            </p>

            <div className="mt-5">
              <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/55">
                Lead Context
              </label>
              <select
                value={selectedLeadId}
                onChange={(event) => {
                  const nextLeadId = event.target.value;
                  setSelectedLeadId(nextLeadId);
                  void refreshPayload(nextLeadId || undefined);
                }}
                className="mt-2 w-full rounded-2xl border border-white/12 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none ring-0"
              >
                <option value="">No lead selected</option>
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name || lead.whatsappName || lead.whatsappPhone} -{" "}
                    {lead.status}
                  </option>
                ))}
              </select>
              <p className="mt-3 text-xs leading-5 text-white/60">
                Current selection: {selectedLeadLabel}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => void refreshPayload(selectedLeadId || undefined)}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                {refreshing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Refresh View
              </button>
              <span className="inline-flex items-center rounded-full border border-white/12 px-4 py-2 text-xs font-medium uppercase tracking-[0.18em] text-white/60">
                One page, one agent
              </span>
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
              Node Map
            </p>
            <h2 className="mt-2 text-2xl font-semibold">Execution Blueprint</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
              Prompt layers, runtime inputs, connected knowledge, tool surfaces,
              and outputs are mapped as separate nodes so the execution path is
              visible instead of implied.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            {[
              ["Prompt layer", "slate"],
              ["Runtime context", "cyan"],
              ["Knowledge", "emerald"],
              ["Tool surface", "violet"],
              ["Output", "rose"],
            ].map(([label, tone]) => (
              <span
                key={label}
                className={cn(
                  "rounded-full px-3 py-1.5",
                  toneBadgeClasses[tone]
                )}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 h-[720px] overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,_rgba(2,6,23,0.92),_rgba(15,23,42,0.84))]">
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
            eyebrow="Rendered"
            title="Full System Prompt"
            description="This is the current prompt text the agent will run with. For Vapi, it becomes the rendered lead-specific prompt after variable substitution when a lead is selected."
          >
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-[24px] border border-slate-200 bg-slate-950 p-5 text-xs leading-6 text-slate-100">
              {payload.systemPrompt.rendered}
            </pre>
          </DetailSection>

          <DetailSection
            eyebrow="Prompt Stack"
            title="Layered Prompt Parts"
            description="Each layer below is a real part of the prompt composition chain, color-coded by source so you can distinguish what is user-configurable, workspace-driven, or server-enforced."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              {payload.systemPrompt.layers.map((layer, index) => (
                <SurfaceCard
                  key={layer.id}
                  tone={layer.contrastTone}
                  title={`${index + 1}. ${layer.title}`}
                  kicker={layer.source}
                  content={layer.content}
                  footer={formatTokenLabel(layer.kind)}
                />
              ))}
            </div>
          </DetailSection>
        </div>

        <div className="space-y-6">
          <DetailSection
            eyebrow="Runtime"
            title="Live Inputs"
            description="These blocks are not static prompt text. They are assembled per lead and fed into the agent at runtime."
          >
            <div className="space-y-4">
              {payload.runtimeBlocks.map((block) => (
                <SurfaceCard
                  key={block.id}
                  tone={block.contrastTone}
                  title={block.title}
                  kicker={formatTokenLabel(block.kind)}
                  content={block.content}
                  footer={block.note}
                />
              ))}
            </div>
          </DetailSection>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr,0.9fr]">
        <DetailSection
          eyebrow="Tooling"
          title="Tool Surfaces And Action Paths"
          description="This separates real model-callable tools from policy-only guidance and server-side post-processing, which is where most of the architectural confusion usually comes from."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            {payload.tools.map((tool) => (
              <article
                key={tool.id}
                className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-950 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
                    {formatTokenLabel(tool.kind)}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]",
                      tool.availability === "enabled"
                        ? "bg-emerald-100 text-emerald-700"
                        : tool.availability === "disabled"
                          ? "bg-rose-100 text-rose-700"
                          : tool.availability === "conditional"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-slate-100 text-slate-700"
                    )}
                  >
                    {formatTokenLabel(tool.availability)}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-950">
                  {tool.name}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {tool.description}
                </p>
                <dl className="mt-4 space-y-3 text-sm text-slate-700">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      Trigger
                    </dt>
                    <dd className="mt-1 leading-6">{tool.trigger}</dd>
                  </div>
                  {tool.endpoint ? (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Endpoint
                      </dt>
                      <dd className="mt-1 break-all font-mono text-xs leading-6">
                        {tool.endpoint}
                      </dd>
                    </div>
                  ) : null}
                  {tool.guardrail ? (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Guardrail
                      </dt>
                      <dd className="mt-1 leading-6">{tool.guardrail}</dd>
                    </div>
                  ) : null}
                </dl>
              </article>
            ))}
          </div>
        </DetailSection>

        <div className="space-y-6">
          <DetailSection
            eyebrow="Knowledge"
            title="Connected Knowledge Bases"
            description="These documents and labels are what the shared retrieval layer can expose to the relevant agents."
          >
            <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                    Retrieval Status
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">
                    {payload.connectedKnowledge.enabled
                      ? "Connected to orchestration"
                      : "Disabled at orchestration layer"}
                  </h3>
                </div>
                <div className="rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                  {payload.connectedKnowledge.documents.length} docs
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {(payload.connectedKnowledge.labels.length > 0
                  ? payload.connectedKnowledge.labels
                  : ["No labels configured"]).map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700"
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-5 space-y-3">
                {payload.connectedKnowledge.documents.length > 0 ? (
                  payload.connectedKnowledge.documents.map((document) => (
                    <div
                      key={document.id}
                      className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-950 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
                          {document.status}
                        </span>
                        <span className="rounded-full border border-slate-200 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">
                          {document.sourceType}
                        </span>
                      </div>
                      <h4 className="mt-3 text-sm font-semibold text-slate-950">
                        {document.title}
                      </h4>
                      <p className="mt-1 text-sm text-slate-600">
                        {document.label || "No label"}{" "}
                        {document.guide ? `- ${document.guide}` : ""}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-[22px] border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
                    No knowledge documents are connected yet.
                  </div>
                )}
              </div>
            </div>
          </DetailSection>

          <DetailSection
            eyebrow="Operator Notes"
            title="What This Agent Actually Does"
            description="These notes call out the parts of the architecture that are easiest to misunderstand when you only look at settings or prompts."
          >
            <div className="space-y-3">
              {payload.notes.map((note) => (
                <div
                  key={note}
                  className="rounded-[22px] border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-700 shadow-sm"
                >
                  {note}
                </div>
              ))}
            </div>
          </DetailSection>
        </div>
      </section>
    </div>
  );
}

function buildBlueprintGraph(payload: AgentTransparencyPayload) {
  const nodes: Node<AgentBlueprintNodeData>[] = [];
  const edges: Edge[] = [];
  const arrow = { type: MarkerType.ArrowClosed, width: 20, height: 20 };

  const promptStartX = 340;
  const promptGap = 320;
  const modelX = promptStartX + payload.systemPrompt.layers.length * promptGap + 100;
  const toolsX = modelX + 380;
  const outputX = toolsX + 360;
  const runtimeStartX = promptStartX + 80;
  const runtimeGap = 280;
  const promptY = 80;
  const modelY = 180;
  const runtimeY = 430;

  nodes.push({
    id: "trigger",
    type: "blueprint",
    position: { x: 40, y: modelY },
    data: {
      category: "Trigger",
      title: payload.agent.shortLabel,
      subtitle: payload.agent.channel === "VAPI" ? "Voice assistant path" : "WhatsApp path",
      bullets: [
        truncate(payload.agent.summary, 110),
        payload.lead
          ? `Lead preview: ${payload.lead.name} (${payload.lead.status})`
          : "Lead-specific runtime data is optional. Select a lead to inspect it.",
      ],
      tone: "slate",
    },
  });

  payload.systemPrompt.layers.forEach((layer, index) => {
    const nodeId = `prompt-${layer.id}`;
    const previousId = index === 0 ? "trigger" : `prompt-${payload.systemPrompt.layers[index - 1].id}`;

    nodes.push({
      id: nodeId,
      type: "blueprint",
      position: { x: promptStartX + index * promptGap, y: promptY },
      data: {
        category: "Prompt Layer",
        title: layer.title,
        subtitle: formatTokenLabel(layer.kind),
        bullets: previewBullets(layer.content, 3, 110),
        footnote: layer.source,
        tone: layer.contrastTone as AgentBlueprintNodeData["tone"],
      },
    });

    edges.push(
      createEdge(previousId, nodeId, {
        markerEnd: arrow,
        style: { stroke: "#8b5cf6", strokeWidth: 2.2 },
      })
    );
  });

  nodes.push({
    id: "knowledge",
    type: "blueprint",
    position: { x: modelX - 120, y: runtimeY },
    data: {
      category: "Knowledge",
      title: "Connected Knowledge Base",
      subtitle: payload.connectedKnowledge.enabled
        ? "Shared retrieval path enabled"
        : "Shared retrieval path disabled",
      bullets: [
        `${payload.connectedKnowledge.documents.length} document(s) linked`,
        payload.connectedKnowledge.labels.length > 0
          ? `Labels: ${payload.connectedKnowledge.labels.slice(0, 3).join(", ")}`
          : "No labels configured yet",
      ],
      tone: "emerald",
    },
  });

  payload.runtimeBlocks.forEach((block, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);

    nodes.push({
      id: `runtime-${block.id}`,
      type: "blueprint",
      position: {
        x: runtimeStartX + column * runtimeGap,
        y: runtimeY + row * 200,
      },
      data: {
        category: "Runtime Input",
        title: block.title,
        subtitle: formatTokenLabel(block.kind),
        bullets: previewBullets(block.content, 3, 105),
        footnote: block.note,
        tone: block.contrastTone as AgentBlueprintNodeData["tone"],
      },
    });

    edges.push(
      createEdge(`runtime-${block.id}`, "model", {
        markerEnd: arrow,
        style: { stroke: "#22d3ee", strokeWidth: 1.9, strokeDasharray: "7 5" },
      })
    );
  });

  nodes.push({
    id: "model",
    type: "blueprint",
    position: { x: modelX, y: modelY },
    data: {
      category: "Model",
      title: payload.model.model || "No model configured",
      subtitle: payload.model.provider || "No provider configured",
      bullets: [
        formatTokenLabel(payload.agent.executionMode),
        truncate(payload.agent.promptSurface, 110),
      ],
      footnote: `Output mode: ${payload.agent.outputMode}`,
      tone: "cyan",
    },
  });

  edges.push(
    createEdge(
      `prompt-${payload.systemPrompt.layers[payload.systemPrompt.layers.length - 1].id}`,
      "model",
      {
        markerEnd: arrow,
        style: { stroke: "#14b8a6", strokeWidth: 2.2 },
      }
    )
  );
  edges.push(
    createEdge("knowledge", "model", {
      markerEnd: arrow,
      style: { stroke: "#10b981", strokeWidth: 1.9, strokeDasharray: "6 6" },
    })
  );

  const toolStartY = Math.max(20, modelY - ((payload.tools.length - 1) * 150) / 2);

  payload.tools.forEach((tool, index) => {
    const nodeId = `tool-${tool.id}`;

    nodes.push({
      id: nodeId,
      type: "blueprint",
      position: { x: toolsX, y: toolStartY + index * 150 },
      data: {
        category: tool.modelCallable ? "Callable Tool" : "Tool Surface",
        title: tool.name,
        subtitle: `${formatTokenLabel(tool.kind)} / ${formatTokenLabel(tool.availability)}`,
        bullets: [
          truncate(tool.description, 115),
          `Trigger: ${truncate(tool.trigger, 80)}`,
        ],
        footnote: tool.endpoint || tool.guardrail,
        tone: tool.modelCallable ? "violet" : "rose",
      },
    });

    edges.push(
      createEdge("model", nodeId, {
        markerEnd: arrow,
        style: {
          stroke: tool.modelCallable ? "#8b5cf6" : "#fb7185",
          strokeWidth: 2,
        },
      })
    );
    edges.push(
      createEdge(nodeId, "output", {
        markerEnd: arrow,
        style: {
          stroke: tool.modelCallable ? "#8b5cf6" : "#fb7185",
          strokeWidth: 1.7,
          strokeDasharray: tool.modelCallable ? undefined : "6 5",
        },
      })
    );
  });

  nodes.push({
    id: "output",
    type: "blueprint",
    position: { x: outputX, y: modelY },
    data: {
      category: "Output",
      title: "Observed Outcome",
      subtitle: payload.agent.shortLabel,
      bullets: [
        truncate(payload.agent.outputMode, 105),
        payload.lead
          ? `Lead status in preview: ${payload.lead.status}`
          : "No lead selected for runtime preview",
      ],
      footnote: "The orchestrator or provider executes the final action path after the model completes.",
      tone: "rose",
    },
  });

  edges.push(
    createEdge("model", "output", {
      markerEnd: arrow,
      style: { stroke: "#f43f5e", strokeWidth: 2.3 },
    })
  );

  return { nodes, edges };
}

function createEdge(
  source: string,
  target: string,
  partial: Partial<Edge> = {}
): Edge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    type: "smoothstep",
    animated: false,
    ...partial,
  };
}

function previewBullets(content: string, maxLines: number, maxLength: number) {
  const lines = content
    .split("\n")
    .map((line) => line.replace(/^\s*[-*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, maxLines)
    .map((line) => truncate(line, maxLength));

  return lines.length > 0 ? lines : ["No detail captured in this layer."];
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
    case "slate":
    default:
      return "#0f172a";
  }
}

function formatTokenLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function StatChip({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="rounded-[24px] border border-white/12 bg-white/6 px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/55">
        {label}
      </p>
      <p className="mt-3 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs leading-5 text-white/60">{helper}</p>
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
  children: ReactNode;
}) {
  return (
    <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
          {eyebrow}
        </p>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function SurfaceCard({
  tone,
  title,
  kicker,
  content,
  footer,
}: {
  tone: string;
  title: string;
  kicker: string;
  content: string;
  footer?: string;
}) {
  return (
    <article
      className={cn(
        "rounded-[26px] border p-5 shadow-sm",
        toneCardClasses[tone] || toneCardClasses.slate
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]",
            toneBadgeClasses[tone] || toneBadgeClasses.slate
          )}
        >
          {kicker}
        </span>
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-950">{title}</h3>
      <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-[20px] bg-white/70 p-4 text-xs leading-6 text-slate-800">
        {content}
      </pre>
      {footer ? (
        <p className="mt-4 text-sm leading-6 text-slate-600">{footer}</p>
      ) : null}
    </article>
  );
}
