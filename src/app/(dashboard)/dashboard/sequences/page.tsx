"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  GitBranch,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Star,
  TriangleAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  buildSequenceNodesFromFlowNodes,
  type SequenceFlowNode,
} from "@/lib/sequences/validation";
import {
  getSequenceCreateTemplate,
  SEQUENCE_CREATE_TEMPLATES,
  type RealEstateSequenceTemplateKey,
} from "@/lib/real-estate/sequence-templates";

interface Sequence {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { enrollments: number; nodes: number };
  validation?: {
    isReady: boolean;
    errorCount: number;
    warningCount: number;
  };
}

type ApiError = {
  error?: string;
  validation?: {
    errors?: Array<{ message: string }>;
  };
};

export default function SequencesPage() {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [creatingPending, setCreatingPending] = useState(false);
  const [togglePendingId, setTogglePendingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [selectedTemplateKey, setSelectedTemplateKey] =
    useState<RealEstateSequenceTemplateKey>("new_lead_no_reply");

  useEffect(() => {
    void loadSequences();
  }, []);

  const stats = useMemo(() => {
    const activeCount = sequences.filter((sequence) => sequence.isActive).length;
    const readyCount = sequences.filter(
      (sequence) => sequence.validation?.isReady
    ).length;
    const defaultCount = sequences.filter((sequence) => sequence.isDefault).length;
    const enrolledCount = sequences.reduce(
      (total, sequence) => total + sequence._count.enrollments,
      0
    );

    return {
      total: sequences.length,
      activeCount,
      readyCount,
      defaultCount,
      enrolledCount,
    };
  }, [sequences]);

  async function loadSequences(showRefreshSpinner = false) {
    if (showRefreshSpinner) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      setLoadError(null);
      const res = await fetch("/api/sequences", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Failed to load sequences.");
      }

      setSequences(Array.isArray(data) ? data : []);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load sequences.";
      setLoadError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function createSequence() {
    if (creatingPending) return;

    const selectedTemplate = getSequenceCreateTemplate(selectedTemplateKey);
    const sequenceName = newName.trim() || selectedTemplate.name;
    if (!sequenceName) return;

    setCreatingPending(true);
    try {
      const flowData = selectedTemplate.flowData;
      const sequenceNodes = buildSequenceNodesFromFlowNodes(
        flowData.nodes as SequenceFlowNode[]
      );
      const res = await fetch("/api/sequences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sequenceName,
          description: selectedTemplate.description,
          flowData,
          nodes: sequenceNodes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to create sequence.");
      }

      toast.success("Sequence created.");
      setNewName("");
      setSelectedTemplateKey("new_lead_no_reply");
      setCreating(false);
      await loadSequences(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create sequence."
      );
    } finally {
      setCreatingPending(false);
    }
  }

  async function toggleActive(sequence: Sequence) {
    if (togglePendingId) return;

    setTogglePendingId(sequence.id);
    try {
      const res = await fetch(`/api/sequences/${sequence.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !sequence.isActive }),
      });
      const data = (await res.json()) as ApiError;

      if (!res.ok) {
        const validationMessage = data.validation?.errors?.[0]?.message;
        throw new Error(
          data.error || validationMessage || "Failed to update sequence."
        );
      }

      toast.success(sequence.isActive ? "Sequence paused." : "Sequence activated.");
      await loadSequences(true);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update sequence."
      );
    } finally {
      setTogglePendingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Follow-up Sequences</h1>
          <p className="text-muted-foreground">
            Build the exact follow-up flow your automation can safely run in production.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadSequences(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            New Sequence
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Sequences" value={stats.total} icon={GitBranch} />
        <StatCard label="Active Now" value={stats.activeCount} icon={Play} />
        <StatCard label="Ready to Activate" value={stats.readyCount} icon={Star} />
        <StatCard label="Total Enrollments" value={stats.enrolledCount} icon={Users} />
      </div>

      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border bg-card p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Create Sequence</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Start from a safe real-estate template, then adjust the nodes in the builder.
            </p>
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={getSequenceCreateTemplate(selectedTemplateKey).name}
              className="mt-4 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none ring-0 transition focus:border-primary"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void createSequence();
                }
              }}
            />
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {SEQUENCE_CREATE_TEMPLATES.map((template) => {
                const selected = selectedTemplateKey === template.key;
                return (
                  <button
                    key={template.key}
                    type="button"
                    onClick={() => setSelectedTemplateKey(template.key)}
                    className={`rounded-xl border p-4 text-left transition hover:border-primary/60 hover:bg-accent ${
                      selected ? "border-primary bg-primary/5" : "bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{template.name}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {template.description}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          selected
                            ? "bg-primary text-primary-foreground"
                            : "bg-accent text-muted-foreground"
                        }`}
                      >
                        {template.badge}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                      <span>{template.flowData.nodes.length} nodes</span>
                      <span>{template.flowData.edges.length} links</span>
                      {template.recommendedDefault ? (
                        <span>recommended default</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => {
                  if (creatingPending) return;
                  setCreating(false);
                  setNewName("");
                  setSelectedTemplateKey("new_lead_no_reply");
                }}
                className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={() => void createSequence()}
                disabled={creatingPending}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creatingPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-xl border bg-card"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 h-5 w-5 text-destructive" />
            <div className="space-y-3">
              <div>
                <h2 className="font-semibold text-destructive">
                  Sequences could not be loaded
                </h2>
                <p className="text-sm text-muted-foreground">{loadError}</p>
              </div>
              <button
                onClick={() => void loadSequences(true)}
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          </div>
        </div>
      ) : sequences.length === 0 ? (
        <div className="rounded-xl border bg-card p-12 text-center">
          <GitBranch className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No sequences yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your first follow-up sequence to automate WhatsApp outreach and AI calls.
          </p>
          <button
            onClick={() => setCreating(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Create a Sequence
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {sequences.map((sequence) => {
            const notReady = sequence.validation && !sequence.validation.isReady;
            const pending = togglePendingId === sequence.id;

            return (
              <div
                key={sequence.id}
                className="rounded-xl border bg-card p-5 transition-shadow hover:shadow-sm"
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/dashboard/sequences/${sequence.id}`}
                        className="font-semibold hover:text-primary"
                      >
                        {sequence.name}
                      </Link>
                      {sequence.isDefault && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
                          <Star className="h-3 w-3" />
                          Default
                        </span>
                      )}
                      {notReady ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                          Needs fixes
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Ready
                        </span>
                      )}
                    </div>

                    {sequence.description ? (
                      <p className="text-sm text-muted-foreground">
                        {sequence.description}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span>{sequence._count.nodes} nodes</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {sequence._count.enrollments} enrolled
                      </span>
                      <span>
                        Updated {new Date(sequence.updatedAt).toLocaleDateString()}
                      </span>
                    </div>

                    {sequence.validation ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{sequence.validation.errorCount} blocking issues</span>
                        <span>{sequence.validation.warningCount} warnings</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => void toggleActive(sequence)}
                      disabled={pending}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        sequence.isActive
                          ? "bg-green-100 text-green-700 hover:bg-green-200"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {pending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : sequence.isActive ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      {sequence.isActive ? "Pause" : "Activate"}
                    </button>
                    <Link
                      href={`/dashboard/sequences/${sequence.id}`}
                      className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      Edit Flow
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof GitBranch;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
        <div className="rounded-lg bg-accent p-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
      </div>
    </div>
  );
}
