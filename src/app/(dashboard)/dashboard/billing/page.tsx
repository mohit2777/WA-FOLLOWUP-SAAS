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
  Clock,
  AlertTriangle,
  Rocket,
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
  trial?: {
    isTrialing: boolean;
    isExpired: boolean;
    daysRemaining: number;
    trialEndsAt: string | null;
  };
}

const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  trial: { monthly: 0, yearly: 0 },
  growth: { monthly: 99, yearly: 990 },
  professional: { monthly: 199, yearly: 1990 },
  enterprise: { monthly: 499, yearly: 4990 },
};

const PLAN_ICONS: Record<string, React.ReactNode> = {
  trial: <Clock className="w-5 h-5" />,
  growth: <Rocket className="w-5 h-5" />,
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

  const trialActive = billing.trial?.isTrialing;
  const trialExpired = billing.trial?.isExpired;
  const trialDays = billing.trial?.daysRemaining ?? 0;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing & Plans</h1>
        <p className="text-gray-500 mt-1">Manage your subscription and usage</p>
      </div>

      {/* Trial Expired Banner */}
      {trialExpired && (
        <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-semibold text-red-900">Your trial has expired</h3>
              <p className="text-red-700 mt-1">
                Your 14-day trial has ended. Choose a plan below to continue using LeadFlow AI.
                Your data is safe and will be available once you subscribe.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Trial Countdown Banner */}
      {trialActive && (
        <div className={`rounded-xl border-2 p-6 ${
          trialDays <= 3 ? "bg-orange-50 border-orange-200" : "bg-blue-50 border-blue-200"
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock className={`w-6 h-6 ${trialDays <= 3 ? "text-orange-500" : "text-blue-500"}`} />
              <div>
                <h3 className={`text-lg font-semibold ${trialDays <= 3 ? "text-orange-900" : "text-blue-900"}`}>
                  {trialDays} day{trialDays !== 1 ? "s" : ""} remaining in your trial
                </h3>
                <p className={`text-sm mt-0.5 ${trialDays <= 3 ? "text-orange-700" : "text-blue-700"}`}>
                  {trialDays <= 3
                    ? "Your trial ends soon. Subscribe now to avoid any interruption."
                    : "You have full access to all features during your trial period."}
                </p>
              </div>
            </div>
            <button
              onClick={() => document.getElementById("plans-section")?.scrollIntoView({ behavior: "smooth" })}
              className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                trialDays <= 3
                  ? "bg-orange-600 text-white hover:bg-orange-700"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
            >
              Choose a Plan
            </button>
          </div>
        </div>
      )}

      {/* Current Plan Status */}
      <div className="bg-white rounded-xl border p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">Current Plan</h2>
              <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                trialExpired ? "bg-red-100 text-red-700" :
                trialActive ? "bg-blue-100 text-blue-700" :
                "bg-black text-white"
              }`}>
                {trialExpired ? "Expired" : billing.planName}
              </span>
              {billing.cancelAtPeriodEnd && (
                <span className="px-3 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">
                  Canceling
                </span>
              )}
            </div>
            {billing.currentPeriodEnd && !trialActive && !trialExpired && (
              <p className="text-sm text-gray-500 mt-1">
                {billing.cancelAtPeriodEnd
                  ? `Access until ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`
                  : `Renews on ${new Date(billing.currentPeriodEnd).toLocaleDateString()}`}
              </p>
            )}
            {trialActive && billing.trial?.trialEndsAt && (
              <p className="text-sm text-gray-500 mt-1">
                Trial ends on {new Date(billing.trial.trialEndsAt).toLocaleDateString()}
              </p>
            )}
          </div>
          {!trialActive && !trialExpired && billing.plan !== "trial" && (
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
      <div id="plans-section" className="flex items-center justify-center gap-4">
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {billing.allPlans.filter(p => p.key !== "trial").map((plan) => {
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
                <span className="text-gray-500 text-sm">
                  /{billingPeriod === "yearly" ? "year" : "month"}
                </span>
                {billingPeriod === "yearly" && prices && (
                  <div className="text-xs text-green-600 mt-1">
                    ${Math.round(prices.yearly / 12)}/mo billed annually
                  </div>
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
                  ) : trialActive || trialExpired ? (
                    "Subscribe Now"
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
