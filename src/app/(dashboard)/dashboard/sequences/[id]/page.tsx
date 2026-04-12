"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
  Node,
  ReactFlowProvider,
  MarkerType,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  ArrowLeft,
  Save,
  Play,
  Pause,
  Star,
  Clock,
  MessageSquare,
  PhoneCall,
  StopCircle,
  Zap,
  CalendarClock,
  FileCheck,
  AlertTriangle,
  RefreshCw,
  Send,
  Loader2,
  ExternalLink,
  Info,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import TriggerNode from "@/components/sequences/nodes/TriggerNode";
import WaitNode from "@/components/sequences/nodes/WaitNode";
import SendMessageNode from "@/components/sequences/nodes/SendMessageNode";
import ScheduledMessageNode from "@/components/sequences/nodes/ScheduledMessageNode";
import AICallNode from "@/components/sequences/nodes/AICallNode";
import EndNode from "@/components/sequences/nodes/EndNode";

const nodeTypes = {
  trigger: TriggerNode,
  wait: WaitNode,
  sendMessage: SendMessageNode,
  scheduledMessage: ScheduledMessageNode,
  aiCall: AICallNode,
  end: EndNode,
};

const nodeTypeMap: Record<string, string> = {
  trigger: "TRIGGER",
  wait: "WAIT",
  sendMessage: "SEND_MESSAGE",
  scheduledMessage: "SCHEDULED_MESSAGE",
  aiCall: "AI_CALL",
  end: "END",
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
];

const defaultNodeData: Record<string, any> = {
  wait: { days: 0, hours: 1, minutes: 0, label: "Wait 1h" },
  sendMessage: { message: "Hey {{name}}, just following up!", label: "Send Message" },
  scheduledMessage: { days: 2, time: "11:00", message: "Hey {{name}}, following up!", label: "Scheduled Message" },
  aiCall: { label: "AI Phone Call" },
  end: { label: "End Sequence" },
};

let nodeId = 0;
const getNodeId = () => `node_${Date.now()}_${++nodeId}`;

function SequenceBuilderInner() {
  const params = useParams();
  const router = useRouter();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [sequence, setSequence] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [submittingTemplate, setSubmittingTemplate] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/sequences/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setSequence(data);
        const flowData = data.flowData as any;
        if (flowData?.nodes) setNodes(flowData.nodes);
        if (flowData?.edges) setEdges(flowData.edges);
      });
    // Load templates
    fetch("/api/templates")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setTemplates(data);
      });
  }, [params.id, setNodes, setEdges]);

  const onConnect = useCallback(
    (connection: Connection) => {
      const edge: Edge = {
        ...connection,
        id: `e_${connection.source}_${connection.target}`,
        type: "smoothstep",
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed },
      } as Edge;
      setEdges((eds) => addEdge(edge, eds));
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

      setNodes((nds) => nds.concat(newNode));
    },
    [setNodes]
  );

  const onNodeClick = useCallback((_: any, node: Node) => {
    setSelectedNode(node);
  }, []);

  const updateNodeData = (nodeId: string, data: any) => {
    setNodes((nds) =>
      nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n))
    );
    setSelectedNode((prev) =>
      prev?.id === nodeId ? { ...prev, data: { ...prev.data, ...data } } : prev
    );
  };

  const deleteNode = (nodeId: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) =>
      eds.filter((e) => e.source !== nodeId && e.target !== nodeId)
    );
    setSelectedNode(null);
  };

  async function saveSequence() {
    setSaving(true);
    try {
      const sequenceNodes = nodes.map((n, i) => ({
        id: n.id,
        type: nodeTypeMap[n.type || "end"] || n.type,
        data: n.data,
        position: n.position,
        order: i,
      }));

      await fetch(`/api/sequences/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flowData: { nodes, edges },
          nodes: sequenceNodes,
        }),
      });

      toast.success("Sequence saved");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive() {
    await fetch(`/api/sequences/${params.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !sequence?.isActive }),
    });
    setSequence((s: any) => ({ ...s, isActive: !s?.isActive }));
    toast.success(sequence?.isActive ? "Sequence paused" : "Sequence activated");
  }

  async function setAsDefault() {
    await fetch(`/api/sequences/${params.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    setSequence((s: any) => ({ ...s, isDefault: true }));
    toast.success("Set as default sequence");
  }

  if (!sequence) {
    return <div className="animate-pulse h-screen bg-card rounded-xl" />;
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col -m-6 lg:-m-8">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-card">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/sequences"
            className="p-1.5 rounded-lg hover:bg-accent"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-semibold">{sequence.name}</h1>
            <p className="text-xs text-muted-foreground">
              {nodes.length} nodes · {edges.length} connections
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!sequence.isDefault && (
            <button
              onClick={setAsDefault}
              className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-medium hover:bg-accent"
            >
              <Star className="h-3.5 w-3.5" /> Set Default
            </button>
          )}
          <button
            onClick={toggleActive}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
              sequence.isActive
                ? "bg-green-100 text-green-700"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            {sequence.isActive ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Activate
              </>
            )}
          </button>
          <button
            onClick={saveSequence}
            disabled={saving}
            className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-1.5 rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      <div className="flex-1 flex">
        {/* Toolbox */}
        <div className="w-56 border-r bg-card p-3 space-y-2 overflow-y-auto">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Drag to add
          </p>
          {toolboxItems.map((item) => (
            <div
              key={item.type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/reactflow", item.type);
                e.dataTransfer.effectAllowed = "move";
              }}
              className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-grab active:cursor-grabbing hover:shadow-sm transition-shadow ${item.color}`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="text-xs font-medium">{item.label}</span>
            </div>
          ))}
        </div>

        {/* Flow canvas */}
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
            <MiniMap
              nodeStrokeWidth={3}
              zoomable
              pannable
              className="!bg-card !border"
            />
          </ReactFlow>
        </div>

        {/* Node config panel */}
        {selectedNode && (
          <div className="w-72 border-l bg-card p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-sm">Configure Node</h3>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {/* Label */}
              <div>
                <label className="text-xs font-medium text-muted-foreground">Label</label>
                <input
                  type="text"
                  value={selectedNode.data.label || ""}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, { label: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                />
              </div>

              {/* Wait node config */}
              {selectedNode.type === "wait" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Days
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={selectedNode.data.days || 0}
                      onChange={(e) => {
                        const days = parseInt(e.target.value) || 0;
                        const h = selectedNode.data.hours || 0;
                        const m = selectedNode.data.minutes || 0;
                        const parts = [];
                        if (days > 0) parts.push(`${days}d`);
                        if (h > 0) parts.push(`${h}h`);
                        if (m > 0) parts.push(`${m}m`);
                        updateNodeData(selectedNode.id, {
                          days,
                          label: parts.length ? `Wait ${parts.join(" ")}` : "Wait",
                        });
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Hours
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={selectedNode.data.hours || 0}
                      onChange={(e) => {
                        const hours = parseInt(e.target.value) || 0;
                        const d = selectedNode.data.days || 0;
                        const m = selectedNode.data.minutes || 0;
                        const parts = [];
                        if (d > 0) parts.push(`${d}d`);
                        if (hours > 0) parts.push(`${hours}h`);
                        if (m > 0) parts.push(`${m}m`);
                        updateNodeData(selectedNode.id, {
                          hours,
                          label: parts.length ? `Wait ${parts.join(" ")}` : "Wait",
                        });
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Minutes
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={selectedNode.data.minutes || 0}
                      onChange={(e) => {
                        const minutes = parseInt(e.target.value) || 0;
                        const d = selectedNode.data.days || 0;
                        const h = selectedNode.data.hours || 0;
                        const parts = [];
                        if (d > 0) parts.push(`${d}d`);
                        if (h > 0) parts.push(`${h}h`);
                        if (minutes > 0) parts.push(`${minutes}m`);
                        updateNodeData(selectedNode.id, {
                          minutes,
                          label: parts.length ? `Wait ${parts.join(" ")}` : "Wait",
                        });
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    />
                  </div>
                </div>
              )}

              {/* Send message config — with template selection */}
              {selectedNode.type === "sendMessage" && (
                <div className="space-y-4">
                  {/* 24h Window Info */}
                  <div className="flex items-start gap-2 p-2.5 bg-blue-50 border border-blue-200 rounded-lg">
                    <Info className="h-3.5 w-3.5 text-blue-600 mt-0.5 shrink-0" />
                    <p className="text-[10px] text-blue-700 leading-relaxed">
                      <strong>24h Rule:</strong> Within 24h of last customer message, any text can be sent free. 
                      After 24h, only <strong>Meta-approved templates</strong> work.
                      AI auto-fills template variables.
                    </p>
                  </div>

                  {/* Template Selection */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      WhatsApp Template
                    </label>
                    <select
                      value={selectedNode.data.templateId || ""}
                      onChange={(e) => {
                        const tplId = e.target.value;
                        if (!tplId) {
                          updateNodeData(selectedNode.id, {
                            templateId: null,
                            templateName: null,
                            templateDisplayName: null,
                            templateStatus: null,
                          });
                          return;
                        }
                        const tpl = templates.find((t) => t.id === tplId);
                        if (tpl) {
                          updateNodeData(selectedNode.id, {
                            templateId: tpl.id,
                            templateName: tpl.name,
                            templateDisplayName: tpl.displayName,
                            templateStatus: tpl.status,
                            label: tpl.displayName,
                          });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    >
                      <option value="">None (free-text / AI only)</option>
                      <optgroup label="Pre-Built Templates">
                        {templates
                          .filter((t) => t.isPrebuilt)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.displayName} [{t.status}]
                            </option>
                          ))}
                      </optgroup>
                      {templates.filter((t) => !t.isPrebuilt).length > 0 && (
                        <optgroup label="Custom Templates">
                          {templates
                            .filter((t) => !t.isPrebuilt)
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.displayName} [{t.status}]
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  {/* Selected Template Details */}
                  {selectedNode.data.templateId && (() => {
                    const tpl = templates.find((t: any) => t.id === selectedNode.data.templateId);
                    if (!tpl) return null;
                    
                    const statusColors: Record<string, string> = {
                      APPROVED: "bg-green-100 text-green-700 border-green-300",
                      REJECTED: "bg-red-100 text-red-700 border-red-300",
                      PENDING: "bg-yellow-100 text-yellow-700 border-yellow-300",
                      DRAFT: "bg-gray-100 text-gray-600 border-gray-300",
                      PAUSED: "bg-orange-100 text-orange-700 border-orange-300",
                      DISABLED: "bg-red-100 text-red-700 border-red-300",
                    };

                    return (
                      <div className="space-y-3">
                        {/* Status Badge */}
                        <div className={`flex items-center justify-between p-2 rounded-lg border ${statusColors[tpl.status] || statusColors.DRAFT}`}>
                          <div className="flex items-center gap-1.5">
                            {tpl.status === "APPROVED" && <FileCheck className="h-3.5 w-3.5" />}
                            {tpl.status === "REJECTED" && <AlertTriangle className="h-3.5 w-3.5" />}
                            {tpl.status === "PENDING" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span className="text-xs font-medium">{tpl.status}</span>
                          </div>
                          <div className="flex gap-1">
                            {(tpl.status === "DRAFT" || tpl.status === "REJECTED") && (
                              <button
                                onClick={async () => {
                                  setSubmittingTemplate(tpl.id);
                                  try {
                                    const res = await fetch("/api/templates", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ action: "submit", templateId: tpl.id }),
                                    });
                                    const result = await res.json();
                                    if (result.success) {
                                      toast.success("Template submitted for approval");
                                      // Refresh templates
                                      const updated = await fetch("/api/templates").then((r) => r.json());
                                      if (Array.isArray(updated)) {
                                        setTemplates(updated);
                                        const newTpl = updated.find((t: any) => t.id === tpl.id);
                                        if (newTpl) {
                                          updateNodeData(selectedNode.id, { templateStatus: newTpl.status });
                                        }
                                      }
                                    } else {
                                      toast.error(result.error || "Submission failed");
                                    }
                                  } catch {
                                    toast.error("Failed to submit template");
                                  } finally {
                                    setSubmittingTemplate(null);
                                  }
                                }}
                                disabled={submittingTemplate === tpl.id}
                                className="flex items-center gap-1 px-2 py-0.5 bg-white border rounded text-[10px] font-medium hover:bg-gray-50 disabled:opacity-50"
                              >
                                {submittingTemplate === tpl.id ? (
                                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                ) : (
                                  <Send className="h-2.5 w-2.5" />
                                )}
                                Submit to Meta
                              </button>
                            )}
                            {tpl.status === "PENDING" && (
                              <button
                                onClick={async () => {
                                  const res = await fetch("/api/templates", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "sync", templateId: tpl.id }),
                                  });
                                  const result = await res.json();
                                  toast.success(`Status: ${result.status || "Unknown"}`);
                                  const updated = await fetch("/api/templates").then((r) => r.json());
                                  if (Array.isArray(updated)) {
                                    setTemplates(updated);
                                    const newTpl = updated.find((t: any) => t.id === tpl.id);
                                    if (newTpl) {
                                      updateNodeData(selectedNode.id, { templateStatus: newTpl.status });
                                    }
                                  }
                                }}
                                className="flex items-center gap-1 px-2 py-0.5 bg-white border rounded text-[10px] font-medium hover:bg-gray-50"
                              >
                                <RefreshCw className="h-2.5 w-2.5" />
                                Check
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Rejection Reason */}
                        {tpl.status === "REJECTED" && tpl.rejectionReason && (
                          <div className="p-2 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-[10px] font-medium text-red-700 mb-0.5">Rejection Reason:</p>
                            <p className="text-[10px] text-red-600">{tpl.rejectionReason}</p>
                          </div>
                        )}

                        {/* Template Preview */}
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Template Body</label>
                          <div className="mt-1 p-2.5 bg-gray-50 border rounded-lg text-[11px] text-gray-700 leading-relaxed whitespace-pre-wrap">
                            {tpl.bodyText}
                          </div>
                        </div>

                        {/* Variables */}
                        {tpl.variables && (tpl.variables as any[]).length > 0 && (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground">
                              Variables <span className="font-normal">(AI auto-fills these)</span>
                            </label>
                            <div className="mt-1 space-y-1.5">
                              {(tpl.variables as any[]).map((v: any) => (
                                <div key={v.name} className="flex items-start gap-2 p-2 bg-indigo-50 border border-indigo-200 rounded-lg">
                                  <code className="text-[10px] font-mono text-indigo-700 bg-indigo-100 px-1 py-0.5 rounded shrink-0">
                                    {`{{${v.name}}}`}
                                  </code>
                                  <div className="text-[10px] text-indigo-600">
                                    <p className="font-medium">{v.description}</p>
                                    <p className="text-indigo-400 mt-0.5">e.g. &quot;{v.example}&quot;</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-1.5 italic">
                              AI will generate personalized values for each lead based on their conversation history.
                            </p>
                          </div>
                        )}

                        {/* Category */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">Category:</span>
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            tpl.category === "UTILITY" ? "bg-teal-100 text-teal-700" : "bg-purple-100 text-purple-700"
                          }`}>
                            {tpl.category}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {tpl.category === "UTILITY" ? "(free in 24h window)" : "(always charged)"}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Legacy free-text message (only when no template selected) */}
                  {!selectedNode.data.templateId && (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">
                        Fallback Message <span className="font-normal">(only within 24h window)</span>
                      </label>
                      <textarea
                        value={selectedNode.data.message || ""}
                        onChange={(e) =>
                          updateNodeData(selectedNode.id, { message: e.target.value })
                        }
                        rows={4}
                        className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background resize-none"
                        placeholder="Use {{name}} and {{company}} for personalization"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Variables: {"{{name}}"}, {"{{company}}"}. AI will generate the actual message when possible.
                      </p>
                      <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-[10px] text-amber-700">
                          <strong>Warning:</strong> Without a template, messages can only be sent within the 24-hour window after the lead&apos;s last message.
                          Select a template above for reliable delivery.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Scheduled message config */}
              {selectedNode.type === "scheduledMessage" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Send after (days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={selectedNode.data.days || 0}
                      onChange={(e) => {
                        const days = parseInt(e.target.value) || 0;
                        const time = selectedNode.data.time || "11:00";
                        updateNodeData(selectedNode.id, {
                          days,
                          label: days > 0 ? `After ${days}d at ${time}` : `At ${time}`,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Days after the first message was sent
                    </p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      At time
                    </label>
                    <input
                      type="time"
                      value={selectedNode.data.time || "11:00"}
                      onChange={(e) => {
                        const time = e.target.value;
                        const days = selectedNode.data.days || 0;
                        updateNodeData(selectedNode.id, {
                          time,
                          label: days > 0 ? `After ${days}d at ${time}` : `At ${time}`,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    />
                  </div>

                  {/* Template selection for scheduled messages */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      WhatsApp Template <span className="font-normal">(recommended for after 24h)</span>
                    </label>
                    <select
                      value={selectedNode.data.templateId || ""}
                      onChange={(e) => {
                        const tplId = e.target.value;
                        if (!tplId) {
                          updateNodeData(selectedNode.id, { templateId: null, templateName: null, templateDisplayName: null });
                          return;
                        }
                        const tpl = templates.find((t) => t.id === tplId);
                        if (tpl) {
                          updateNodeData(selectedNode.id, {
                            templateId: tpl.id,
                            templateName: tpl.name,
                            templateDisplayName: tpl.displayName,
                          });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    >
                      <option value="">None (free-text fallback)</option>
                      {templates.filter((t) => t.status === "APPROVED" || t.status === "DRAFT").map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.displayName} [{t.status}]
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedNode.data.templateId && (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">
                        Message
                      </label>
                      <textarea
                        value={selectedNode.data.message || ""}
                        onChange={(e) =>
                          updateNodeData(selectedNode.id, { message: e.target.value })
                        }
                        rows={4}
                        className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background resize-none"
                        placeholder="Use {{name}} and {{company}} for personalization"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Variables: {"{{name}}"}, {"{{company}}"}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Delete button */}
              {selectedNode.type !== "trigger" && (
                <button
                  onClick={() => deleteNode(selectedNode.id)}
                  className="w-full mt-4 px-3 py-2 border border-destructive/30 text-destructive rounded-lg text-xs font-medium hover:bg-destructive/10 transition-colors"
                >
                  Delete Node
                </button>
              )}
            </div>
          </div>
        )}
      </div>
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
