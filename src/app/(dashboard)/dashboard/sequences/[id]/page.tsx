"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import ReactFlow, {
  addEdge,
  Background,
  Connection,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
} from "reactflow";
import "reactflow/dist/style.css";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Clock,
  ExternalLink,
  FileCheck,
  Info,
  Loader2,
  MessageSquare,
  Pause,
  PhoneCall,
  Play,
  RefreshCw,
  Save,
  Send,
  Star,
  StopCircle,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import TriggerNode from "@/components/sequences/nodes/TriggerNode";
import WaitNode from "@/components/sequences/nodes/WaitNode";
import SendMessageNode from "@/components/sequences/nodes/SendMessageNode";
import ScheduledMessageNode from "@/components/sequences/nodes/ScheduledMessageNode";
import AICallNode from "@/components/sequences/nodes/AICallNode";
import EndNode from "@/components/sequences/nodes/EndNode";
import {
  buildSequenceNodesFromFlowNodes,
  SequenceValidationResult,
  validateSequenceDefinition,
} from "@/lib/sequences/validation";

const nodeTypes = {
  trigger: TriggerNode,
  wait: WaitNode,
  sendMessage: SendMessageNode,
  scheduledMessage: ScheduledMessageNode,
  aiCall: AICallNode,
  end: EndNode,
};

const toolboxItems = [
  {
    type: "wait",
    label: "Wait / Delay",
    icon: Clock,
    color: "bg-orange-100 text-orange-700",
  },
  {
    type: "sendMessage",
    label: "Send Message",
    icon: MessageSquare,
    color: "bg-blue-100 text-blue-700",
  },
  {
    type: "scheduledMessage",
    label: "Scheduled Message",
    icon: CalendarClock,
    color: "bg-teal-100 text-teal-700",
  },
  {
    type: "aiCall",
    label: "AI Phone Call",
    icon: PhoneCall,
    color: "bg-purple-100 text-purple-700",
  },
  {
    type: "end",
    label: "End",
    icon: StopCircle,
    color: "bg-red-100 text-red-700",
  },
] as const;

const defaultNodeData: Record<string, Record<string, any>> = {
  wait: { days: 0, hours: 1, minutes: 0, label: "Wait 1h" },
  sendMessage: {
    message: "Hey {{name}}, just following up!",
    label: "Send Message",
  },
  scheduledMessage: {
    days: 2,
    time: "11:00",
    message: "Hey {{name}}, following up!",
    label: "Scheduled Message",
  },
  aiCall: { label: "AI Phone Call" },
  end: { label: "End Sequence" },
};

type TemplateRecord = {
  id: string;
  name: string;
  displayName: string;
  status: string;
  category?: string;
  isPrebuilt?: boolean;
  rejectionReason?: string | null;
  bodyText?: string;
  metaTemplateId?: string | null;
  approvalAttemptCount?: number;
  lastSubmittedAt?: string | null;
  lastSyncedAt?: string | null;
  metadata?: Record<string, unknown> | null;
  variables?: Array<{ name: string; description: string; example: string }>;
  learningEntries?: Array<{
    id: string;
    source: string;
    title: string;
    lesson: string;
    correction?: string | null;
    rejectionReason?: string | null;
    metadata?: Record<string, unknown> | null;
    createdAt: string;
  }>;
};

type SequenceRecord = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  flowData: {
    nodes?: Node[];
    edges?: Edge[];
  };
  enrollments: Array<{
    id: string;
    status: string;
    startedAt: string;
    lead: {
      id: string;
      name: string | null;
      whatsappPhone: string;
      status: string;
    };
  }>;
};

type SequenceResponse = {
  sequence?: SequenceRecord;
  validation?: SequenceValidationResult;
  error?: string;
};

type LoadSequenceResponse = SequenceRecord & {
  validation?: SequenceValidationResult;
};

let nodeCounter = 0;
const getNodeId = () => `node_${Date.now()}_${++nodeCounter}`;

function SequenceBuilderInner() {
  const params = useParams();
  const sequenceId = String(params.id);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [sequence, setSequence] = useState<SequenceRecord | null>(null);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusAction, setStatusAction] = useState<"activate" | "default" | null>(
    null
  );
  const [submittingTemplate, setSubmittingTemplate] = useState<string | null>(
    null
  );
  const [serverValidation, setServerValidation] =
    useState<SequenceValidationResult | null>(null);

  const localValidation = useMemo(
    () => validateSequenceDefinition({ flowData: { nodes, edges } }),
    [nodes, edges]
  );

  const loadSequence = useCallback(async (showRefreshSpinner = false) => {
    if (showRefreshSpinner) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      setLoadError(null);

      const [sequenceRes, templateRes] = await Promise.all([
        fetch(`/api/sequences/${sequenceId}`, { cache: "no-store" }),
        fetch("/api/templates", { cache: "no-store" }),
      ]);

      const rawSequenceData = (await sequenceRes.json()) as LoadSequenceResponse & {
        error?: string;
      };
      const templateData = await templateRes.json();

      if (!sequenceRes.ok) {
        throw new Error(
          rawSequenceData.error || "Failed to load this sequence."
        );
      }

      const sequenceData = rawSequenceData as LoadSequenceResponse;
      setSequence(sequenceData);
      setServerValidation(sequenceData.validation || null);
      setNodes(Array.isArray(sequenceData.flowData?.nodes) ? sequenceData.flowData.nodes : []);
      setEdges(Array.isArray(sequenceData.flowData?.edges) ? sequenceData.flowData.edges : []);
      setTemplates(Array.isArray(templateData) ? templateData : []);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load this sequence.";
      setLoadError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sequenceId, setEdges, setNodes]);

  useEffect(() => {
    void loadSequence();
  }, [loadSequence]);

  const onConnect = useCallback(
    (connection: Connection) => {
      const edge: Edge = {
        ...connection,
        id: `e_${connection.source}_${connection.target}_${Date.now()}`,
        type: "smoothstep",
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed },
      } as Edge;
      setEdges((currentEdges) => addEdge(edge, currentEdges));
    },
    [setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData("application/reactflow");
      if (!type) return;

      const bounds = reactFlowWrapper.current?.getBoundingClientRect();
      if (!bounds) return;

      const position = {
        x: event.clientX - bounds.left - 100,
        y: event.clientY - bounds.top - 25,
      };

      const newNode: Node = {
        id: getNodeId(),
        type,
        position,
        data: { ...defaultNodeData[type] },
      };

      setNodes((currentNodes) => currentNodes.concat(newNode));
    },
    [setNodes]
  );

  const updateNodeData = (targetNodeId: string, data: Record<string, any>) => {
    setNodes((currentNodes) =>
      currentNodes.map((node) =>
        node.id === targetNodeId ? { ...node, data: { ...node.data, ...data } } : node
      )
    );
    setSelectedNode((currentNode) =>
      currentNode?.id === targetNodeId
        ? { ...currentNode, data: { ...currentNode.data, ...data } }
        : currentNode
    );
  };

  const deleteNode = (targetNodeId: string) => {
    setNodes((currentNodes) =>
      currentNodes.filter((node) => node.id !== targetNodeId)
    );
    setEdges((currentEdges) =>
      currentEdges.filter(
        (edge) => edge.source !== targetNodeId && edge.target !== targetNodeId
      )
    );
    setSelectedNode(null);
  };

  const onNodeClick = useCallback((_: unknown, node: Node) => {
    setSelectedNode(node);
  }, []);

  async function syncTemplatesForNode(templateId?: string | null) {
    const templateRes = await fetch("/api/templates", { cache: "no-store" });
    const templateData = await templateRes.json();
    if (!Array.isArray(templateData)) return;

    setTemplates(templateData);
    if (templateId) {
      const nextTemplate = templateData.find(
        (template) => template.id === templateId
      );
      if (nextTemplate && selectedNode) {
        updateNodeData(selectedNode.id, {
          templateStatus: nextTemplate.status,
          templateDisplayName: nextTemplate.displayName,
          templateName: nextTemplate.name,
        });
      }
    }
  }

  async function persistSequence(
    payload: Record<string, unknown>,
    actionLabel: string
  ) {
    const sequenceNodes = buildSequenceNodesFromFlowNodes(nodes as any);
    const res = await fetch(`/api/sequences/${sequenceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        flowData: { nodes, edges },
        nodes: sequenceNodes,
        ...payload,
      }),
    });

    const data = (await res.json()) as SequenceResponse;
    if (!res.ok) {
      setServerValidation(data.validation || null);
      const validationMessage = data.validation?.errors?.[0]?.message;
      throw new Error(data.error || validationMessage || `Failed to ${actionLabel}.`);
    }

    if (data.sequence) {
      setSequence((current) => ({
        ...(current || (data.sequence as SequenceRecord)),
        ...data.sequence,
      }));
    }
    setServerValidation(data.validation || null);
    return data;
  }

  async function saveSequence() {
    if (saving) return;
    setSaving(true);
    try {
      await persistSequence({}, "save the sequence");
      toast.success("Sequence saved.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save the sequence."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive() {
    if (!sequence || statusAction) return;
    setStatusAction("activate");
    try {
      const nextActiveState = !sequence.isActive;
      await persistSequence({ isActive: nextActiveState }, "update the sequence");
      setSequence((current) =>
        current ? { ...current, isActive: nextActiveState } : current
      );
      toast.success(nextActiveState ? "Sequence activated." : "Sequence paused.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update the sequence."
      );
    } finally {
      setStatusAction(null);
    }
  }

  async function setAsDefault() {
    if (!sequence || statusAction) return;
    setStatusAction("default");
    try {
      await persistSequence({ isDefault: true }, "set the default sequence");
      setSequence((current) =>
        current ? { ...current, isDefault: true } : current
      );
      toast.success("Default sequence updated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to set the default sequence."
      );
    } finally {
      setStatusAction(null);
    }
  }

  if (loading) {
    return <div className="h-[calc(100vh-4rem)] animate-pulse rounded-xl bg-card" />;
  }

  if (loadError || !sequence) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-5 w-5 text-destructive" />
          <div className="space-y-3">
            <div>
              <h1 className="font-semibold text-destructive">
                Sequence builder could not be loaded
              </h1>
              <p className="text-sm text-muted-foreground">
                {loadError || "This sequence is unavailable right now."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => void loadSequence(true)}
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </button>
              <Link
                href="/dashboard/sequences"
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sequences
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col -m-6 lg:-m-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/sequences"
            className="rounded-lg p-1.5 hover:bg-accent"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-semibold">{sequence.name}</h1>
              {sequence.isDefault ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-medium text-yellow-700">
                  <Star className="h-3 w-3" />
                  Default
                </span>
              ) : null}
              {localValidation.isValid ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Graph ready
                </span>
              ) : (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
                  Fix before activation
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {nodes.length} nodes • {edges.length} connections
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void loadSequence(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          {!sequence.isDefault ? (
            <button
              onClick={() => void setAsDefault()}
              disabled={statusAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {statusAction === "default" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Star className="h-3.5 w-3.5" />
              )}
              Set Default
            </button>
          ) : null}
          <button
            onClick={() => void toggleActive()}
            disabled={statusAction !== null}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${
              sequence.isActive
                ? "bg-green-100 text-green-700"
                : "bg-gray-100 text-gray-700"
            }`}
          >
            {statusAction === "activate" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : sequence.isActive ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {sequence.isActive ? "Pause" : "Activate"}
          </button>
          <button
            onClick={() => void saveSequence()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-72 shrink-0 overflow-y-auto border-r bg-card p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Drag to add
          </p>
          <div className="space-y-2">
            {toolboxItems.map((item) => (
              <div
                key={item.type}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("application/reactflow", item.type);
                  event.dataTransfer.effectAllowed = "move";
                }}
                className={`flex cursor-grab items-center gap-2.5 rounded-lg border p-2.5 transition-shadow hover:shadow-sm active:cursor-grabbing ${item.color}`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="text-xs font-medium">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border bg-background p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Draft Readiness</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  localValidation.isValid
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {localValidation.isValid ? "Ready" : "Blocked"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Graph validation updates instantly as you edit the flow.
            </p>
            <ValidationList
              className="mt-3"
              title="Blocking Issues"
              items={localValidation.errors.map((issue) => issue.message)}
              tone="error"
              emptyLabel="No blocking issues in this draft."
            />
            <ValidationList
              className="mt-3"
              title="Warnings"
              items={localValidation.warnings.map((issue) => issue.message)}
              tone="warning"
              emptyLabel="No warnings in this draft."
            />
          </div>

          <div className="mt-4 rounded-xl border bg-background p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Workspace Checks</h2>
              <span className="text-[11px] text-muted-foreground">
                Last saved version
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Refreshes when you save or activate. This includes WhatsApp, Vapi, and template readiness.
            </p>
            <ValidationList
              className="mt-3"
              title="Runtime Issues"
              items={serverValidation?.errors.map((issue) => issue.message) || []}
              tone="error"
              emptyLabel="No runtime blockers were returned by the server."
            />
            <ValidationList
              className="mt-3"
              title="Runtime Warnings"
              items={serverValidation?.warnings.map((issue) => issue.message) || []}
              tone="warning"
              emptyLabel="No runtime warnings were returned by the server."
            />
          </div>

          <div className="mt-4 rounded-xl border bg-background p-3">
            <h2 className="text-sm font-semibold">Recent Enrollments</h2>
            <div className="mt-3 space-y-2">
              {sequence.enrollments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No leads have entered this sequence yet.
                </p>
              ) : (
                sequence.enrollments.slice(0, 6).map((enrollment) => (
                  <div key={enrollment.id} className="rounded-lg border p-2">
                    <p className="text-xs font-medium">
                      {enrollment.lead.name || enrollment.lead.whatsappPhone}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                      <span>{enrollment.status}</span>
                      <span>{enrollment.lead.status}</span>
                      <span>
                        {new Date(enrollment.startedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex-1" ref={reactFlowWrapper}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onNodeClick={onNodeClick}
            onPaneClick={() => setSelectedNode(null)}
            nodeTypes={nodeTypes}
            fitView
            defaultEdgeOptions={{
              type: "smoothstep",
              animated: true,
              markerEnd: { type: MarkerType.ArrowClosed },
            }}
          >
            <Background />
            <Controls />
            <MiniMap nodeStrokeWidth={3} zoomable pannable className="!border !bg-card" />
          </ReactFlow>
        </div>

        {selectedNode ? (
          <NodeConfigPanel
            selectedNode={selectedNode}
            templates={templates}
            submittingTemplate={submittingTemplate}
            updateNodeData={updateNodeData}
            deleteNode={deleteNode}
            closePanel={() => setSelectedNode(null)}
            syncTemplatesForNode={syncTemplatesForNode}
            setSubmittingTemplate={setSubmittingTemplate}
          />
        ) : null}
      </div>
    </div>
  );
}

function NodeConfigPanel({
  selectedNode,
  templates,
  submittingTemplate,
  updateNodeData,
  deleteNode,
  closePanel,
  syncTemplatesForNode,
  setSubmittingTemplate,
}: {
  selectedNode: Node;
  templates: TemplateRecord[];
  submittingTemplate: string | null;
  updateNodeData: (nodeId: string, data: Record<string, any>) => void;
  deleteNode: (nodeId: string) => void;
  closePanel: () => void;
  syncTemplatesForNode: (templateId?: string | null) => Promise<void>;
  setSubmittingTemplate: (value: string | null) => void;
}) {
  return (
    <div className="w-80 shrink-0 overflow-y-auto border-l bg-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Configure Node</h3>
        <button
          onClick={closePanel}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ×
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Label</label>
          <input
            type="text"
            value={selectedNode.data.label || ""}
            onChange={(event) =>
              updateNodeData(selectedNode.id, { label: event.target.value })
            }
            className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
          />
        </div>

        {selectedNode.type === "wait" ? (
          <WaitConfig selectedNode={selectedNode} updateNodeData={updateNodeData} />
        ) : null}

        {selectedNode.type === "sendMessage" ? (
          <SendMessageConfig
            selectedNode={selectedNode}
            templates={templates}
            submittingTemplate={submittingTemplate}
            updateNodeData={updateNodeData}
            syncTemplatesForNode={syncTemplatesForNode}
            setSubmittingTemplate={setSubmittingTemplate}
          />
        ) : null}

        {selectedNode.type === "scheduledMessage" ? (
          <ScheduledMessageConfig
            selectedNode={selectedNode}
            templates={templates}
            submittingTemplate={submittingTemplate}
            updateNodeData={updateNodeData}
            syncTemplatesForNode={syncTemplatesForNode}
            setSubmittingTemplate={setSubmittingTemplate}
          />
        ) : null}

        {selectedNode.type === "aiCall" ? (
          <div className="rounded-lg border border-purple-200 bg-purple-50 p-3">
            <p className="text-xs font-medium text-purple-800">
              AI Call behavior
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-purple-700">
              This node places a Vapi call and then ends the sequence. Any follow-up logic after the call should be handled by the call outcome and automation state, not another node.
            </p>
          </div>
        ) : null}

        {selectedNode.type !== "trigger" ? (
          <button
            onClick={() => deleteNode(selectedNode.id)}
            className="mt-4 w-full rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10"
          >
            Delete Node
          </button>
        ) : null}
      </div>
    </div>
  );
}

function WaitConfig({
  selectedNode,
  updateNodeData,
}: {
  selectedNode: Node;
  updateNodeData: (nodeId: string, data: Record<string, any>) => void;
}) {
  const updateWaitLabel = (days: number, hours: number, minutes: number) => {
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    return parts.length ? `Wait ${parts.join(" ")}` : "Wait";
  };

  return (
    <div className="space-y-3">
      {[
        { key: "days", label: "Days", min: 0, max: undefined },
        { key: "hours", label: "Hours", min: 0, max: 23 },
        { key: "minutes", label: "Minutes", min: 0, max: 59 },
      ].map((field) => (
        <div key={field.key}>
          <label className="text-xs font-medium text-muted-foreground">
            {field.label}
          </label>
          <input
            type="number"
            min={field.min}
            max={field.max}
            value={selectedNode.data[field.key] || 0}
            onChange={(event) => {
              const nextValue = Number.parseInt(event.target.value, 10) || 0;
              const days =
                field.key === "days" ? nextValue : selectedNode.data.days || 0;
              const hours =
                field.key === "hours" ? nextValue : selectedNode.data.hours || 0;
              const minutes =
                field.key === "minutes"
                  ? nextValue
                  : selectedNode.data.minutes || 0;
              updateNodeData(selectedNode.id, {
                [field.key]: nextValue,
                label: updateWaitLabel(days, hours, minutes),
              });
            }}
            className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
          />
        </div>
      ))}
    </div>
  );
}

function SendMessageConfig({
  selectedNode,
  templates,
  submittingTemplate,
  updateNodeData,
  syncTemplatesForNode,
  setSubmittingTemplate,
}: {
  selectedNode: Node;
  templates: TemplateRecord[];
  submittingTemplate: string | null;
  updateNodeData: (nodeId: string, data: Record<string, any>) => void;
  syncTemplatesForNode: (templateId?: string | null) => Promise<void>;
  setSubmittingTemplate: (value: string | null) => void;
}) {
  const currentTemplate = templates.find(
    (template) => template.id === selectedNode.data.templateId
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
        <p className="text-[10px] leading-relaxed text-blue-700">
          <strong>24-hour rule:</strong> Within 24 hours of the customer&apos;s last
          message you can send free text. After that, only approved Meta templates are
          reliable.
        </p>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground">
          WhatsApp Template
        </label>
        <select
          value={selectedNode.data.templateId || ""}
          onChange={(event) => {
            const nextTemplateId = event.target.value;
            if (!nextTemplateId) {
              updateNodeData(selectedNode.id, {
                templateId: null,
                templateName: null,
                templateDisplayName: null,
                templateStatus: null,
              });
              return;
            }

            const template = templates.find((item) => item.id === nextTemplateId);
            if (!template) return;

            updateNodeData(selectedNode.id, {
              templateId: template.id,
              templateName: template.name,
              templateDisplayName: template.displayName,
              templateStatus: template.status,
              label: template.displayName,
            });
          }}
          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
        >
          <option value="">None (free-text / AI only)</option>
          <optgroup label="Pre-built Templates">
            {templates
              .filter((template) => template.isPrebuilt)
              .map((template) => (
                <option key={template.id} value={template.id}>
                  {template.displayName} [{template.status}]
                </option>
              ))}
          </optgroup>
          {templates.filter((template) => !template.isPrebuilt).length > 0 ? (
            <optgroup label="Custom Templates">
              {templates
                .filter((template) => !template.isPrebuilt)
                .map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.displayName} [{template.status}]
                  </option>
                ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      {currentTemplate ? (
        <TemplateDetails
          template={currentTemplate}
          submittingTemplate={submittingTemplate}
          syncTemplatesForNode={syncTemplatesForNode}
          setSubmittingTemplate={setSubmittingTemplate}
        />
      ) : (
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Fallback Message <span className="font-normal">(used inside the 24-hour window)</span>
          </label>
          <textarea
            value={selectedNode.data.message || ""}
            onChange={(event) =>
              updateNodeData(selectedNode.id, { message: event.target.value })
            }
            rows={4}
            className="mt-1 w-full resize-none rounded-lg border bg-background px-2.5 py-1.5 text-sm"
            placeholder="Use {{name}} and {{company}} for personalization"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Variables: {"{{name}}"}, {"{{company}}"}
          </p>
          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2">
            <p className="text-[10px] text-amber-700">
              Without a template, this step can only send within the customer&apos;s 24-hour WhatsApp window.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function TemplateDetails({
  template,
  submittingTemplate,
  syncTemplatesForNode,
  setSubmittingTemplate,
}: {
  template: TemplateRecord;
  submittingTemplate: string | null;
  syncTemplatesForNode: (templateId?: string | null) => Promise<void>;
  setSubmittingTemplate: (value: string | null) => void;
}) {
  const statusColors: Record<string, string> = {
    APPROVED: "bg-green-100 text-green-700 border-green-300",
    REJECTED: "bg-red-100 text-red-700 border-red-300",
    PENDING: "bg-yellow-100 text-yellow-700 border-yellow-300",
    DRAFT: "bg-gray-100 text-gray-600 border-gray-300",
    PAUSED: "bg-orange-100 text-orange-700 border-orange-300",
    DISABLED: "bg-red-100 text-red-700 border-red-300",
  };
  const canCheckMeta = Boolean(template.metaTemplateId);

  return (
    <div className="space-y-3">
      <div
        className={`flex items-center justify-between rounded-lg border p-2 ${
          statusColors[template.status] || statusColors.DRAFT
        }`}
      >
        <div className="flex items-center gap-1.5">
          {template.status === "APPROVED" ? (
            <FileCheck className="h-3.5 w-3.5" />
          ) : template.status === "PENDING" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : template.status === "REJECTED" ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : null}
          <span className="text-xs font-medium">{template.status}</span>
        </div>
        <div className="flex gap-1">
          {template.status === "DRAFT" || template.status === "REJECTED" ? (
            <button
              onClick={async () => {
                setSubmittingTemplate(template.id);
                try {
                  const res = await fetch("/api/templates", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "submit",
                      templateId: template.id,
                    }),
                  });
                  const result = await res.json();
                  if (!res.ok || !result.success) {
                    throw new Error(result.error || "Template submission failed.");
                  }
                  toast.success("Template submitted to Meta.");
                  await syncTemplatesForNode(template.id);
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Failed to submit the template."
                  );
                } finally {
                  setSubmittingTemplate(null);
                }
              }}
              disabled={submittingTemplate === template.id}
              className="inline-flex items-center gap-1 rounded border bg-white px-2 py-0.5 text-[10px] font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submittingTemplate === template.id ? (
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
              ) : (
                <Send className="h-2.5 w-2.5" />
              )}
              Submit
            </button>
          ) : null}

          {canCheckMeta ? (
            <button
              onClick={async () => {
                try {
                  const res = await fetch("/api/templates", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "sync",
                      templateId: template.id,
                    }),
                  });
                  const result = await res.json();
                  if (!res.ok) {
                    throw new Error(result.error || "Failed to sync the template.");
                  }
                  toast.success(`Template status: ${result.status || "Unknown"}`);
                  await syncTemplatesForNode(template.id);
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : "Failed to sync the template."
                  );
                }
              }}
              className="inline-flex items-center gap-1 rounded border bg-white px-2 py-0.5 text-[10px] font-medium hover:bg-gray-50"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              Check Meta
            </button>
          ) : null}
        </div>
      </div>

      {template.status === "REJECTED" && template.rejectionReason ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-2">
          <p className="text-[10px] font-medium text-red-700">Rejection reason</p>
          <p className="mt-1 text-[10px] text-red-600">
            {template.rejectionReason}
          </p>
        </div>
      ) : null}

      <div>
        <label className="text-xs font-medium text-muted-foreground">
          Template Body
        </label>
        <div className="mt-1 rounded-lg border bg-gray-50 p-2.5 text-[11px] leading-relaxed text-gray-700 whitespace-pre-wrap">
          {template.bodyText}
        </div>
      </div>

      {template.variables && template.variables.length > 0 ? (
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Variables <span className="font-normal">(AI auto-fills these)</span>
          </label>
          <div className="mt-1 space-y-1.5">
            {template.variables.map((variable) => (
              <div
                key={variable.name}
                className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-2"
              >
                <code className="shrink-0 rounded bg-indigo-100 px-1 py-0.5 text-[10px] font-mono text-indigo-700">
                  {`{{${variable.name}}}`}
                </code>
                <div className="text-[10px] text-indigo-600">
                  <p className="font-medium">{variable.description}</p>
                  <p className="mt-0.5 text-indigo-400">
                    e.g. &quot;{variable.example}&quot;
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <TemplateMetaReturnLog template={template} />

      <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
        <span>Category:</span>
        <span
          className={`rounded px-1.5 py-0.5 font-medium ${
            template.category === "UTILITY"
              ? "bg-teal-100 text-teal-700"
              : "bg-purple-100 text-purple-700"
          }`}
        >
          {template.category}
        </span>
        <Link
          href="/dashboard/settings"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          Review WhatsApp setup
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

function TemplateMetaReturnLog({ template }: { template: TemplateRecord }) {
  const metadata = asTemplateRecord(template.metadata);
  const returnBlocks = [
    { label: "Submission response", value: metadata.metaSubmissionResponse },
    { label: "Submission error", value: metadata.lastSubmissionError },
    { label: "Latest status sync", value: metadata.lastStatusSync },
  ].filter((item) => item.value !== undefined && item.value !== null);
  const learningEntries = template.learningEntries || [];
  const hasLog =
    Boolean(template.metaTemplateId) ||
    Boolean(template.lastSubmittedAt) ||
    Boolean(template.lastSyncedAt) ||
    Boolean(template.approvalAttemptCount) ||
    returnBlocks.length > 0 ||
    learningEntries.length > 0;

  if (!hasLog) {
    return (
      <div className="rounded-lg border border-dashed bg-background p-2.5">
        <p className="text-[10px] font-medium text-muted-foreground">
          Meta return log
        </p>
        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          Submit this template to Meta to see approval responses, sync results, and rejection learnings here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-background p-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-muted-foreground">
          Meta return log
        </p>
        {template.metaTemplateId ? (
          <code className="max-w-[150px] truncate rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
            {template.metaTemplateId}
          </code>
        ) : null}
      </div>

      <div className="mt-2 grid gap-1.5 text-[10px] text-muted-foreground">
        {template.approvalAttemptCount ? (
          <TemplateLogLine
            label="Attempts"
            value={String(template.approvalAttemptCount)}
          />
        ) : null}
        {template.lastSubmittedAt ? (
          <TemplateLogLine
            label="Submitted"
            value={formatTemplateDate(template.lastSubmittedAt)}
          />
        ) : null}
        {template.lastSyncedAt ? (
          <TemplateLogLine
            label="Synced"
            value={formatTemplateDate(template.lastSyncedAt)}
          />
        ) : null}
      </div>

      {returnBlocks.length > 0 ? (
        <div className="mt-2 space-y-2">
          {returnBlocks.map((item) => (
            <details
              key={item.label}
              className="rounded-md border bg-muted/40 px-2 py-1.5"
            >
              <summary className="cursor-pointer text-[10px] font-medium text-muted-foreground">
                {item.label}
              </summary>
              <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-words text-[10px] text-muted-foreground">
                {formatTemplateLogValue(item.value)}
              </pre>
            </details>
          ))}
        </div>
      ) : null}

      {learningEntries.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          <p className="text-[10px] font-medium text-muted-foreground">
            Latest learnings
          </p>
          {learningEntries.map((entry) => (
            <div key={entry.id} className="rounded-md border bg-muted/40 p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-accent px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                  {entry.source}
                </span>
                <span className="text-[9px] text-muted-foreground">
                  {formatTemplateDate(entry.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-medium text-foreground">
                {entry.title}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                {entry.lesson}
              </p>
              {entry.correction ? (
                <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                  Fix: {entry.correction}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TemplateLogLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span>{label}</span>
      <span className="truncate text-right font-medium text-foreground">
        {value}
      </span>
    </div>
  );
}

function asTemplateRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function formatTemplateDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function formatTemplateLogValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value, null, 2);
}

function ScheduledMessageConfig({
  selectedNode,
  templates,
  submittingTemplate,
  updateNodeData,
  syncTemplatesForNode,
  setSubmittingTemplate,
}: {
  selectedNode: Node;
  templates: TemplateRecord[];
  submittingTemplate: string | null;
  updateNodeData: (nodeId: string, data: Record<string, any>) => void;
  syncTemplatesForNode: (templateId?: string | null) => Promise<void>;
  setSubmittingTemplate: (value: string | null) => void;
}) {
  const currentTemplate = templates.find(
    (template) => template.id === selectedNode.data.templateId
  );

  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-medium text-muted-foreground">
          Send after (days)
        </label>
        <input
          type="number"
          min={0}
          value={selectedNode.data.days || 0}
          onChange={(event) => {
            const days = Number.parseInt(event.target.value, 10) || 0;
            const time = selectedNode.data.time || "11:00";
            updateNodeData(selectedNode.id, {
              days,
              label: days > 0 ? `After ${days}d at ${time}` : `At ${time}`,
            });
          }}
          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-muted-foreground">
          At time
        </label>
        <input
          type="time"
          value={selectedNode.data.time || "11:00"}
          onChange={(event) => {
            const time = event.target.value;
            const days = selectedNode.data.days || 0;
            updateNodeData(selectedNode.id, {
              time,
              label: days > 0 ? `After ${days}d at ${time}` : `At ${time}`,
            });
          }}
          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
        />
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground">
          WhatsApp Template <span className="font-normal">(recommended after 24h)</span>
        </label>
        <select
          value={selectedNode.data.templateId || ""}
          onChange={(event) => {
            const templateId = event.target.value;
            if (!templateId) {
              updateNodeData(selectedNode.id, {
                templateId: null,
                templateName: null,
                templateDisplayName: null,
              });
              return;
            }
            const template = templates.find((item) => item.id === templateId);
            if (!template) return;

            updateNodeData(selectedNode.id, {
              templateId: template.id,
              templateName: template.name,
              templateDisplayName: template.displayName,
              templateStatus: template.status,
            });
          }}
          className="mt-1 w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm"
        >
          <option value="">None (free-text fallback)</option>
          {templates
            .filter(
              (template) =>
                template.status === "APPROVED" || template.status === "DRAFT"
            )
            .map((template) => (
              <option key={template.id} value={template.id}>
                {template.displayName} [{template.status}]
              </option>
            ))}
        </select>
      </div>

      {currentTemplate ? (
        <TemplateDetails
          template={currentTemplate}
          submittingTemplate={submittingTemplate}
          syncTemplatesForNode={syncTemplatesForNode}
          setSubmittingTemplate={setSubmittingTemplate}
        />
      ) : null}

      {!selectedNode.data.templateId ? (
        <div>
          <label className="text-xs font-medium text-muted-foreground">
            Message
          </label>
          <textarea
            value={selectedNode.data.message || ""}
            onChange={(event) =>
              updateNodeData(selectedNode.id, { message: event.target.value })
            }
            rows={4}
            className="mt-1 w-full resize-none rounded-lg border bg-background px-2.5 py-1.5 text-sm"
            placeholder="Use {{name}} and {{company}} for personalization"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Variables: {"{{name}}"}, {"{{company}}"}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function ValidationList({
  title,
  items,
  emptyLabel,
  tone,
  className,
}: {
  title: string;
  items: string[];
  emptyLabel: string;
  tone: "error" | "warning";
  className?: string;
}) {
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <div className={className}>
      <p className="text-[11px] font-medium text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="mt-2 space-y-2">
          {items.map((message) => (
            <div key={message} className={`rounded-lg border p-2 text-[11px] ${styles}`}>
              {message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SequenceBuilderPage() {
  return (
    <ReactFlowProvider>
      <SequenceBuilderInner />
    </ReactFlowProvider>
  );
}
