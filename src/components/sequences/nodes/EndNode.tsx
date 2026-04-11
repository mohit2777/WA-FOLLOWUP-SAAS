"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { StopCircle } from "lucide-react";

export default function EndNode({ data, selected }: NodeProps) {
  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[140px] transition-colors ${
        selected ? "border-red-500 ring-2 ring-red-200" : "border-red-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-red-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2">
        <div className="bg-red-100 p-1.5 rounded-lg">
          <StopCircle className="h-4 w-4 text-red-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-red-600 uppercase tracking-wider">
            End
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || "End Sequence"}
          </p>
        </div>
      </div>
    </div>
  );
}
