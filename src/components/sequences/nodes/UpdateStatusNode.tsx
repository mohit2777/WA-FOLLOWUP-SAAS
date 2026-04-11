"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { Tag } from "lucide-react";

export default function UpdateStatusNode({ data, selected }: NodeProps) {
  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[160px] transition-colors ${
        selected ? "border-green-500 ring-2 ring-green-200" : "border-green-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-green-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2">
        <div className="bg-green-100 p-1.5 rounded-lg">
          <Tag className="h-4 w-4 text-green-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-green-600 uppercase tracking-wider">
            Status
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || `→ ${data.status || "INTERESTED"}`}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-green-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
