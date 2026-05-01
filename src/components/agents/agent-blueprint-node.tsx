"use client";

import { Handle, Position, type NodeProps } from "reactflow";

import { cn } from "@/lib/utils";

export type AgentBlueprintNodeData = {
  category: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  footnote?: string;
  tone:
    | "slate"
    | "cyan"
    | "amber"
    | "violet"
    | "emerald"
    | "rose";
};

const toneClasses: Record<AgentBlueprintNodeData["tone"], string> = {
  slate:
    "border-slate-800/80 bg-slate-950 text-slate-100 shadow-[0_18px_40px_rgba(15,23,42,0.35)]",
  cyan:
    "border-cyan-900/70 bg-cyan-950/95 text-cyan-50 shadow-[0_18px_40px_rgba(8,145,178,0.22)]",
  amber:
    "border-amber-900/70 bg-amber-950/95 text-amber-50 shadow-[0_18px_40px_rgba(217,119,6,0.22)]",
  violet:
    "border-violet-900/70 bg-violet-950/95 text-violet-50 shadow-[0_18px_40px_rgba(124,58,237,0.24)]",
  emerald:
    "border-emerald-900/70 bg-emerald-950/95 text-emerald-50 shadow-[0_18px_40px_rgba(5,150,105,0.24)]",
  rose:
    "border-rose-900/70 bg-rose-950/95 text-rose-50 shadow-[0_18px_40px_rgba(225,29,72,0.22)]",
};

const badgeClasses: Record<AgentBlueprintNodeData["tone"], string> = {
  slate: "bg-slate-800 text-slate-200",
  cyan: "bg-cyan-900/80 text-cyan-100",
  amber: "bg-amber-900/80 text-amber-100",
  violet: "bg-violet-900/80 text-violet-100",
  emerald: "bg-emerald-900/80 text-emerald-100",
  rose: "bg-rose-900/80 text-rose-100",
};

export default function AgentBlueprintNode({
  data,
}: NodeProps<AgentBlueprintNodeData>) {
  return (
    <div
      className={cn(
        "w-[280px] rounded-[28px] border p-4 backdrop-blur-sm",
        toneClasses[data.tone]
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-white/60 !bg-white/20"
      />
      <div className="space-y-3">
        <span
          className={cn(
            "inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
            badgeClasses[data.tone]
          )}
        >
          {data.category}
        </span>
        <div>
          <h3 className="text-sm font-semibold">{data.title}</h3>
          {data.subtitle ? (
            <p className="mt-1 text-xs leading-5 text-white/75">{data.subtitle}</p>
          ) : null}
        </div>
        {data.bullets && data.bullets.length > 0 ? (
          <div className="space-y-2">
            {data.bullets.map((bullet) => (
              <div
                key={bullet}
                className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] leading-5 text-white/85"
              >
                {bullet}
              </div>
            ))}
          </div>
        ) : null}
        {data.footnote ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-3 py-2 text-[10px] leading-5 text-white/60">
            {data.footnote}
          </div>
        ) : null}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-white/60 !bg-white/20"
      />
    </div>
  );
}
