"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { GitBranch } from "lucide-react";

export default function ConditionNode({ data, selected }: NodeProps) {
  const conditionLabels: Record<string, string> = {
    replied: "Lead replied?",
    booked: "Meeting booked?",
    score_above: `Score > ${data.threshold || 70}?`,
  };

  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[180px] transition-colors ${
        selected ? "border-yellow-500 ring-2 ring-yellow-200" : "border-yellow-400"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-yellow-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2 mb-2">
        <div className="bg-yellow-100 p-1.5 rounded-lg">
          <GitBranch className="h-4 w-4 text-yellow-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-yellow-600 uppercase tracking-wider">
            Condition
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || conditionLabels[data.condition] || "Check condition"}
          </p>
        </div>
      </div>
      <div className="flex justify-between text-[10px] font-medium px-1">
        <span className="text-green-600">Yes ✓</span>
        <span className="text-red-500">No ✗</span>
      </div>
      {/* Yes output (left) */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="yes"
        style={{ left: "30%" }}
        className="!bg-green-500 !w-3 !h-3 !border-2 !border-white"
      />
      {/* No output (right) */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="no"
        style={{ left: "70%" }}
        className="!bg-red-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
