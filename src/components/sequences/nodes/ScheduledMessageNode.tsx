"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { CalendarClock } from "lucide-react";

export default function ScheduledMessageNode({ data, selected }: NodeProps) {
  const preview =
    data.message && data.message.length > 40
      ? data.message.slice(0, 40) + "..."
      : data.message || "No message set";

  const schedule = data.days
    ? `After ${data.days}d at ${data.time || "11:00"}`
    : `At ${data.time || "11:00"}`;

  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[180px] max-w-[220px] transition-colors ${
        selected ? "border-teal-500 ring-2 ring-teal-200" : "border-teal-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-teal-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2 mb-1.5">
        <div className="bg-teal-100 p-1.5 rounded-lg">
          <CalendarClock className="h-4 w-4 text-teal-600" />
        </div>
        <div>
          <p className="text-[10px] font-medium text-teal-600 uppercase tracking-wider">
            Scheduled
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || schedule}
          </p>
        </div>
      </div>
      <p className="text-[10px] text-gray-500 bg-gray-50 rounded px-2 py-1 truncate">
        {preview}
      </p>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-teal-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
