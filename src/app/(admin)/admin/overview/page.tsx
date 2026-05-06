"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  DollarSign,
  GitBranch,
  LucideIcon,
  MessageSquare,
  Phone,
  RefreshCw,
  Users,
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

type LoadState = "loading" | "ready" | "error";
type AttentionTone = "critical" | "warning" | "healthy";

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expenditure, setExpenditure] = useState<Expenditure | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");

  async function loadOverview() {
    try {
      setState((current) => (current === "ready" ? "ready" : "loading"));
      setError("");

      const [metricsResponse, expenditureResponse] = await Promise.all([
        fetch("/api/admin/metrics", { cache: "no-store" }),
        fetch("/api/admin/expenditure", { cache: "no-store" }),
      ]);

      if (!metricsResponse.ok || !expenditureResponse.ok) {
        throw new Error("Admin overview data could not be loaded.");
      }

      const [metricsData, expenditureData] = await Promise.all([
        metricsResponse.json(),
        expenditureResponse.json(),
      ]);

      setMetrics(metricsData.metrics);
      setExpenditure(expenditureData.expenditure);
      setState("ready");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Admin overview data could not be loaded."
      );
      setState("error");
    }
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  const attentionItems = useMemo(
    () => buildAttentionItems(metrics),
    [metrics]
  );

  if (state === "loading") {
    return <AdminOverviewSkeleton />;
  }

  if (state === "error" || !metrics || !expenditure) {
    return (
      <section className="rounded-lg border border-red-500/30 bg-red-950/30 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-200">
              Admin overview failed
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-white">
              Metrics are unavailable
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-red-100/80">
              {error ||
                "The page could not load platform metrics or expenditure data."}
            </p>
          </div>
          <button
            onClick={() => void loadOverview()}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-red-300/20 bg-red-500/10 px-4 text-sm font-medium text-red-50 hover:bg-red-500/20"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </section>
    );
  }

  const whatsappCoverage = coverage(metrics.activeWhatsApp, metrics.totalWorkspaces);
  const vapiCoverage = coverage(metrics.activeVapi, metrics.totalWorkspaces);
  const sequenceCoverage = coverage(metrics.totalSequences, metrics.totalWorkspaces);
  const knowledgeCoverage = coverage(metrics.totalKBDocs, metrics.totalWorkspaces);

  return (
    <div className="space-y-6">
      <PageHeader onRefresh={() => void loadOverview()} />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Client workspaces"
          value={formatCount(metrics.totalWorkspaces)}
          detail={`${formatCount(metrics.activeWhatsApp)} WhatsApp active`}
          icon={Users}
        />
        <StatCard
          label="Lead records"
          value={formatCount(metrics.totalLeads)}
          detail={`${formatCount(metrics.recentLeads)} new in 7 days`}
          icon={Bot}
        />
        <StatCard
          label="Conversations"
          value={formatCount(metrics.totalConversations)}
          detail={`${formatCount(metrics.totalMessages)} total messages`}
          icon={MessageSquare}
        />
        <StatCard
          label="Estimated spend"
          value={formatCurrency(expenditure.thisMonth.total)}
          detail="Current month total"
          icon={DollarSign}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1fr_0.9fr]">
        <Panel
          eyebrow="Rollout Readiness"
          title="Client setup coverage"
          action={
            <PanelLink href="/admin/customers" label="Open clients" />
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            <CoverageRow
              label="WhatsApp configured"
              value={`${formatCount(metrics.activeWhatsApp)} of ${formatCount(
                metrics.totalWorkspaces
              )}`}
              percent={whatsappCoverage}
              helper="Client workspaces that can receive and send WhatsApp messages."
            />
            <CoverageRow
              label="Vapi configured"
              value={`${formatCount(metrics.activeVapi)} of ${formatCount(
                metrics.totalWorkspaces
              )}`}
              percent={vapiCoverage}
              helper="Client workspaces with voice calling enabled."
            />
            <CoverageRow
              label="Sequences available"
              value={formatCount(metrics.totalSequences)}
              percent={sequenceCoverage}
              helper="Reusable follow-up flows across all clients."
            />
            <CoverageRow
              label="Knowledge documents"
              value={formatCount(metrics.totalKBDocs)}
              percent={knowledgeCoverage}
              helper="Documents available for grounded AI answers."
            />
          </div>
        </Panel>

        <Panel eyebrow="Attention" title="What to fix next">
          <div className="space-y-3">
            {attentionItems.map((item) => (
              <AttentionItem key={item.title} {...item} />
            ))}
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1fr]">
        <Panel
          eyebrow="Usage"
          title="Current platform activity"
          action={<PanelLink href="/admin/expenditure" label="View spend" />}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <CompactStat
              label="Messages this week"
              value={formatCount(metrics.recentMessages)}
              helper={`${formatCount(metrics.totalMessages)} all time`}
              icon={MessageSquare}
            />
            <CompactStat
              label="Calls logged"
              value={formatCount(metrics.totalCalls)}
              helper={`${formatCount(metrics.activeVapi)} voice-enabled clients`}
              icon={Phone}
            />
            <CompactStat
              label="Sequences"
              value={formatCount(metrics.totalSequences)}
              helper="Follow-up paths available"
              icon={GitBranch}
            />
            <CompactStat
              label="Knowledge docs"
              value={formatCount(metrics.totalKBDocs)}
              helper="RAG and tool grounding"
              icon={BookOpen}
            />
          </div>
        </Panel>

        <Panel eyebrow="Cost" title="Estimated expenditure">
          <div className="grid gap-3 lg:grid-cols-[0.85fr_1fr]">
            <div className="rounded-lg border border-slate-700 bg-slate-950 p-4">
              <p className="text-sm text-slate-400">This month</p>
              <p className="mt-2 text-3xl font-semibold text-white">
                {formatCurrency(expenditure.thisMonth.total)}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Based on WhatsApp messages, voice call minutes, and estimated AI
                token use.
              </p>
            </div>

            <div className="space-y-2">
              <CostLine
                label="WhatsApp messages"
                value={formatCurrency(expenditure.thisMonth.whatsapp)}
              />
              <CostLine
                label="AI calls"
                value={formatCurrency(expenditure.thisMonth.calls)}
              />
              <CostLine
                label="AI processing"
                value={formatCurrency(expenditure.thisMonth.ai)}
              />
              <div className="grid gap-2 pt-1 sm:grid-cols-2">
                <MiniCost
                  label="Last month"
                  value={formatCurrency(expenditure.lastMonth.total)}
                />
                <MiniCost
                  label="All time"
                  value={formatCurrency(expenditure.allTime.estimatedTotal)}
                />
              </div>
            </div>
          </div>
        </Panel>
      </section>
    </div>
  );
}

function PageHeader({ onRefresh }: { onRefresh: () => void }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950 p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Super Admin / Overview
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">
            Platform operations
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            Global client count, channel setup, lead activity, automation
            coverage, knowledge coverage, and estimated spend.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/customers"
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
          >
            <Users className="h-4 w-4" />
            Customers
          </Link>
          <button
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-100 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <article className="rounded-lg border border-slate-800 bg-slate-950 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-500">{detail}</p>
    </article>
  );
}

function Panel({
  eyebrow,
  title,
  action,
  children,
}: {
  eyebrow: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950 p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function PanelLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function CoverageRow({
  label,
  value,
  percent,
  helper,
}: {
  label: string;
  value: string;
  percent: number;
  helper: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-white">{label}</p>
          <p className="mt-1 text-sm text-slate-500">{helper}</p>
        </div>
        <span className="text-sm font-semibold text-slate-200">{value}</span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
          <div
            className={progressColor(percent)}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="w-10 text-right text-xs font-medium text-slate-400">
          {percent}%
        </span>
      </div>
    </div>
  );
}

function AttentionItem({
  title,
  description,
  href,
  cta,
  tone,
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
  tone: AttentionTone;
}) {
  const Icon = tone === "healthy" ? CheckCircle2 : AlertTriangle;
  const toneClass =
    tone === "critical"
      ? "text-red-300"
      : tone === "warning"
        ? "text-amber-300"
        : "text-emerald-300";

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${toneClass}`} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
          <Link
            href={href}
            className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-blue-300 hover:text-blue-200"
          >
            {cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function CompactStat({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
          <p className="mt-1 text-sm text-slate-500">{helper}</p>
        </div>
        <Icon className="h-5 w-5 text-slate-500" />
      </div>
    </div>
  );
}

function CostLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-slate-800 bg-slate-900/60 px-4 py-3">
      <span className="text-sm text-slate-300">{label}</span>
      <span className="text-sm font-semibold text-white">{value}</span>
    </div>
  );
}

function MiniCost({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold text-white">{value}</p>
    </div>
  );
}

function AdminOverviewSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading admin overview">
      <section className="rounded-lg border border-slate-800 bg-slate-950 p-5">
        <div className="h-3 w-40 rounded bg-slate-800" />
        <div className="mt-3 h-8 w-64 rounded bg-slate-800" />
        <div className="mt-3 h-4 w-full max-w-2xl rounded bg-slate-900" />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-lg border border-slate-800 bg-slate-950"
          />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1fr_0.9fr]">
        <div className="h-80 animate-pulse rounded-lg border border-slate-800 bg-slate-950" />
        <div className="h-80 animate-pulse rounded-lg border border-slate-800 bg-slate-950" />
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1fr]">
        <div className="h-72 animate-pulse rounded-lg border border-slate-800 bg-slate-950" />
        <div className="h-72 animate-pulse rounded-lg border border-slate-800 bg-slate-950" />
      </section>
    </div>
  );
}

function buildAttentionItems(metrics: Metrics | null) {
  if (!metrics) {
    return [];
  }

  const items: Array<{
    title: string;
    description: string;
    href: string;
    cta: string;
    tone: AttentionTone;
  }> = [];

  if (metrics.totalWorkspaces === 0) {
    items.push({
      title: "No client workspaces",
      description: "Create a client workspace before configuring channels or importing leads.",
      href: "/admin/customers",
      cta: "Create client",
      tone: "critical",
    });
  }

  if (metrics.totalWorkspaces > 0 && metrics.activeWhatsApp < metrics.totalWorkspaces) {
    items.push({
      title: "WhatsApp setup incomplete",
      description: `${formatCount(
        metrics.totalWorkspaces - metrics.activeWhatsApp
      )} workspace(s) do not have active WhatsApp configuration.`,
      href: "/admin/customers",
      cta: "Review clients",
      tone: metrics.activeWhatsApp === 0 ? "critical" : "warning",
    });
  }

  if (metrics.totalWorkspaces > 0 && metrics.activeVapi < metrics.totalWorkspaces) {
    items.push({
      title: "Voice calling not fully configured",
      description: `${formatCount(
        metrics.totalWorkspaces - metrics.activeVapi
      )} workspace(s) are missing active Vapi configuration.`,
      href: "/admin/customers",
      cta: "Open clients",
      tone: "warning",
    });
  }

  if (metrics.totalKBDocs === 0) {
    items.push({
      title: "Knowledge base is empty",
      description: "Agents will have weak grounding until client documents are uploaded.",
      href: "/admin/customers",
      cta: "Add knowledge",
      tone: "warning",
    });
  }

  if (metrics.totalSequences === 0) {
    items.push({
      title: "No follow-up sequences",
      description: "Reusable follow-up paths have not been published for any workspace.",
      href: "/admin/customers",
      cta: "Configure automation",
      tone: "warning",
    });
  }

  if (items.length === 0) {
    items.push({
      title: "Core setup is complete",
      description: "Client, messaging, voice, knowledge, and sequence layers are present.",
      href: "/admin/expenditure",
      cta: "Check costs",
      tone: "healthy",
    });
  }

  return items.slice(0, 5);
}

function coverage(active: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round((active / total) * 100)));
}

function progressColor(percent: number) {
  const color =
    percent >= 80
      ? "bg-emerald-400"
      : percent >= 40
        ? "bg-amber-400"
        : "bg-red-400";

  return `h-full rounded-full ${color}`;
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
