export const FLOW_NODE_TYPE_TO_DB = {
  trigger: "TRIGGER",
  wait: "WAIT",
  sendMessage: "SEND_MESSAGE",
  scheduledMessage: "SCHEDULED_MESSAGE",
  aiCall: "AI_CALL",
  end: "END",
} as const;

export const DB_NODE_TYPE_TO_FLOW = {
  TRIGGER: "trigger",
  WAIT: "wait",
  SEND_MESSAGE: "sendMessage",
  SCHEDULED_MESSAGE: "scheduledMessage",
  AI_CALL: "aiCall",
  END: "end",
} as const;

export type FlowNodeType = keyof typeof FLOW_NODE_TYPE_TO_DB;
export type SequenceNodeType = (typeof FLOW_NODE_TYPE_TO_DB)[FlowNodeType];

export type SequenceFlowNode = {
  id: string;
  type: FlowNodeType | string;
  data?: Record<string, any>;
  position?: { x?: number; y?: number };
};

export type SequenceFlowEdge = {
  id?: string;
  source: string;
  target: string;
};

export type SequenceDefinitionInput = {
  flowData?: {
    nodes?: unknown;
    edges?: unknown;
  } | null;
  nodes?: unknown;
};

export type SequenceBuilderNode = {
  id: string;
  type: SequenceNodeType;
  data?: Record<string, any>;
  position?: { x?: number; y?: number };
  order?: number;
};

export type SequenceValidationIssue = {
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
};

export type SequenceValidationResult = {
  isValid: boolean;
  errors: SequenceValidationIssue[];
  warnings: SequenceValidationIssue[];
  stats: {
    nodeCount: number;
    edgeCount: number;
    triggerCount: number;
    endCount: number;
    reachableNodeCount: number;
  };
};

type NormalizedDefinition = {
  nodes: SequenceFlowNode[];
  edges: SequenceFlowEdge[];
};

function addIssue(
  issues: SequenceValidationIssue[],
  code: string,
  message: string,
  extra: Partial<SequenceValidationIssue> = {}
) {
  issues.push({
    code,
    message,
    nodeId: extra.nodeId,
    edgeId: extra.edgeId,
  });
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

export function toFlowNodeType(type: unknown): FlowNodeType | null {
  if (typeof type !== "string") {
    return null;
  }

  if (type in FLOW_NODE_TYPE_TO_DB) {
    return type as FlowNodeType;
  }

  if (type in DB_NODE_TYPE_TO_FLOW) {
    return DB_NODE_TYPE_TO_FLOW[type as keyof typeof DB_NODE_TYPE_TO_FLOW];
  }

  return null;
}

export function toDbNodeType(type: unknown): SequenceNodeType | null {
  const flowType = toFlowNodeType(type);
  return flowType ? FLOW_NODE_TYPE_TO_DB[flowType] : null;
}

export function buildSequenceNodesFromFlowNodes(
  nodes: SequenceFlowNode[]
): SequenceBuilderNode[] {
  return nodes.map((node, index) => ({
    id: node.id,
    type: toDbNodeType(node.type) || "END",
    data: asRecord(node.data),
    position: node.position || { x: 0, y: 0 },
    order: index,
  }));
}

function normalizeDefinition(input: SequenceDefinitionInput): NormalizedDefinition {
  const rawFlowNodes = Array.isArray(input.flowData?.nodes)
    ? input.flowData?.nodes
    : Array.isArray(input.nodes)
      ? input.nodes
      : [];

  const nodes: SequenceFlowNode[] = [];
  for (const rawNode of rawFlowNodes) {
    const node = asRecord(rawNode);
    const flowType = toFlowNodeType(node.type);
    if (typeof node.id !== "string" || !node.id.trim() || !flowType) {
      continue;
    }

    nodes.push({
      id: node.id,
      type: flowType,
      data: asRecord(node.data),
      position: asRecord(node.position),
    });
  }

  const rawFlowEdges = Array.isArray(input.flowData?.edges)
    ? input.flowData?.edges
    : [];

  const edges: SequenceFlowEdge[] = [];
  for (const rawEdge of rawFlowEdges) {
    const edge = asRecord(rawEdge);
    if (
      typeof edge.source !== "string" ||
      !edge.source.trim() ||
      typeof edge.target !== "string" ||
      !edge.target.trim()
    ) {
      continue;
    }

    edges.push({
      id: typeof edge.id === "string" ? edge.id : undefined,
      source: edge.source,
      target: edge.target,
    });
  }

  return { nodes, edges };
}

function isNonNegativeInteger(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function hasText(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasCycle(nodeIds: string[], outgoingMap: Map<string, string[]>) {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (nodeId: string): boolean => {
    if (visiting.has(nodeId)) {
      return true;
    }
    if (visited.has(nodeId)) {
      return false;
    }

    visiting.add(nodeId);
    for (const next of outgoingMap.get(nodeId) || []) {
      if (visit(next)) {
        return true;
      }
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
    return false;
  };

  return nodeIds.some((nodeId) => visit(nodeId));
}

export function validateSequenceDefinition(
  input: SequenceDefinitionInput
): SequenceValidationResult {
  const { nodes, edges } = normalizeDefinition(input);
  const errors: SequenceValidationIssue[] = [];
  const warnings: SequenceValidationIssue[] = [];

  const nodeIds = new Set<string>();
  const nodeMap = new Map<string, SequenceFlowNode>();
  const outgoingMap = new Map<string, string[]>();
  const incomingMap = new Map<string, string[]>();

  for (const node of nodes) {
    if (nodeIds.has(node.id)) {
      addIssue(errors, "duplicate-node-id", `Node "${node.id}" is duplicated.`, {
        nodeId: node.id,
      });
      continue;
    }

    nodeIds.add(node.id);
    nodeMap.set(node.id, node);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source)) {
      addIssue(
        errors,
        "missing-edge-source",
        `A connection starts from missing node "${edge.source}".`,
        { edgeId: edge.id }
      );
      continue;
    }

    if (!nodeMap.has(edge.target)) {
      addIssue(
        errors,
        "missing-edge-target",
        `A connection points to missing node "${edge.target}".`,
        { edgeId: edge.id }
      );
      continue;
    }

    if (edge.source === edge.target) {
      addIssue(
        errors,
        "self-loop",
        "A node cannot connect to itself in a sequence.",
        { edgeId: edge.id, nodeId: edge.source }
      );
    }

    outgoingMap.set(edge.source, [...(outgoingMap.get(edge.source) || []), edge.target]);
    incomingMap.set(edge.target, [...(incomingMap.get(edge.target) || []), edge.source]);
  }

  const triggerNodes = nodes.filter((node) => toDbNodeType(node.type) === "TRIGGER");
  const endNodes = nodes.filter((node) => toDbNodeType(node.type) === "END");

  if (triggerNodes.length === 0) {
    addIssue(errors, "missing-trigger", "Add exactly one Trigger node to start the sequence.");
  }

  if (triggerNodes.length > 1) {
    addIssue(errors, "multiple-triggers", "Only one Trigger node is supported per sequence.");
  }

  const triggerNodeId = triggerNodes[0]?.id;

  if (nodes.length <= 1) {
    addIssue(
      errors,
      "missing-follow-up-step",
      "Add at least one step after the Trigger before activating this sequence."
    );
  }

  if (endNodes.length === 0) {
    addIssue(
      warnings,
      "missing-end-node",
      "Consider adding an End node so the stopping point is explicit."
    );
  }

  for (const node of nodes) {
    const dbType = toDbNodeType(node.type);
    const data = asRecord(node.data);
    const outgoingCount = (outgoingMap.get(node.id) || []).length;
    const incomingCount = (incomingMap.get(node.id) || []).length;

    if (outgoingCount > 1) {
      addIssue(
        errors,
        "branching-not-supported",
        `Node "${data.label || node.id}" has multiple outgoing connections. Sequence branching is not supported yet.`,
        { nodeId: node.id }
      );
    }

    if (dbType === "TRIGGER") {
      if (incomingCount > 0) {
        addIssue(
          errors,
          "trigger-has-incoming-edge",
          "The Trigger node cannot have incoming connections.",
          { nodeId: node.id }
        );
      }

      if (outgoingCount === 0) {
        addIssue(
          errors,
          "trigger-missing-next-step",
          "Connect the Trigger node to the first step in the sequence.",
          { nodeId: node.id }
        );
      }
    }

    if (dbType === "WAIT" || dbType === "SCHEDULED_MESSAGE") {
      if (outgoingCount === 0) {
        addIssue(
          errors,
          "missing-next-step",
          `Node "${data.label || node.id}" must connect to the next step or the enrollment will stall.`,
          { nodeId: node.id }
        );
      }
    }

    if (dbType === "AI_CALL" && outgoingCount > 0) {
      addIssue(
        errors,
        "ai-call-terminal",
        "AI Call nodes currently end the sequence. Remove any outgoing connection from this node.",
        { nodeId: node.id }
      );
    }

    if (dbType === "END" && outgoingCount > 0) {
      addIssue(
        warnings,
        "end-node-outgoing",
        "Outgoing connections from an End node are ignored.",
        { nodeId: node.id }
      );
    }

    if (dbType === "WAIT") {
      const days = data.days ?? 0;
      const hours = data.hours ?? 0;
      const minutes = data.minutes ?? 0;

      if (!isNonNegativeInteger(days) || !isNonNegativeInteger(hours) || !isNonNegativeInteger(minutes)) {
        addIssue(
          errors,
          "invalid-wait-delay",
          `Node "${data.label || node.id}" has an invalid wait duration.`,
          { nodeId: node.id }
        );
      }
    }

    if (dbType === "SEND_MESSAGE") {
      if (!hasText(data.message) && !hasText(data.templateId)) {
        addIssue(
          errors,
          "missing-message-content",
          `Node "${data.label || node.id}" needs either a template or fallback message.`,
          { nodeId: node.id }
        );
      }

      if (hasText(data.templateId) && data.templateStatus && data.templateStatus !== "APPROVED") {
        addIssue(
          warnings,
          "template-not-approved",
          `Template "${data.templateDisplayName || data.templateName || data.templateId}" is not approved yet.`,
          { nodeId: node.id }
        );
      }
    }

    if (dbType === "SCHEDULED_MESSAGE") {
      const days = data.days ?? 0;
      if (!isNonNegativeInteger(days)) {
        addIssue(
          errors,
          "invalid-scheduled-days",
          `Node "${data.label || node.id}" has an invalid day offset.`,
          { nodeId: node.id }
        );
      }

      if (!hasText(data.time) || !/^\d{2}:\d{2}$/.test(String(data.time))) {
        addIssue(
          errors,
          "invalid-scheduled-time",
          `Node "${data.label || node.id}" needs a valid send time in HH:MM format.`,
          { nodeId: node.id }
        );
      }

      if (!hasText(data.message) && !hasText(data.templateId)) {
        addIssue(
          errors,
          "missing-scheduled-message-content",
          `Node "${data.label || node.id}" needs either a template or fallback message.`,
          { nodeId: node.id }
        );
      }

      if (!hasText(data.templateId)) {
        addIssue(
          warnings,
          "scheduled-message-no-template",
          `Node "${data.label || node.id}" has no approved template, so delivery can fail outside the 24-hour WhatsApp window.`,
          { nodeId: node.id }
        );
      }
    }
  }

  if (triggerNodeId) {
    const reachable = new Set<string>([triggerNodeId]);
    const queue = [triggerNodeId];

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) {
        continue;
      }

      for (const next of outgoingMap.get(current) || []) {
        if (!reachable.has(next)) {
          reachable.add(next);
          queue.push(next);
        }
      }
    }

    for (const node of nodes) {
      if (!reachable.has(node.id)) {
        addIssue(
          errors,
          "unreachable-node",
          `Node "${node.data?.label || node.id}" is not reachable from the Trigger.`,
          { nodeId: node.id }
        );
      }
    }

    if (hasCycle(Array.from(reachable), outgoingMap)) {
      addIssue(
        errors,
        "cycle-detected",
        "This sequence contains a loop. Repeating paths are not supported yet."
      );
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      stats: {
        nodeCount: nodes.length,
        edgeCount: edges.length,
        triggerCount: triggerNodes.length,
        endCount: endNodes.length,
        reachableNodeCount: reachable.size,
      },
    };
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    stats: {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      triggerCount: triggerNodes.length,
      endCount: endNodes.length,
      reachableNodeCount: 0,
    },
  };
}
