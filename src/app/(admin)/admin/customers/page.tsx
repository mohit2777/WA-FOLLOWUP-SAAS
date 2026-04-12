"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Users,
  Target,
  MessageSquare,
  ExternalLink,
  Eye,
  X,
} from "lucide-react";

interface Customer {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  owner: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
  };
  subscription: {
    plan: string;
    status: string;
    trialEndsAt: string | null;
  } | null;
  stats: {
    leads: number;
    conversations: number;
    sequences: number;
    members: number;
  };
}

export default function CustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    workspaceName: "",
  });

  const loadCustomers = () => {
    fetch("/api/admin/customers")
      .then((r) => r.json())
      .then((data) => setCustomers(data.customers || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCustomers();
  }, []);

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
        setCreateError(data.error || "Failed to create account");
        return;
      }

      setShowCreate(false);
      setForm({ name: "", email: "", password: "", workspaceName: "" });
      loadCustomers();
    } catch {
      setCreateError("Network error. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.owner.email.toLowerCase().includes(search.toLowerCase()) ||
      c.owner.name?.toLowerCase().includes(search.toLowerCase())
  );

  const getPlanBadge = (plan: string) => {
    const colors: Record<string, string> = {
      TRIAL: "bg-blue-500/20 text-blue-400",
      GROWTH: "bg-green-500/20 text-green-400",
      PROFESSIONAL: "bg-purple-500/20 text-purple-400",
      ENTERPRISE: "bg-amber-500/20 text-amber-400",
      FREE: "bg-gray-500/20 text-gray-400",
    };
    return colors[plan] || colors.FREE;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Customers</h1>
          <p className="text-gray-400 mt-1">
            {customers.length} total customer{customers.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Customer
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
        <input
          type="text"
          placeholder="Search by name, email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-gray-900 border border-gray-800 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500"
        />
      </div>

      {/* Customer List */}
      <div className="space-y-3">
        {filteredCustomers.map((customer) => (
          <div
            key={customer.id}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gray-800 flex items-center justify-center text-white font-semibold">
                    {customer.owner.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">
                      {customer.owner.name || "Unnamed"}
                    </h3>
                    <p className="text-sm text-gray-400">
                      {customer.owner.email}
                    </p>
                  </div>
                  {customer.subscription && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getPlanBadge(
                        customer.subscription.plan
                      )}`}
                    >
                      {customer.subscription.plan}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-6 mt-4 text-sm text-gray-400">
                  <div className="flex items-center gap-1.5">
                    <Target className="h-4 w-4" />
                    <span>{customer.stats.leads} leads</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="h-4 w-4" />
                    <span>{customer.stats.conversations} conversations</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="h-4 w-4" />
                    <span>{customer.stats.members} members</span>
                  </div>
                  <span className="text-gray-500">
                    Workspace: {customer.name}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    router.push(`/admin/customers/${customer.id}`)
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors"
                >
                  <Eye className="h-4 w-4" />
                  View
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredCustomers.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            {search
              ? "No customers match your search"
              : "No customers yet. Create your first customer above."}
          </div>
        )}
      </div>

      {/* Create Customer Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">
                Create New Customer
              </h2>
              <button
                onClick={() => {
                  setShowCreate(false);
                  setCreateError("");
                }}
                className="text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500"
                  placeholder="John Smith"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, email: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500"
                  placeholder="john@company.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Password *
                </label>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, password: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500"
                  placeholder="Min 8 chars, uppercase, lowercase, number"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Share this password securely with the customer
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Workspace Name
                </label>
                <input
                  type="text"
                  value={form.workspaceName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, workspaceName: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500"
                  placeholder="Company Name (optional)"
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
                  className="flex-1 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
                >
                  {creating ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
