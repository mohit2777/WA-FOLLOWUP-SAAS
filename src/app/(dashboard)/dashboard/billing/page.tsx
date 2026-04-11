"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CreditCard,
  Check,
  Loader2,
  ExternalLink,
  Zap,
  Crown,
  Building2,
  Star,
} from "lucide-react";

interface PlanInfo {
  key: string;
  name: string;
  features: string[];
  limits: Record<string, number>;
}

interface BillingData {
  plan: string;
  planName: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  limits: Record<string, number>;
  features: string[];
  usage: {
    leads: number;
    sequences: number;
    teamMembers: number;
  };
  allPlans: PlanInfo[];
}

const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  free: { monthly: 0, yearly: 0 },
  starter: { monthly: 29, yearly: 290 },
  professional: { monthly: 79, yearly: 790 },
  enterprise: { monthly: 199, yearly: 1990 },
};

const PLAN_ICONS: Record<string, React.ReactNode> = {
  free: <Zap className="w-5 h-5" />,
  starter: <Star className="w-5 h-5" />,
  professional: <Crown className="w-5 h-5" />,
  enterprise: <Building2 className="w-5 h-5" />,
};

export default function BillingPage() {
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">("monthly");

  useEffect(() => {
    fetchBilling();
  }, []);

  async function fetchBilling() {
    try {
      const res = await fetch("/api/billing");
      if (!res.ok) throw new Error("Failed to load billing");
      const data = await res.json();
      setBilling(data);
    } catch {
      toast.error("Failed to load billing information");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpgrade(plan: string) {
    setUpgrading(plan);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, billingPeriod }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error || "Failed to start checkout");
      }
    } catch {
      toast.error("Failed to start checkout");
    } finally {
      setUpgrading(null);
    }
  }

  async function handleManageBilling() {
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error || "Failed to open billing portal");
      }
    } catch {
      toast.error("Failed to open billing portal");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!billing) return null;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing & Plans</h1>
        <p className="text-gray-500 mt-1">Manage your subscription and usage</p>
      </div>

      {/* Current Plan Status */}
      <div className="bg-white rounded-xl border p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">Current Plan</h2>
              <span className="px-3 py-1 bg-black text-white text-xs font-medium rounded-full">
                {billing.planName}
              </span>
              {billing.cancelAtPeriodEnd && (
                <span className="px-3 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">
                  Canceling
                </span>
              )}
            </div>
            {billing.currentPeriodEnd && (
              <p className="text-sm text-gray-500 mt-1">
                {billing.cancelAtPeriodEnd
                  ? `Access until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                  : `Renews on ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`}
              </p>
            )}
          </div>
          {billing.plan !== "free" && (
            <button
              onClick={handleManageBilling}
              className="flex items-center gap-2 px-4 py-2 text-sm border rounded-lg hover:bg-gray-50 transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              Manage Billing
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Usage Stats */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          {[
            { label: "Leads", used: billing.usage.leads, limit: billing.limits.leads },
            { label: "Sequences", used: billing.usage.sequences, limit: billing.limits.sequences },
            { label: "Team Members", used: billing.usage.teamMembers, limit: billing.limits.teamMembers },
          ].map((stat) => (
            <div key={stat.label} className="bg-gray-50 rounded-lg p-4">
              <div className="text-sm text-gray-500">{stat.label}</div>
              <div className="text-2xl font-bold mt-1">
                {stat.used}
                <span className="text-sm font-normal text-gray-400">
                  /{stat.limit === -1 ? "∞" : stat.limit}
                </span>
              </div>
              {stat.limit !== -1 && (
                <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
                  <div
                    className={`h-1.5 rounded-full ${
                      stat.used / stat.limit > 0.9 ? "bg-red-500" : stat.used / stat.limit > 0.7 ? "bg-yellow-500" : "bg-green-500"
                    }`}
                    style={{ width: `${Math.min((stat.used / stat.limit) * 100, 100)}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Billing Period Toggle */}
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={() => setBillingPeriod("monthly")}
          className={`px-4 py-2 text-sm rounded-lg transition-colors ${
            billingPeriod === "monthly" ? "bg-black text-white" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Monthly
        </button>
        <button
          onClick={() => setBillingPeriod("yearly")}
          className={`px-4 py-2 text-sm rounded-lg transition-colors ${
            billingPeriod === "yearly" ? "bg-black text-white" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Yearly
          <span className="ml-1 text-xs text-green-600 font-medium">Save 17%</span>
        </button>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {billing.allPlans.map((plan) => {
          const prices = PLAN_PRICES[plan.key];
          const price = billingPeriod === "yearly" ? prices?.yearly : prices?.monthly;
          const isCurrentPlan = billing.plan === plan.key;
          const isPopular = plan.key === "professional";

          return (
            <div
              key={plan.key}
              className={`relative bg-white rounded-xl border-2 p-6 flex flex-col ${
                isPopular ? "border-black" : isCurrentPlan ? "border-green-500" : "border-gray-200"
              }`}
            >
              {isPopular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-black text-white text-xs font-medium px-3 py-1 rounded-full">
                    Most Popular
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 mb-4">
                {PLAN_ICONS[plan.key]}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
              </div>

              <div className="mb-6">
                <span className="text-3xl font-bold">${price}</span>
                {plan.key !== "free" && (
                  <span className="text-gray-500 text-sm">
                    /{billingPeriod === "yearly" ? "year" : "month"}
                  </span>
                )}
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {isCurrentPlan ? (
                <button
                  disabled
                  className="w-full py-2.5 px-4 rounded-lg text-sm font-medium bg-gray-100 text-gray-500 cursor-not-allowed"
                >
                  Current Plan
                </button>
              ) : plan.key === "free" ? (
                <button
                  disabled
                  className="w-full py-2.5 px-4 rounded-lg text-sm font-medium bg-gray-100 text-gray-400 cursor-not-allowed"
                >
                  Free Forever
                </button>
              ) : (
                <button
                  onClick={() => handleUpgrade(plan.key)}
                  disabled={upgrading !== null}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors ${
                    isPopular
                      ? "bg-black text-white hover:bg-gray-800"
                      : "border border-gray-300 hover:bg-gray-50"
                  } disabled:opacity-50`}
                >
                  {upgrading === plan.key ? (
                    <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                  ) : (
                    "Upgrade"
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
