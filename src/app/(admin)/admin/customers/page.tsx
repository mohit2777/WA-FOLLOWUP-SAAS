"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Plus,
  RefreshCw,
  Search,
  Target,
  MessageSquare,
  Eye,
  X,
  BookOpen,
  Trash2,
  type LucideIcon,
} from "lucide-react";

interface Customer {
  id: string;
  name: string;
  description: string;
  slug: string;
  createdAt: string;
  stats: {
    leads: number;
    conversations: number;
    sequences: number;
    knowledgeBases: number;
  };
}

export default function CustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [createError, setCreateError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
  });

  const loadCustomers = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "refresh") {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError("");
    try {
      const response = await fetch("/api/admin/customers", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Client workspaces could not be loaded.");
      }
      setCustomers(data.customers || []);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Client workspaces could not be loaded."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");

    try {
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setCreateError(data.error || "Failed to create client");
        return;
      }

      setShowCreate(false);
      setForm({ name: "", description: "" });
      void loadCustomers("refresh");
    } catch {
      setCreateError("Network error. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const filteredCustomers = useMemo(
    () =>
      customers.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.description.toLowerCase().includes(search.toLowerCase())
      ),
    [customers, search]
  );

  const totals = useMemo(
    () =>
      customers.reduce(
        (acc, customer) => ({
          leads: acc.leads + customer.stats.leads,
          conversations: acc.conversations + customer.stats.conversations,
          knowledgeBases: acc.knowledgeBases + customer.stats.knowledgeBases,
        }),
        { leads: 0, conversations: 0, knowledgeBases: 0 }
      ),
    [customers]
  );

  async function deleteCustomer(customer: Customer) {
    if (!confirm(`Delete "${customer.name}" and all of its data?`)) return;

    setDeletingId(customer.id);
    setCreateError("");
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete client");
      }
      void loadCustomers("refresh");
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Failed to delete client");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="ops-header-panel p-5">
          <div className="ops-header-content">
            <div className="h-4 w-44 animate-pulse rounded bg-white/10" />
            <div className="mt-4 h-10 w-72 animate-pulse rounded bg-white/10" />
            <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded bg-white/10" />
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="ops-card h-28 animate-pulse p-5" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="ops-header-panel p-5">
        <div className="ops-header-content flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-slate-500">
              <span>Platform</span>
              <span className="text-slate-700">/</span>
              <span>Client Workspaces</span>
            </div>
            <h1 className="ops-mono mt-3 text-3xl font-medium uppercase leading-tight text-white sm:text-4xl">
              Client Workspaces
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              Create, inspect, and configure every tenant from one operations surface.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void loadCustomers("refresh")}
              disabled={refreshing}
              className="ops-button h-10 w-10 px-0"
              aria-label="Refresh client workspaces"
              title="Refresh client workspaces"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="ops-button px-4"
            >
              <Plus className="h-4 w-4" />
              New Client
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <SummaryCard
          label="Total clients"
          value={customers.length.toLocaleString()}
          icon={Building2}
          tone="cyan"
        />
        <SummaryCard
          label="Lead records"
          value={totals.leads.toLocaleString()}
          icon={Target}
          tone="emerald"
        />
        <SummaryCard
          label="Conversations"
          value={totals.conversations.toLocaleString()}
          icon={MessageSquare}
          tone="amber"
        />
      </section>

      {loadError ? (
        <div className="ops-panel border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-300" />
            {loadError}
          </div>
        </div>
      ) : null}

      {createError && !showCreate ? (
        <div className="ops-panel border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-300" />
            {createError}
          </div>
        </div>
      ) : null}

      <section className="ops-panel p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="ops-label text-slate-500">Workspace Registry</p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              {filteredCustomers.length.toLocaleString()} visible client
              {filteredCustomers.length === 1 ? "" : "s"}
            </h2>
          </div>
          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search clients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ops-input w-full py-2.5 pl-10 pr-4"
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        {filteredCustomers.map((customer) => (
          <article key={customer.id} className="ops-card p-5">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-sm font-semibold text-cyan-100">
                    {customer.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-white">
                      {customer.name}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-sm text-slate-400">
                      {customer.description || "No description yet"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-sm text-slate-400 sm:grid-cols-3">
                  <MetricPill icon={Target} label={`${customer.stats.leads} leads`} />
                  <MetricPill
                    icon={MessageSquare}
                    label={`${customer.stats.conversations} conversations`}
                  />
                  <MetricPill
                    icon={BookOpen}
                    label={`${customer.stats.knowledgeBases} knowledge bases`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => router.push(`/admin/customers/${customer.id}`)}
                  className="ops-button px-3"
                >
                  <Eye className="h-4 w-4" />
                  View
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => deleteCustomer(customer)}
                  disabled={deletingId === customer.id}
                  className="ops-button ops-danger-button px-3 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  {deletingId === customer.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </article>
        ))}

        {filteredCustomers.length === 0 && (
          <div className="ops-panel py-12 text-center text-slate-500">
            {search
              ? "No clients match your search."
              : "No clients yet. Create the first workspace above."}
          </div>
        )}
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="ops-panel w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="ops-mono text-lg font-medium uppercase text-white">
                Create New Client
              </h2>
              <button
                onClick={() => {
                  setShowCreate(false);
                  setCreateError("");
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="ops-input w-full px-3 py-2.5"
                  placeholder="Acme Clinic"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="ops-input w-full px-3 py-2.5"
                  placeholder="What this client does, how you use the workspace, or any operator notes."
                />
              </div>

              {createError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
                  {createError}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setCreateError("");
                  }}
                  className="ops-button flex-1 bg-white/[0.04] text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="ops-button flex-1 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: "cyan" | "emerald" | "amber";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
      : tone === "amber"
        ? "border-amber-400/25 bg-amber-400/10 text-amber-200"
        : "border-cyan-400/25 bg-cyan-400/10 text-cyan-200";

  return (
    <div className="ops-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="ops-label text-slate-500">{label}</p>
          <p className="ops-mono mt-3 text-3xl font-medium text-white">
            {value}
          </p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-lg border ${toneClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full ${
            tone === "emerald"
              ? "bg-emerald-400"
              : tone === "amber"
                ? "bg-amber-400"
                : "bg-cyan-400"
          }`}
          style={{ width: value === "0" ? "8%" : "64%" }}
        />
      </div>
    </div>
  );
}

function MetricPill({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.035] px-3 py-2">
      <Icon className="h-4 w-4 shrink-0 text-cyan-300" />
      <span className="truncate">{label}</span>
    </div>
  );
}
