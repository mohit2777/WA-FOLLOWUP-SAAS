"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  User,
  Target,
  MessageSquare,
  Phone,
  GitBranch,
  BookOpen,
  Users,
  Wifi,
  PhoneCall,
  Calendar,
  Shield,
  Save,
  ExternalLink,
  Cpu,
  Check,
  AlertCircle,
} from "lucide-react";

interface CustomerDetail {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  metadata: any;
  owner: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    image: string | null;
  };
  subscription: {
    plan: string;
    status: string;
    trialEndsAt: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
  } | null;
  members: Array<{
    role: string;
    user: { id: string; name: string; email: string };
  }>;
  whatsappConfig: {
    id: string;
    phoneNumberId: string;
    displayPhoneNumber: string | null;
    isActive: boolean;
    businessAccountId: string;
  } | null;
  retellConfig: {
    id: string;
    agentId: string;
    fromNumber: string | null;
    isActive: boolean;
  } | null;
  _count: {
    leads: number;
    conversations: number;
    sequences: number;
    members: number;
    knowledgeBases: number;
  };
  messageCount: number;
  callCount: number;
}

interface ConfigData {
  whatsapp: {
    phoneNumberId: string;
    businessAccountId: string;
    accessToken: string;
    verifyToken: string;
    webhookSecret: string;
    displayPhoneNumber: string;
    isActive: boolean;
  } | null;
  retell: {
    apiKey: string;
    agentId: string;
    fromNumber: string;
    isActive: boolean;
  } | null;
  ai: {
    provider: string;
    apiKey: string;
    model: string;
    systemPrompt: string;
    qualificationCriteria: string;
  } | null;
}

type Tab = "overview" | "whatsapp" | "retell" | "ai";

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [impersonating, setImpersonating] = useState(false);

  // WhatsApp form
  const [waForm, setWaForm] = useState({
    phoneNumberId: "",
    businessAccountId: "",
    accessToken: "",
    verifyToken: "",
    webhookSecret: "",
    displayPhoneNumber: "",
    isActive: true,
  });

  // Retell form
  const [retellForm, setRetellForm] = useState({
    apiKey: "",
    agentId: "",
    fromNumber: "",
    isActive: true,
  });

  // AI form
  const [aiForm, setAiForm] = useState({
    provider: "openai",
    apiKey: "",
    model: "gpt-4o-mini",
    systemPrompt: "",
    qualificationCriteria: "",
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/admin/customers/${params.id}`).then((r) => r.json()),
      fetch(`/api/admin/customers/${params.id}/config`).then((r) => r.json()),
    ])
      .then(([custData, cfgData]) => {
        setCustomer(custData.customer);
        setConfig(cfgData);

        if (cfgData.whatsapp) {
          setWaForm({
            phoneNumberId: cfgData.whatsapp.phoneNumberId || "",
            businessAccountId: cfgData.whatsapp.businessAccountId || "",
            accessToken: cfgData.whatsapp.accessToken || "",
            verifyToken: cfgData.whatsapp.verifyToken || "",
            webhookSecret: cfgData.whatsapp.webhookSecret || "",
            displayPhoneNumber: cfgData.whatsapp.displayPhoneNumber || "",
            isActive: cfgData.whatsapp.isActive ?? true,
          });
        }
        if (cfgData.retell) {
          setRetellForm({
            apiKey: cfgData.retell.apiKey || "",
            agentId: cfgData.retell.agentId || "",
            fromNumber: cfgData.retell.fromNumber || "",
            isActive: cfgData.retell.isActive ?? true,
          });
        }
        if (cfgData.ai) {
          setAiForm({
            provider: cfgData.ai.provider || "openai",
            apiKey: cfgData.ai.apiKey || "",
            model: cfgData.ai.model || "gpt-4o-mini",
            systemPrompt: cfgData.ai.systemPrompt || "",
            qualificationCriteria: cfgData.ai.qualificationCriteria || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const saveConfig = async (section: string, data: any) => {
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(`/api/admin/customers/${params.id}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, ...data }),
      });
      if (res.ok) {
        setSaveMsg(`${section} config saved successfully`);
        setTimeout(() => setSaveMsg(""), 3000);
      } else {
        const err = await res.json();
        setSaveMsg(`Error: ${err.error}`);
      }
    } catch {
      setSaveMsg("Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleImpersonate = async () => {
    setImpersonating(true);
    try {
      const res = await fetch(
        `/api/admin/customers/${params.id}/impersonate`,
        { method: "POST" }
      );
      if (res.ok) {
        router.push("/dashboard");
      }
    } finally {
      setImpersonating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400">Customer not found</p>
        <button
          onClick={() => router.push("/admin/customers")}
          className="mt-4 text-red-400 hover:text-red-300"
        >
          Back to Customers
        </button>
      </div>
    );
  }

  const stats = [
    { label: "Leads", value: customer._count.leads, icon: Target, color: "text-green-400" },
    { label: "Conversations", value: customer._count.conversations, icon: MessageSquare, color: "text-blue-400" },
    { label: "Messages", value: customer.messageCount, icon: MessageSquare, color: "text-purple-400" },
    { label: "Calls", value: customer.callCount, icon: Phone, color: "text-orange-400" },
    { label: "Sequences", value: customer._count.sequences, icon: GitBranch, color: "text-cyan-400" },
    { label: "KB Docs", value: customer._count.knowledgeBases, icon: BookOpen, color: "text-pink-400" },
  ];

  const getPlanColor = (plan: string) => {
    const colors: Record<string, string> = {
      TRIAL: "text-blue-400 bg-blue-500/20",
      GROWTH: "text-green-400 bg-green-500/20",
      PROFESSIONAL: "text-purple-400 bg-purple-500/20",
      ENTERPRISE: "text-amber-400 bg-amber-500/20",
    };
    return colors[plan] || "text-gray-400 bg-gray-500/20";
  };

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "overview", label: "Overview", icon: User },
    { key: "whatsapp", label: "WhatsApp", icon: Wifi },
    { key: "retell", label: "Retell", icon: PhoneCall },
    { key: "ai", label: "AI Config", icon: Cpu },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push("/admin/customers")}
          className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <p className="text-gray-400">
            {customer.owner.email} &middot; Created{" "}
            {new Date(customer.createdAt).toLocaleDateString()}
          </p>
        </div>
        {customer.subscription && (
          <span
            className={`px-3 py-1 rounded-full text-sm font-medium ${getPlanColor(
              customer.subscription.plan
            )}`}
          >
            {customer.subscription.plan}
          </span>
        )}
        <button
          onClick={handleImpersonate}
          disabled={impersonating}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
        >
          <ExternalLink className="h-4 w-4" />
          {impersonating ? "Switching..." : "Enter Workspace"}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-gray-900 border border-gray-800 rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
              <span className="text-xs text-gray-400">{stat.label}</span>
            </div>
            <p className="text-xl font-bold text-white">
              {stat.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Save notification */}
      {saveMsg && (
        <div
          className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
            saveMsg.startsWith("Error")
              ? "bg-red-500/10 border border-red-500/30 text-red-400"
              : "bg-green-500/10 border border-green-500/30 text-green-400"
          }`}
        >
          {saveMsg.startsWith("Error") ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          {saveMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex-1 justify-center ${
              activeTab === tab.key
                ? "bg-gray-800 text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Owner Info */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <User className="h-5 w-5 text-gray-400" />
              <h2 className="text-lg font-semibold text-white">Owner</h2>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Name</span>
                <span className="text-white">{customer.owner.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Email</span>
                <span className="text-white">{customer.owner.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Joined</span>
                <span className="text-white">
                  {new Date(customer.owner.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Subscription Info */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="h-5 w-5 text-gray-400" />
              <h2 className="text-lg font-semibold text-white">Subscription</h2>
            </div>
            {customer.subscription ? (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-400">Plan</span>
                  <span className="text-white">
                    {customer.subscription.plan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status</span>
                  <span className="text-white">
                    {customer.subscription.status}
                  </span>
                </div>
                {customer.subscription.trialEndsAt && (
                  <div className="flex justify-between">
                    <span className="text-gray-400">Trial Ends</span>
                    <span className="text-white">
                      {new Date(
                        customer.subscription.trialEndsAt
                      ).toLocaleDateString()}
                    </span>
                  </div>
                )}
                <div className="pt-3 border-t border-gray-800">
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Change Plan
                  </label>
                  <div className="flex gap-2">
                    {["TRIAL", "GROWTH", "PROFESSIONAL", "ENTERPRISE"].map(
                      (plan) => (
                        <button
                          key={plan}
                          onClick={() =>
                            saveConfig("subscription", { plan, status: "ACTIVE" })
                          }
                          disabled={
                            saving || customer.subscription?.plan === plan
                          }
                          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                            customer.subscription?.plan === plan
                              ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                              : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                          }`}
                        >
                          {plan}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-gray-500">No subscription</p>
            )}
          </div>

          {/* Connection Status */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-white mb-4">
              Connection Status
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wifi className="h-4 w-4 text-emerald-400" />
                  <span className="text-gray-300">WhatsApp</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    config?.whatsapp
                      ? config.whatsapp.isActive
                        ? "bg-green-500/20 text-green-400"
                        : "bg-yellow-500/20 text-yellow-400"
                      : "bg-gray-500/20 text-gray-400"
                  }`}
                >
                  {config?.whatsapp
                    ? config.whatsapp.isActive
                      ? "Active"
                      : "Inactive"
                    : "Not configured"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-amber-400" />
                  <span className="text-gray-300">Retell AI</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    config?.retell
                      ? config.retell.isActive
                        ? "bg-green-500/20 text-green-400"
                        : "bg-yellow-500/20 text-yellow-400"
                      : "bg-gray-500/20 text-gray-400"
                  }`}
                >
                  {config?.retell
                    ? config.retell.isActive
                      ? "Active"
                      : "Inactive"
                    : "Not configured"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-purple-400" />
                  <span className="text-gray-300">AI Provider</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium ${
                    config?.ai
                      ? "bg-green-500/20 text-green-400"
                      : "bg-gray-500/20 text-gray-400"
                  }`}
                >
                  {config?.ai ? config.ai.provider : "Not configured"}
                </span>
              </div>
            </div>
          </div>

          {/* Team Members */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="h-5 w-5 text-gray-400" />
              <h2 className="text-lg font-semibold text-white">Team Members</h2>
            </div>
            <div className="space-y-3">
              {customer.members.map((member) => (
                <div
                  key={member.user.id}
                  className="flex items-center justify-between py-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-gray-800 flex items-center justify-center text-white text-sm font-medium">
                      {member.user.name?.[0]?.toUpperCase() || "?"}
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">
                        {member.user.name}
                      </p>
                      <p className="text-gray-400 text-xs">
                        {member.user.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-800 text-gray-300">
                    {member.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Config */}
      {activeTab === "whatsapp" && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <Wifi className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              WhatsApp Configuration
            </h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveConfig("whatsapp", waForm);
            }}
            className="space-y-4 max-w-2xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Phone Number ID *
                </label>
                <input
                  type="text"
                  required
                  value={waForm.phoneNumberId}
                  onChange={(e) =>
                    setWaForm((f) => ({ ...f, phoneNumberId: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                  placeholder="e.g. 123456789012345"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Business Account ID *
                </label>
                <input
                  type="text"
                  required
                  value={waForm.businessAccountId}
                  onChange={(e) =>
                    setWaForm((f) => ({
                      ...f,
                      businessAccountId: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                  placeholder="e.g. 123456789012345"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Access Token {!config?.whatsapp ? "*" : ""}
                </label>
              <input
                type="password"
                required={!config?.whatsapp}
                value={waForm.accessToken}
                onChange={(e) =>
                  setWaForm((f) => ({ ...f, accessToken: e.target.value }))
                }
                onFocus={(e) => {
                  if (e.target.value.startsWith("****")) setWaForm((f) => ({ ...f, accessToken: "" }));
                }}
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                placeholder={config?.whatsapp ? "Leave blank to keep current" : "EAAxxxxxxx..."}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Verify Token {!config?.whatsapp ? "*" : ""}
                </label>
                <input
                  type="text"
                  required={!config?.whatsapp}
                  value={waForm.verifyToken}
                  onChange={(e) =>
                    setWaForm((f) => ({ ...f, verifyToken: e.target.value }))
                  }
                  onFocus={(e) => {
                    if (e.target.value.startsWith("****")) setWaForm((f) => ({ ...f, verifyToken: "" }));
                  }}
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                  placeholder={config?.whatsapp ? "Leave blank to keep current" : "your-webhook-verify-token"}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Webhook Secret
                </label>
                <input
                  type="text"
                  value={waForm.webhookSecret}
                  onChange={(e) =>
                    setWaForm((f) => ({ ...f, webhookSecret: e.target.value }))
                  }
                  onFocus={(e) => {
                    if (e.target.value.startsWith("****")) setWaForm((f) => ({ ...f, webhookSecret: "" }));
                  }}
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                  placeholder={config?.whatsapp ? "Leave blank to keep current" : "Optional"}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Display Phone Number
              </label>
              <input
                type="text"
                value={waForm.displayPhoneNumber}
                onChange={(e) =>
                  setWaForm((f) => ({
                    ...f,
                    displayPhoneNumber: e.target.value,
                  }))
                }
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500"
                placeholder="+91 98765 43210"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={waForm.isActive}
                  onChange={(e) =>
                    setWaForm((f) => ({ ...f, isActive: e.target.checked }))
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
              <span className="text-sm text-gray-300">Active</span>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save WhatsApp Config"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Retell Config */}
      {activeTab === "retell" && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <PhoneCall className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">
              Retell AI Configuration
            </h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveConfig("retell", retellForm);
            }}
            className="space-y-4 max-w-2xl"
          >
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                API Key {!config?.retell ? "*" : ""}
              </label>
              <input
                type="password"
                required={!config?.retell}
                value={retellForm.apiKey}
                onChange={(e) =>
                  setRetellForm((f) => ({ ...f, apiKey: e.target.value }))
                }
                onFocus={(e) => {
                  if (e.target.value.startsWith("****")) setRetellForm((f) => ({ ...f, apiKey: "" }));
                }}
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-500 font-mono text-sm"
                placeholder={config?.retell ? "Leave blank to keep current" : "key_xxxxxxxxxxxxxxxx"}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Agent ID *
              </label>
              <input
                type="text"
                required
                value={retellForm.agentId}
                onChange={(e) =>
                  setRetellForm((f) => ({ ...f, agentId: e.target.value }))
                }
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-500 font-mono text-sm"
                placeholder="agent_xxxxxxxxxxxxxxxx"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                From Number
              </label>
              <input
                type="text"
                value={retellForm.fromNumber}
                onChange={(e) =>
                  setRetellForm((f) => ({ ...f, fromNumber: e.target.value }))
                }
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-500"
                placeholder="+1234567890"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={retellForm.isActive}
                  onChange={(e) =>
                    setRetellForm((f) => ({
                      ...f,
                      isActive: e.target.checked,
                    }))
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
              </label>
              <span className="text-sm text-gray-300">Active</span>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Retell Config"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Config */}
      {activeTab === "ai" && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <Cpu className="h-5 w-5 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">
              AI Provider Configuration
            </h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveConfig("ai", aiForm);
            }}
            className="space-y-4 max-w-2xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Provider
                </label>
                <select
                  value={aiForm.provider}
                  onChange={(e) =>
                    setAiForm((f) => ({ ...f, provider: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="google">Google Gemini</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">
                  Model
                </label>
                <input
                  type="text"
                  value={aiForm.model}
                  onChange={(e) =>
                    setAiForm((f) => ({ ...f, model: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500"
                  placeholder="gpt-4o-mini"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                API Key {!config?.ai ? "*" : ""}
              </label>
              <input
                type="password"
                required={!config?.ai}
                value={aiForm.apiKey}
                onChange={(e) =>
                  setAiForm((f) => ({ ...f, apiKey: e.target.value }))
                }
                onFocus={(e) => {
                  if (e.target.value.startsWith("****")) setAiForm((f) => ({ ...f, apiKey: "" }));
                }}
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 font-mono text-sm"
                placeholder={config?.ai ? "Leave blank to keep current" : "sk-xxxxxxxxxxxxxxxx"}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                System Prompt
              </label>
              <textarea
                rows={4}
                value={aiForm.systemPrompt}
                onChange={(e) =>
                  setAiForm((f) => ({ ...f, systemPrompt: e.target.value }))
                }
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 text-sm"
                placeholder="Custom instructions for the AI assistant..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Qualification Criteria
              </label>
              <textarea
                rows={3}
                value={aiForm.qualificationCriteria}
                onChange={(e) =>
                  setAiForm((f) => ({
                    ...f,
                    qualificationCriteria: e.target.value,
                  }))
                }
                className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 text-sm"
                placeholder="Define when a lead should be marked as qualified..."
              />
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save AI Config"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
