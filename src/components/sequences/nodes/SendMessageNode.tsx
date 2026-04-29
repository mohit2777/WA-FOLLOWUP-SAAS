"use client";

import { Handle, Position, NodeProps } from "reactflow";
import { MessageSquare, FileCheck, AlertTriangle } from "lucide-react";

export default function SendMessageNode({ data, selected }: NodeProps) {
  const hasTemplate = Boolean(data.templateId);
  const templateStatus = data.templateStatus;
  const templateName = data.templateDisplayName;

  const preview = hasTemplate
    ? templateName || "Template selected"
    : data.message && data.message.length > 40
      ? data.message.slice(0, 40) + "..."
      : data.message || "No message set";

  const statusColor =
    templateStatus === "APPROVED"
      ? "text-green-600 bg-green-50"
      : templateStatus === "REJECTED"
        ? "text-red-600 bg-red-50"
        : templateStatus === "PENDING"
          ? "text-yellow-600 bg-yellow-50"
          : "text-gray-500 bg-gray-50";

  return (
    <div
      className={`bg-white border-2 rounded-xl shadow-md px-4 py-3 min-w-[180px] max-w-[220px] transition-colors ${
        selected ? "border-blue-500 ring-2 ring-blue-200" : "border-blue-300"
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-blue-500 !w-3 !h-3 !border-2 !border-white"
      />
      <div className="flex items-center gap-2 mb-1.5">
        <div className="bg-blue-100 p-1.5 rounded-lg">
          {hasTemplate ? (
            <FileCheck className="h-4 w-4 text-blue-600" />
          ) : (
            <MessageSquare className="h-4 w-4 text-blue-600" />
          )}
        </div>
        <div>
          <p className="text-[10px] font-medium text-blue-600 uppercase tracking-wider">
            {hasTemplate ? "Template Msg" : "Message"}
          </p>
          <p className="text-xs font-semibold text-gray-800">
            {data.label || "Send Message"}
          </p>
        </div>
      </div>
      <p className="text-[10px] text-gray-500 bg-gray-50 rounded px-2 py-1 truncate">
        {preview}
      </p>
      {hasTemplate && templateStatus && (
        <div
          className={`flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded text-[9px] font-medium ${statusColor}`}
        >
          {templateStatus === "APPROVED" && <FileCheck className="h-2.5 w-2.5" />}
          {templateStatus === "REJECTED" && (
            <AlertTriangle className="h-2.5 w-2.5" />
          )}
          {templateStatus}
          {data.within24hNote && <span className="ml-auto">24h ok</span>}
        </div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-blue-500 !w-3 !h-3 !border-2 !border-white"
      />
    </div>
  );
}
