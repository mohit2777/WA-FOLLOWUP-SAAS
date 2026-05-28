import Link from "next/link";
import { BookOpen, GitBranch, MessageSquare, PhoneCall } from "lucide-react";

import { listTransparencyAgents } from "@/lib/agent-transparency";

export default function AgentsIndexPage() {
  const agents = listTransparencyAgents();

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.16),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.18),_transparent_34%),linear-gradient(135deg,_#f8fafc,_#eef2ff_52%,_#ffffff)] p-6 shadow-sm sm:p-8">
        <div className="max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            Agent Transparency
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Understand the two live AI agent surfaces.
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">
            The app exposes Priya for WhatsApp and one voice provider agent.
            Each page shows the exact prompt layers, runtime inputs, connected
            knowledge bases, and the line between Priya-visible tools and
            app-owned workflow decisions.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <SummaryTile
            label="Prompt Layers"
            value="Two-part contract"
            helper="Workspace-editable Priya guidance and the read-only app-bound tool contract are shown separately."
          />
          <SummaryTile
            label="Tool Surfaces"
            value="Priya vs app"
            helper="The UI separates what Priya can call from what the app owns after the agent finalizes."
          />
          <SummaryTile
            label="Knowledge Links"
            value="Visible retrieval path"
            helper="Connected document labels and the shared KB gate are visible on every dedicated agent page."
          />
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {agents.map((agent) => {
          const ChannelIcon =
            agent.channel === "VAPI" ? PhoneCall : MessageSquare;

          return (
            <Link
              key={agent.id}
              href={`/dashboard/agents/${agent.id}`}
              className="group rounded-[30px] border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-white">
                  <ChannelIcon className="h-3.5 w-3.5" />
                  {agent.channel}
                </span>
                <GitBranch className="h-5 w-5 text-slate-400 transition group-hover:text-slate-700" />
              </div>

              <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">
                {agent.name}
              </h2>
              <p className="mt-2 text-sm font-medium uppercase tracking-[0.18em] text-slate-400">
                {agent.shortLabel}
              </p>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                {agent.summary}
              </p>

              <div className="mt-6 flex items-center justify-between rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                    View Surface
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-950">
                    Node map, prompt layers, runtime context, tools, knowledge
                  </p>
                </div>
                <BookOpen className="h-5 w-5 text-slate-500" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  helper,
}: {
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <div className="rounded-[26px] border border-slate-200 bg-white/80 p-5 backdrop-blur-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <p className="mt-3 text-xl font-semibold text-slate-950">{value}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{helper}</p>
    </div>
  );
}
