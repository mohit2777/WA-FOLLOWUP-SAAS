"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { PhoneCall } from "lucide-react";

export default function AICallNode({ data, selected }: NodeProps) {
  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[160px] transition-colors ${
        selected ? "border-purple-500 ring-2 ring-purple-200" : "border-purple-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-purple-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2">
        <div className="bg-purple-100 p-1.5 rounded-lg">
          <PhoneCall className="h-4 w-4 text-purple-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-purple-600 uppercase tracking-wider">
            AI Call
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || "AI Phone Call"}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-purple-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
