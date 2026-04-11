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
  GitBranch,
  Tag,
  CalendarCheck,
  StopCircle,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import TriggerNode from "@/components/sequences/nodes/TriggerNode";
import WaitNode from "@/components/sequences/nodes/WaitNode";
import SendMessageNode from "@/components/sequences/nodes/SendMessageNode";
import AICallNode from "@/components/sequences/nodes/AICallNode";
import ConditionNode from "@/components/sequences/nodes/ConditionNode";
import UpdateStatusNode from "@/components/sequences/nodes/UpdateStatusNode";
import EndNode from "@/components/sequences/nodes/EndNode";

const nodeTypes = {
  trigger: TriggerNode,
  wait: WaitNode,
  sendMessage: SendMessageNode,
  aiCall: AICallNode,
  condition: ConditionNode,
  updateStatus: UpdateStatusNode,
  end: EndNode,
};

const nodeTypeMap: Record<string, string> = {
  trigger: "TRIGGER",
  wait: "WAIT",
  sendMessage: "SEND_MESSAGE",
  aiCall: "AI_CALL",
  condition: "CONDITION",
  updateStatus: "UPDATE_STATUS",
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
    type: "aiCall",
    label: "AI Phone Call",
    icon: PhoneCall,
    color: "bg-purple-100 text-purple-700",
  },
  {
    type: "condition",
    label: "Condition",
    icon: GitBranch,
    color: "bg-yellow-100 text-yellow-700",
  },
  {
    type: "updateStatus",
    label: "Update Status",
    icon: Tag,
    color: "bg-green-100 text-green-700",
  },
  {
    type: "end",
    label: "End",
    icon: StopCircle,
    color: "bg-red-100 text-red-700",
  },
];

const defaultNodeData: Record<string, any> = {
  wait: { hours: 1, label: "Wait 1 hour" },
  sendMessage: { message: "Hey {{name}}, just following up!", label: "Send Message" },
  aiCall: { label: "AI Phone Call" },
  condition: { condition: "replied", withinHours: 24, label: "Did they reply?" },
  updateStatus: { status: "INTERESTED", label: "Update Status" },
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

  useEffect(() => {
    fetch(`/api/sequences/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setSequence(data);
        const flowData = data.flowData as any;
        if (flowData?.nodes) setNodes(flowData.nodes);
        if (flowData?.edges) setEdges(flowData.edges);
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
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Wait (hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={selectedNode.data.hours || 1}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        hours: parseInt(e.target.value) || 1,
                        label: `Wait ${e.target.value}h`,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                  />
                </div>
              )}

              {/* Send message config */}
              {selectedNode.type === "sendMessage" && (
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

              {/* Condition config */}
              {selectedNode.type === "condition" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Condition Type
                    </label>
                    <select
                      value={selectedNode.data.condition || "replied"}
                      onChange={(e) =>
                        updateNodeData(selectedNode.id, {
                          condition: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                    >
                      <option value="replied">Lead replied?</option>
                      <option value="booked">Meeting booked?</option>
                      <option value="score_above">Score above threshold?</option>
                    </select>
                  </div>
                  {selectedNode.data.condition === "replied" && (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">
                        Within (hours)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={selectedNode.data.withinHours || 24}
                        onChange={(e) =>
                          updateNodeData(selectedNode.id, {
                            withinHours: parseInt(e.target.value) || 24,
                          })
                        }
                        className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                      />
                    </div>
                  )}
                  {selectedNode.data.condition === "score_above" && (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">
                        Score Threshold
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={selectedNode.data.threshold || 70}
                        onChange={(e) =>
                          updateNodeData(selectedNode.id, {
                            threshold: parseInt(e.target.value) || 70,
                          })
                        }
                        className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                      />
                    </div>
                  )}
                </>
              )}

              {/* Update status config */}
              {selectedNode.type === "updateStatus" && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    New Status
                  </label>
                  <select
                    value={selectedNode.data.status || "INTERESTED"}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, { status: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border rounded-lg text-sm mt-1 bg-background"
                  >
                    <option value="INTERESTED">Interested</option>
                    <option value="QUALIFIED">Qualified</option>
                    <option value="NOT_INTERESTED">Not Interested</option>
                    <option value="LOST">Lost</option>
                  </select>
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
