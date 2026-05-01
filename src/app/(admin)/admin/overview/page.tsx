"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  DollarSign,
  GitBranch,
  LucideIcon,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Target,
  TrendingUp,
  TriangleAlert,
  Users,
  Wifi,
} from "lucide-react";

interface Metrics {
  totalWorkspaces: number;
  totalLeads: number;
  totalConversations: number;
  totalMessages: number;
  totalCalls: number;
  totalSequences: number;
  totalKBDocs: number;
  activeWhatsApp: number;
  activeVapi: number;
  recentLeads: number;
  recentMessages: number;
}

interface Expenditure {
  thisMonth: {
    whatsapp: number;
    calls: number;
    ai: number;
    total: number;
  };
  lastMonth: {
    whatsapp: number;
    calls: number;
    ai: number;
    total: number;
  };
  allTime: {
    totalMessages: number;
    totalCalls: number;
    estimatedTotal: number;
  };
}

export default function AdminDashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expenditure, setExpenditure] = useState<Expenditure | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const [metricsResponse, expenditureResponse] = await Promise.all([
          fetch("/api/admin/metrics"),
          fetch("/api/admin/expenditure"),
        ]);

        if (!metricsResponse.ok || !expenditureResponse.ok) {
          throw new Error("The platform dashboard could not be loaded.");
        }

        const [metricsData, expenditureData] = await Promise.all([
          metricsResponse.json(),
          expenditureResponse.json(),
        ]);

        if (cancelled) {
          return;
        }

        setMetrics(metricsData.metrics);
        setExpenditure(expenditureData.expenditure);
      } catch (caughtError) {
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "The platform dashboard could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const summaryCards = useMemo(() => {
    if (!metrics) {
      return [];
    }

    return [
      {
        label: "Client Workspaces",
        value: formatCount(metrics.totalWorkspaces),
        hint:
          metrics.totalWorkspaces === 0
            ? "No tenants created yet"
            : `${formatCount(metrics.activeWhatsApp)} WhatsApp live`,
        icon: Users,
        iconClassName: "text-rose-200",
        chipClassName: "bg-rose-500/14 border-rose-400/18",
      },
      {
        label: "Lead Inventory",
        value: formatCount(metrics.totalLeads),
        hint: `${formatCount(metrics.recentLeads)} added in the last 7 days`,
        icon: Target,
        iconClassName: "text-emerald-200",
        chipClassName: "bg-emerald-500/14 border-emerald-400/18",
      },
      {
        label: "Conversations",
        value: formatCount(metrics.totalConversations),
        hint: `${formatCount(metrics.totalMessages)} total messages sent`,
        icon: MessageSquare,
        iconClassName: "text-sky-200",
        chipClassName: "bg-sky-500/14 border-sky-400/18",
      },
      {
        label: "Voice Activity",
        value: formatCount(metrics.totalCalls),
        hint:
          metrics.activeVapi > 0
            ? `${formatCount(metrics.activeVapi)} voice stacks live`
            : "Voice layer not active yet",
        icon: Phone,
        iconClassName: "text-amber-200",
        chipClassName: "bg-amber-500/14 border-amber-400/18",
      },
      {
        label: "Sequences Live",
        value: formatCount(metrics.totalSequences),
        hint:
          metrics.totalSequences === 0
            ? "No automated follow-up paths yet"
            : "Automation paths ready to enroll leads",
        icon: GitBranch,
        iconClassName: "text-cyan-200",
        chipClassName: "bg-cyan-500/14 border-cyan-400/18",
      },
      {
        label: "Knowledge Loaded",
        value: formatCount(metrics.totalKBDocs),
        hint:
          metrics.totalKBDocs === 0
            ? "No RAG documents uploaded yet"
            : "Documents available for agent grounding",
        icon: BookOpen,
        iconClassName: "text-fuchsia-200",
        chipClassName: "bg-fuchsia-500/14 border-fuchsia-400/18",
      },
    ];
  }, [metrics]);

  const platformSignals = useMemo(() => {
    if (!metrics) {
      return [];
    }

    const workspaceCount = metrics.totalWorkspaces;
    const workspaceSafeCount = workspaceCount || 1;

    return [
      {
        label: "WhatsApp coverage",
        value: `${formatCount(metrics.activeWhatsApp)} / ${formatCount(workspaceCount)}`,
        percent:
          workspaceCount === 0
            ? 0
            : Math.round((metrics.activeWhatsApp / workspaceSafeCount) * 100),
        note:
          metrics.activeWhatsApp === workspaceCount && workspaceCount > 0
            ? "All workspaces can message"
            : "Some workspaces still need channel setup",
      },
      {
        label: "Voice coverage",
        value: `${formatCount(metrics.activeVapi)} / ${formatCount(workspaceCount)}`,
        percent:
          workspaceCount === 0
            ? 0
            : Math.round((metrics.activeVapi / workspaceSafeCount) * 100),
        note:
          metrics.activeVapi === 0
            ? "Voice automation is still offline"
            : "Vapi is only live on part of the fleet",
      },
      {
        label: "Knowledge depth",
        value: formatCount(metrics.totalKBDocs),
        percent:
          workspaceCount === 0
            ? 0
            : Math.min(
                100,
                Math.round((metrics.totalKBDocs / workspaceSafeCount) * 100)
              ),
        note:
          metrics.totalKBDocs === 0
            ? "RAG has not been seeded yet"
            : "Knowledge volume is growing across clients",
      },
      {
        label: "Automation rollout",
        value: formatCount(metrics.totalSequences),
        percent:
          workspaceCount === 0
            ? 0
            : Math.min(
                100,
                Math.round((metrics.totalSequences / workspaceSafeCount) * 100)
              ),
        note:
          metrics.totalSequences === 0
            ? "No repeatable follow-up systems exist yet"
            : "Sequences are available for active workspaces",
      },
    ];
  }, [metrics]);

  const actionItems = useMemo(() => {
    if (!metrics) {
      return [];
    }

    const items = [];

    if (metrics.totalWorkspaces === 0) {
      items.push({
        title: "Create the first client workspace",
        description:
          "Nothing else in the platform can turn on until the first client workspace exists.",
        href: "/admin/customers",
        cta: "Create client",
        urgent: true,
      });
    }

    if (metrics.totalWorkspaces > 0 && metrics.activeWhatsApp === 0) {
      items.push({
        title: "Finish the first WhatsApp rollout",
        description:
          "All current workspaces are still disconnected from the channel that drives follow-up volume.",
        href: "/admin/customers",
        cta: "Open customers",
        urgent: true,
      });
    }

    if (metrics.totalWorkspaces > 0 && metrics.activeVapi < metrics.totalWorkspaces) {
      items.push({
        title: "Extend voice coverage",
        description:
          "Some clients still cannot receive AI call follow-ups, which leaves a gap in the automation stack.",
        href: "/admin/customers",
        cta: "Review clients",
        urgent: false,
      });
    }

    if (metrics.totalKBDocs === 0) {
      items.push({
        title: "Seed the knowledge layer",
        description:
          "The assistants are running without grounded documents, which weakens both RAG replies and call tools.",
        href: "/admin/customers",
        cta: "Open clients",
        urgent: false,
      });
    }

    if (metrics.totalSequences === 0) {
      items.push({
        title: "Publish the first sequence",
        description:
          "No workspaces have reusable follow-up automation yet, so operators are still carrying everything manually.",
        href: "/admin/customers",
        cta: "Go to customers",
        urgent: false,
      });
    }

    if (items.length === 0) {
      items.push({
        title: "Platform foundation looks healthy",
        description:
          "All major control layers are present. Shift attention to spend anomalies, client outcomes, and optimization.",
        href: "/admin/expenditure",
        cta: "Review spend",
        urgent: false,
      });
    }

    return items.slice(0, 4);
  }, [metrics]);

  if (loading) {
    return <AdminOverviewSkeleton />;
  }

  if (error || !metrics || !expenditure) {
    return (
      <div className="rounded-[30px] border border-red-500/20 bg-red-500/10 p-8 text-white shadow-[0_24px_80px_rgba(120,28,28,0.16)]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.28em] text-red-200/80">
              Dashboard unavailable
            </p>
            <h1 className="mt-3 text-3xl font-semibold">
              The super-admin control room did not load.
            </h1>
            <p className="mt-3 text-sm leading-6 text-red-100/85">
              {error ||
                "A platform request failed before the dashboard could render."}
            </p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.08] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.14]"
          >
            <RefreshCw className="h-4 w-4" />
            Reload page
          </button>
        </div>
      </div>
    );
  }

  const stackCoverage =
    metrics.totalWorkspaces === 0
      ? 0
      : Math.round(
          ((metrics.activeWhatsApp + metrics.activeVapi) /
            (metrics.totalWorkspaces * 2)) *
            100
        );

  return (
    <div className="space-y-6 lg:space-y-8">
      <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[linear-gradient(145deg,rgba(13,20,39,0.96),rgba(9,14,28,0.92))] p-6 shadow-[0_24px_90px_rgba(3,6,18,0.55)] sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-0 top-0 h-40 w-40 rounded-full bg-red-500/12 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-cyan-400/12 blur-3xl" />
        </div>

        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs uppercase tracking-[0.28em] text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-red-200" />
              Platform command
            </div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              See the fleet, the gaps, and the cost pressure from one operator view.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              This dashboard is the super-admin cockpit for client rollout health,
              recent lead motion, and channel readiness across every workspace.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <HeroChip
                label="Stack coverage"
                value={`${stackCoverage}%`}
              />
              <HeroChip
                label="This month spend"
                value={formatCurrency(expenditure.thisMonth.total)}
              />
              <HeroChip
                label="Recent motion"
                value={formatCount(metrics.recentLeads + metrics.recentMessages)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:w-[30rem]">
            <HeroSnapshot
              label="Client workspaces"
              value={formatCount(metrics.totalWorkspaces)}
              detail={
                metrics.totalWorkspaces === 0
                  ? "No tenant accounts yet"
                  : `${formatCount(metrics.activeWhatsApp)} on WhatsApp`
              }
            />
            <HeroSnapshot
              label="Voice-enabled clients"
              value={formatCount(metrics.activeVapi)}
              detail={
                metrics.activeVapi === 0
                  ? "Voice layer offline"
                  : `${formatCount(metrics.totalCalls)} total calls logged`
              }
            />
            <HeroSnapshot
              label="Knowledge documents"
              value={formatCount(metrics.totalKBDocs)}
              detail="Grounding available for RAG and tools"
            />
            <HeroSnapshot
              label="All-time estimated spend"
              value={formatCurrency(expenditure.allTime.estimatedTotal)}
              detail="Messages, voice, and AI processing"
            />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {summaryCards.map((card) => (
          <MetricCard key={card.label} {...card} />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <section className="rounded-[30px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_18px_70px_rgba(3,6,18,0.42)] sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.26em] text-slate-400">
                  Activity pulse
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-white">
                  Last 7 days
                </h2>
              </div>
              <div className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300">
                Current totals stay visible underneath
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <SpotlightStat
                label="New leads"
                value={formatCount(metrics.recentLeads)}
                helper="Fresh contacts entering the platform this week"
                toneClassName="text-emerald-200"
              />
              <SpotlightStat
                label="Messages sent"
                value={formatCount(metrics.recentMessages)}
                helper="Outbound volume crossing all workspaces"
                toneClassName="text-sky-200"
              />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-[24px] border border-white/10 bg-[#091324] p-5">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-300" />
                  <h3 className="text-sm font-semibold text-white">
                    Workload ledger
                  </h3>
                </div>
                <div className="mt-4 space-y-4">
                  <SignalMeter
                    label="Conversations"
                    value={formatCount(metrics.totalConversations)}
                    percent={
                      metrics.totalMessages === 0
                        ? 0
                        : Math.min(
                            100,
                            Math.round(
                              (metrics.totalConversations /
                                Math.max(metrics.totalMessages, 1)) *
                                100
                            )
                          )
                    }
                    note="Conversation shells relative to total message volume"
                  />
                  <SignalMeter
                    label="Messages"
                    value={formatCount(metrics.totalMessages)}
                    percent={100}
                    note="Complete outbound and inbound message inventory"
                  />
                  <SignalMeter
                    label="Calls"
                    value={formatCount(metrics.totalCalls)}
                    percent={
                      metrics.totalMessages === 0
                        ? 0
                        : Math.min(
                            100,
                            Math.round(
                              (metrics.totalCalls / Math.max(metrics.totalMessages, 1)) *
                                100
                            )
                          )
                    }
                    note="Voice follow-up footprint versus message activity"
                  />
                </div>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-[#091324] p-5">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-cyan-300" />
                  <h3 className="text-sm font-semibold text-white">
                    Control cues
                  </h3>
                </div>
                <div className="mt-4 space-y-4 text-sm text-slate-300">
                  <InsightRow
                    label="Connected stack"
                    value={`${stackCoverage}%`}
                    note="WhatsApp and voice readiness across the full workspace fleet"
                  />
                  <InsightRow
                    label="Recent motion"
                    value={formatCount(metrics.recentLeads + metrics.recentMessages)}
                    note="Combined signal from new leads and outbound volume"
                  />
                  <InsightRow
                    label="Automation inventory"
                    value={formatCount(metrics.totalSequences)}
                    note="Reusable follow-up paths available for operators"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[30px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_18px_70px_rgba(3,6,18,0.42)] sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.26em] text-slate-400">
                  Operator queue
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-white">
                  What needs attention next
                </h2>
              </div>
              <Link
                href="/admin/customers"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/[0.08] hover:text-white"
              >
                Open customers
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 space-y-3">
              {actionItems.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[24px] border border-white/10 bg-[#091324] p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        {item.urgent ? (
                          <TriangleAlert className="h-4 w-4 text-amber-300" />
                        ) : (
                          <Bot className="h-4 w-4 text-cyan-300" />
                        )}
                        <h3 className="text-sm font-semibold text-white">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-300">
                        {item.description}
                      </p>
                    </div>

                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-medium text-white transition hover:bg-white/[0.1]"
                    >
                      {item.cta}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-[30px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_18px_70px_rgba(3,6,18,0.42)] sm:p-7">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-red-200" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Spend radar
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Estimated platform expenditure
                </h2>
              </div>
            </div>

            <div className="mt-6 rounded-[24px] border border-red-400/16 bg-[linear-gradient(135deg,rgba(127,29,29,0.28),rgba(9,14,28,0.8))] p-5">
              <p className="text-xs uppercase tracking-[0.24em] text-red-100/80">
                This month
              </p>
              <p className="mt-3 text-4xl font-semibold text-white">
                {formatCurrency(expenditure.thisMonth.total)}
              </p>
              <p className="mt-2 text-sm text-red-100/80">
                Variable cost across messaging, AI calling, and model processing.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <CostLine
                label="WhatsApp messages"
                value={formatCurrency(expenditure.thisMonth.whatsapp)}
              />
              <CostLine
                label="AI calls (Vapi)"
                value={formatCurrency(expenditure.thisMonth.calls)}
              />
              <CostLine
                label="AI processing"
                value={formatCurrency(expenditure.thisMonth.ai)}
              />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <MiniSpendCard
                label="Last month"
                value={formatCurrency(expenditure.lastMonth.total)}
              />
              <MiniSpendCard
                label="All time"
                value={formatCurrency(expenditure.allTime.estimatedTotal)}
              />
            </div>
          </section>

          <section className="rounded-[30px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_18px_70px_rgba(3,6,18,0.42)] sm:p-7">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-5 w-5 text-cyan-200" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Channel readiness
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Rollout coverage
                </h2>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {platformSignals.map((signal) => (
                <SignalMeter
                  key={signal.label}
                  label={signal.label}
                  value={signal.value}
                  percent={signal.percent}
                  note={signal.note}
                />
              ))}
            </div>

            <div className="mt-6 rounded-[24px] border border-white/10 bg-[#091324] p-5">
              <div className="flex items-center gap-2">
                <Wifi className="h-4 w-4 text-emerald-300" />
                <h3 className="text-sm font-semibold text-white">
                  Platform balance
                </h3>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                The platform is strongest when client creation, channel rollout,
                knowledge loading, and automation publishing advance together.
                Use the queue on the left to close whichever layer is lagging.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClassName,
  chipClassName,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  iconClassName: string;
  chipClassName: string;
}) {
  return (
    <article className="rounded-[26px] border border-white/10 bg-white/[0.04] p-5 shadow-[0_18px_60px_rgba(3,6,18,0.36)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${chipClassName}`}
        >
          <Icon className={`h-5 w-5 ${iconClassName}`} />
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-300">{hint}</p>
    </article>
  );
}

function SpotlightStat({
  label,
  value,
  helper,
  toneClassName,
}: {
  label: string;
  value: string;
  helper: string;
  toneClassName: string;
}) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-[#091324] p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-3 text-4xl font-semibold ${toneClassName}`}>{value}</p>
      <p className="mt-3 text-sm leading-6 text-slate-300">{helper}</p>
    </div>
  );
}

function SignalMeter({
  label,
  value,
  percent,
  note,
}: {
  label: string;
  value: string;
  percent: number;
  note: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-white">{label}</p>
          <p className="mt-1 text-xs text-slate-400">{note}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-white">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{percent}%</p>
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/8">
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,rgba(248,113,113,0.95),rgba(34,211,238,0.95))]"
          style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
        />
      </div>
    </div>
  );
}

function InsightRow({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-4">
        <span className="font-medium text-white">{label}</span>
        <span className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-slate-100">
          {value}
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">{note}</p>
    </div>
  );
}

function CostLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[20px] border border-white/10 bg-[#091324] px-4 py-3">
      <span className="text-sm text-slate-300">{label}</span>
      <span className="text-sm font-semibold text-white">{value}</span>
    </div>
  );
}

function MiniSpendCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-[#091324] p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-3 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function HeroChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-full border border-white/10 bg-white/[0.05] px-4 py-2">
      <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function HeroSnapshot({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.05] p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-3 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm leading-6 text-slate-300">{detail}</p>
    </div>
  );
}

function AdminOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] p-8">
        <div className="h-4 w-36 animate-pulse rounded-full bg-white/10" />
        <div className="mt-5 h-10 w-full max-w-3xl animate-pulse rounded-2xl bg-white/10" />
        <div className="mt-4 h-5 w-full max-w-2xl animate-pulse rounded-full bg-white/5" />
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-[22px] bg-white/5"
            />
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-40 animate-pulse rounded-[26px] border border-white/10 bg-white/[0.04]"
          />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[28rem] animate-pulse rounded-[30px] border border-white/10 bg-white/[0.04]" />
        <div className="h-[28rem] animate-pulse rounded-[30px] border border-white/10 bg-white/[0.04]" />
      </div>
    </div>
  );
}

function formatCount(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
