"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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

import styles from "./overview.module.css";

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
type StatTone = "cyan" | "amber" | "emerald" | "rose";

const REFRESH_SHIMMER_MS = 520;

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expenditure, setExpenditure] = useState<Expenditure | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const stateRef = useRef<LoadState>("loading");
  const hasDataRef = useRef(false);

  const loadOverview = useCallback(async (options: { refresh?: boolean } = {}) => {
    const shouldShowRefresh = options.refresh && stateRef.current === "ready";
    const startedAt = Date.now();

    try {
      if (shouldShowRefresh) {
        setIsRefreshing(true);
      } else {
        stateRef.current = "loading";
        setState("loading");
      }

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

      if (shouldShowRefresh) {
        const remaining = REFRESH_SHIMMER_MS - (Date.now() - startedAt);
        if (remaining > 0) {
          await wait(remaining);
        }
      }

      setMetrics(metricsData.metrics);
      setExpenditure(expenditureData.expenditure);
      setLastRefreshedAt(new Date());
      setRefreshNonce((current) => current + 1);
      hasDataRef.current = true;
      stateRef.current = "ready";
      setState("ready");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Admin overview data could not be loaded."
      );

      if (!hasDataRef.current) {
        stateRef.current = "error";
        setState("error");
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const attentionItems = useMemo(() => buildAttentionItems(metrics), [metrics]);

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
  const lastRefreshedLabel = formatLastRefreshed(lastRefreshedAt, now);

  return (
    <div className={`${styles.overview} space-y-6`}>
      <PageHeader
        isRefreshing={isRefreshing}
        lastRefreshedLabel={lastRefreshedLabel}
        onRefresh={() => void loadOverview({ refresh: true })}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Client workspaces"
          value={metrics.totalWorkspaces}
          formatter={formatCount}
          detail={`${formatCount(metrics.activeWhatsApp)} WhatsApp active`}
          icon={Users}
          tone="cyan"
          refreshKey={refreshNonce}
          isRefreshing={isRefreshing}
          delay={80}
          sparkSeed={1}
        />
        <StatCard
          label="Lead records"
          value={metrics.totalLeads}
          formatter={formatCount}
          detail={`${formatCount(metrics.recentLeads)} new in 7 days`}
          icon={Bot}
          tone="emerald"
          refreshKey={refreshNonce}
          isRefreshing={isRefreshing}
          delay={150}
          sparkSeed={2}
        />
        <StatCard
          label="Conversations"
          value={metrics.totalConversations}
          formatter={formatCount}
          detail={`${formatCount(metrics.totalMessages)} total messages`}
          icon={MessageSquare}
          tone="amber"
          refreshKey={refreshNonce}
          isRefreshing={isRefreshing}
          delay={220}
          sparkSeed={3}
        />
        <StatCard
          label="Estimated spend"
          value={expenditure.thisMonth.total}
          formatter={formatCurrency}
          detail="Current month total"
          icon={DollarSign}
          tone="rose"
          refreshKey={refreshNonce}
          isRefreshing={isRefreshing}
          delay={290}
          sparkSeed={4}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1fr_0.9fr]">
        <Panel
          eyebrow="Rollout Readiness"
          title="Client setup coverage"
          delay={360}
          action={<PanelLink href="/admin/customers" label="Open clients" />}
        >
          <div className="grid gap-3 md:grid-cols-2">
            <CoverageRow
              label="WhatsApp configured"
              value={`${formatCount(metrics.activeWhatsApp)} of ${formatCount(
                metrics.totalWorkspaces
              )}`}
              percent={whatsappCoverage}
              helper="Client workspaces that can receive and send WhatsApp messages."
              refreshKey={refreshNonce}
              delay={420}
            />
            <CoverageRow
              label="Voice configured"
              value={`${formatCount(metrics.activeVapi)} of ${formatCount(
                metrics.totalWorkspaces
              )}`}
              percent={vapiCoverage}
              helper="Client workspaces with Vapi or Bolna calling enabled."
              refreshKey={refreshNonce}
              delay={490}
            />
            <CoverageRow
              label="Sequences available"
              value={formatCount(metrics.totalSequences)}
              percent={sequenceCoverage}
              helper="Reusable follow-up flows across all clients."
              refreshKey={refreshNonce}
              delay={560}
            />
            <CoverageRow
              label="Knowledge documents"
              value={formatCount(metrics.totalKBDocs)}
              percent={knowledgeCoverage}
              helper="Documents available for grounded AI answers."
              refreshKey={refreshNonce}
              delay={630}
            />
          </div>
        </Panel>

        <Panel eyebrow="Attention" title="What to fix next" delay={430}>
          <div className={styles.attentionList}>
            {attentionItems.map((item, index) => (
              <AttentionItem
                key={item.title}
                index={index}
                {...item}
              />
            ))}
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1fr]">
        <Panel
          eyebrow="Usage"
          title="Current platform activity"
          delay={500}
          action={<PanelLink href="/admin/expenditure" label="View spend" />}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <CompactStat
              label="Messages this week"
              value={metrics.recentMessages}
              formatter={formatCount}
              helper={`${formatCount(metrics.totalMessages)} all time`}
              icon={MessageSquare}
              refreshKey={refreshNonce}
              isRefreshing={isRefreshing}
            />
            <CompactStat
              label="Calls logged"
              value={metrics.totalCalls}
              formatter={formatCount}
              helper={`${formatCount(metrics.activeVapi)} voice-enabled clients`}
              icon={Phone}
              refreshKey={refreshNonce}
              isRefreshing={isRefreshing}
            />
            <CompactStat
              label="Sequences"
              value={metrics.totalSequences}
              formatter={formatCount}
              helper="Follow-up paths available"
              icon={GitBranch}
              refreshKey={refreshNonce}
              isRefreshing={isRefreshing}
            />
            <CompactStat
              label="Knowledge docs"
              value={metrics.totalKBDocs}
              formatter={formatCount}
              helper="RAG and tool grounding"
              icon={BookOpen}
              refreshKey={refreshNonce}
              isRefreshing={isRefreshing}
            />
          </div>
        </Panel>

        <Panel eyebrow="Cost" title="Estimated expenditure" delay={570}>
          <div className="grid gap-3 lg:grid-cols-[0.85fr_1fr]">
            <div className={styles.costHero}>
              <p className={styles.costLabel}>This month</p>
              <p className={`${styles.costValue} ${styles.displayFont}`}>
                <CountUpNumber
                  value={expenditure.thisMonth.total}
                  formatter={formatCurrency}
                  refreshKey={refreshNonce}
                />
              </p>
              <p className={styles.costHelper}>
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

function PageHeader({
  isRefreshing,
  lastRefreshedLabel,
  onRefresh,
}: {
  isRefreshing: boolean;
  lastRefreshedLabel: string;
  onRefresh: () => void;
}) {
  return (
    <section className={`${styles.headerPanel} ${styles.fadeUp}`}>
      <div className={styles.headerContent}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <nav className={`${styles.breadcrumb} ${styles.monoLabel}`} aria-label="Breadcrumb">
              <span>Super Admin</span>
              <span className={styles.breadcrumbSeparator}>/</span>
              <span>Operations</span>
              <span className={styles.breadcrumbSeparator}>/</span>
              <span>Overview</span>
            </nav>
            <h1 className={`${styles.headerTitle} ${styles.displayFont}`}>
              Platform operations
            </h1>
            <p className={styles.headerCopy}>
              Global client count, channel setup, lead activity, automation
              coverage, knowledge coverage, and estimated spend.
            </p>
          </div>

          <div className={styles.headerActions}>
            <Link href="/admin/customers" className={styles.customerButton}>
              <Users className="h-4 w-4" />
              Customers
            </Link>
            <div className={styles.refreshCluster}>
              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                className={joinClasses(
                  styles.refreshButton,
                  isRefreshing && styles.refreshing
                )}
                aria-label="Refresh overview metrics"
                title="Refresh overview metrics"
              >
                <RefreshCw className={styles.refreshIcon} />
                <span className="sr-only">Refresh</span>
              </button>
              <span className={styles.lastRefreshed}>
                Last refreshed: {lastRefreshedLabel}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  formatter,
  detail,
  icon: Icon,
  tone,
  refreshKey,
  isRefreshing,
  delay,
  sparkSeed,
}: {
  label: string;
  value: number;
  formatter: (value: number) => string;
  detail: string;
  icon: LucideIcon;
  tone: StatTone;
  refreshKey: number;
  isRefreshing: boolean;
  delay: number;
  sparkSeed: number;
}) {
  const isZero = Math.abs(value) < 0.005;

  return (
    <article
      className={joinClasses(
        styles.statCard,
        styles[tone],
        styles.fadeUp,
        isRefreshing && styles.isRefreshing
      )}
      style={delayStyle(delay)}
    >
      <span className={styles.shimmerLayer} aria-hidden="true" />
      <div className={styles.statContent}>
        <div className={styles.statTop}>
          <div>
            <p className={styles.statLabel}>{label}</p>
            <p
              className={joinClasses(
                styles.statValue,
                styles.displayFont,
                isZero && styles.zeroAttention
              )}
            >
              <CountUpNumber
                value={value}
                formatter={formatter}
                refreshKey={refreshKey}
              />
            </p>
          </div>
          <div className={styles.iconBox}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <p className={styles.statDetail}>{detail}</p>
        <div className={styles.sparkline}>
          <Sparkline value={value} tone={tone} seed={sparkSeed} />
          <span
            className={joinClasses(styles.liveDot, isZero && styles.zeroDot)}
            aria-hidden="true"
          />
        </div>
      </div>
    </article>
  );
}

function Panel({
  eyebrow,
  title,
  action,
  children,
  delay,
}: {
  eyebrow: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  delay: number;
}) {
  return (
    <section className={`${styles.panel} ${styles.fadeUp}`} style={delayStyle(delay)}>
      <div className={styles.panelHeader}>
        <div>
          <p className={`${styles.eyebrow} ${styles.monoLabel}`}>{eyebrow}</p>
          <h2 className={styles.panelTitle}>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function PanelLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={styles.panelLink}>
      {label}
      <ArrowRight className={styles.ctaArrow} />
    </Link>
  );
}

function CoverageRow({
  label,
  value,
  percent,
  helper,
  refreshKey,
  delay,
}: {
  label: string;
  value: string;
  percent: number;
  helper: string;
  refreshKey: number;
  delay: number;
}) {
  return (
    <div className={styles.coverageCard}>
      <div className={styles.coverageHeader}>
        <div>
          <p className={styles.coverageLabel}>{label}</p>
          <p className={styles.coverageHelper}>{helper}</p>
        </div>
        <span className={styles.coverageValue}>{value}</span>
      </div>
      <div className={styles.progressWrap}>
        <div className={styles.progressTrack}>
          <div
            className={joinClasses(styles.progressFill, progressClass(percent))}
            style={progressStyle(percent, delay)}
          />
        </div>
        <span className={`${styles.progressPercent} ${styles.displayFont}`}>
          <CountUpNumber
            value={percent}
            formatter={(nextValue) => `${Math.round(nextValue)}%`}
            refreshKey={refreshKey}
          />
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
  index,
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
  tone: AttentionTone;
  index: number;
}) {
  const Icon = tone === "healthy" ? CheckCircle2 : AlertTriangle;
  const iconClass =
    tone === "critical"
      ? styles.criticalIcon
      : tone === "warning"
        ? styles.warningIcon
        : styles.healthyIcon;

  return (
    <div
      className={`${styles.attentionItem} ${styles.slideIn}`}
      style={delayStyle(120 + index * 85)}
    >
      <div className={styles.attentionLayout}>
        <div className={joinClasses(styles.attentionIcon, iconClass)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={styles.attentionTitle}>{title}</h3>
          <p className={styles.attentionDescription}>{description}</p>
          <Link href={href} className={styles.attentionCta}>
            {cta}
            <ArrowRight className={styles.ctaArrow} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function CompactStat({
  label,
  value,
  formatter,
  helper,
  icon: Icon,
  refreshKey,
  isRefreshing,
}: {
  label: string;
  value: number;
  formatter: (value: number) => string;
  helper: string;
  icon: LucideIcon;
  refreshKey: number;
  isRefreshing: boolean;
}) {
  const isZero = Math.abs(value) < 0.005;

  return (
    <div
      className={joinClasses(styles.compactStat, isRefreshing && styles.isRefreshing)}
    >
      <span className={styles.shimmerLayer} aria-hidden="true" />
      <div className={styles.compactTop}>
        <div>
          <p className={styles.compactLabel}>{label}</p>
          <p
            className={joinClasses(
              styles.compactValue,
              styles.displayFont,
              isZero && styles.zeroAttention
            )}
          >
            <CountUpNumber
              value={value}
              formatter={formatter}
              refreshKey={refreshKey}
            />
          </p>
          <p className={styles.compactHelper}>{helper}</p>
        </div>
        <Icon className={styles.compactIcon} />
      </div>
    </div>
  );
}

function CostLine({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.costLine}>
      <span className={styles.costLabel}>{label}</span>
      <span className={styles.costLineValue}>{value}</span>
    </div>
  );
}

function MiniCost({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.miniCost}>
      <p className={`${styles.miniCostLabel} ${styles.monoLabel}`}>{label}</p>
      <p className={`${styles.miniCostValue} ${styles.displayFont}`}>{value}</p>
    </div>
  );
}

function Sparkline({
  value,
  tone,
  seed,
}: {
  value: number;
  tone: StatTone;
  seed: number;
}) {
  const points = useMemo(() => buildSparklinePoints(value, seed), [value, seed]);

  return (
    <svg
      className={styles.sparklineSvg}
      viewBox="0 0 84 32"
      aria-hidden="true"
      style={{ color: toneColor(tone) }}
    >
      <polyline className={styles.sparklinePath} points={points} />
    </svg>
  );
}

function CountUpNumber({
  value,
  formatter,
  refreshKey,
}: {
  value: number;
  formatter: (value: number) => string;
  refreshKey: number;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValue = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      previousValue.current = value;
      setDisplayValue(value);
      return;
    }

    const from = previousValue.current;
    const to = value;
    const startedAt = performance.now();
    let frameId = 0;

    function tick(timestamp: number) {
      const elapsed = timestamp - startedAt;
      const progress = Math.min(1, elapsed / 860);
      const eased = easeOutCubic(progress);
      setDisplayValue(from + (to - from) * eased);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        previousValue.current = to;
      }
    }

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [value, refreshKey]);

  return <>{formatter(displayValue)}</>;
}

function AdminOverviewSkeleton() {
  return (
    <div className={`${styles.overview} space-y-6`} aria-label="Loading admin overview">
      <section className={`${styles.headerPanel} ${styles.skeletonBlock} h-40`} />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className={`${styles.skeletonBlock} h-36`}
            style={delayStyle(index * 80)}
          />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1fr_0.9fr]">
        <div className={`${styles.skeletonBlock} h-80`} />
        <div className={`${styles.skeletonBlock} h-80`} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1fr]">
        <div className={`${styles.skeletonBlock} h-72`} />
        <div className={`${styles.skeletonBlock} h-72`} />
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
      )} workspace(s) are missing active voice calling configuration.`,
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

function progressClass(percent: number) {
  if (percent === 0) return styles.progressMuted;
  if (percent < 50) return styles.progressAmber;
  if (percent < 100) return styles.progressCyan;
  return styles.progressGreen;
}

function progressStyle(percent: number, delay: number) {
  return {
    width: `${percent}%`,
    "--progress-delay": `${delay}ms`,
  } as CSSProperties;
}

function delayStyle(delay: number) {
  return { "--delay": `${delay}ms` } as CSSProperties;
}

function buildSparklinePoints(value: number, seed: number) {
  const magnitude = Math.max(1, Math.min(100, Math.abs(value)));
  const lift = Math.min(8, Math.log10(magnitude + 1) * 3);

  return Array.from({ length: 7 })
    .map((_, index) => {
      const x = index * 14;
      const wave = Math.sin((index + seed) * 0.85) * 4.5;
      const y =
        value === 0
          ? 18 + Math.sin((index + seed) * 1.4) * 1.4
          : 24 - index * 1.25 - lift + wave;
      return `${x},${Math.max(5, Math.min(29, y)).toFixed(1)}`;
    })
    .join(" ");
}

function toneColor(tone: StatTone) {
  if (tone === "amber") return "var(--ops-amber)";
  if (tone === "emerald") return "var(--ops-emerald)";
  if (tone === "rose") return "var(--ops-rose)";
  return "var(--ops-cyan)";
}

function formatLastRefreshed(lastRefreshedAt: Date | null, now: number) {
  if (!lastRefreshedAt) {
    return "waiting";
  }

  const seconds = Math.max(
    0,
    Math.floor((now - lastRefreshedAt.getTime()) / 1000)
  );

  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds} seconds ago`;

  const minutes = Math.floor(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
}

function formatCount(value: number) {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function joinClasses(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
