"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { Zap } from "lucide-react";

export default function TriggerNode({ data }: NodeProps) {
  return (
    <div className="bg-white border-2 border-emerald-400 rounded-xl shadow-md px-4 py-3 min-w-[160px]">
      <div className="flex items-center gap-2">
        <div className="bg-emerald-100 p-1.5 rounded-lg">
          <Zap className="h-4 w-4 text-emerald-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-emerald-600 uppercase tracking-wider">
            Trigger
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || "Lead Enrolled"}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-emerald-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
