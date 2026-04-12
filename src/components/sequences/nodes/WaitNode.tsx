"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { Clock } from "lucide-react";

function formatWaitLabel(data: any): string {
  const parts: string[] = [];
  if (data.days && data.days > 0) parts.push(`${data.days}d`);
  if (data.hours && data.hours > 0) parts.push(`${data.hours}h`);
  if (data.minutes && data.minutes > 0) parts.push(`${data.minutes}m`);
  return parts.length > 0 ? `Wait ${parts.join(" ")}` : "Wait 1h";
}

export default function WaitNode({ data, selected }: NodeProps) {
  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[160px] transition-colors ${
        selected ? "border-orange-500 ring-2 ring-orange-200" : "border-orange-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-orange-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2">
        <div className="bg-orange-100 p-1.5 rounded-lg">
          <Clock className="h-4 w-4 text-orange-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-orange-600 uppercase tracking-wider">
            Wait
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || formatWaitLabel(data)}
          </p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-orange-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
