"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Save, Loader2, Eye, EyeOff, ExternalLink, RefreshCw, CheckCircle2, XCircle, Phone, MessageSquare, Plus, AlertTriangle, Trash2, Search, Globe } from "lucide-react";

interface ConfigState {
  workspace: { id: string; name: string };
  whatsapp: {
    phoneNumberId: string;
    accessToken: string;
    verifyToken: string;
    businessAccountId: string;
    embeddedSignupCompleted: boolean;
    displayPhoneNumber: string;
  };
  retell: {
    apiKey: string;
    agentId: string;
    fromNumber: string;
  };
  ai: {
    provider: string;
    openaiKey: string;
    anthropicKey: string;
    geminiKey: string;
    model: string;
  };
  crm: {
    provider: string;
    apiKey: string;
    instanceUrl: string;
    accessToken: string;
    isActive: boolean;
    syncOnQualify: boolean;
    syncOnBooked: boolean;
    minScoreToSync: number;
  };
}

const defaultConfig: ConfigState = {
  workspace: { id: "", name: "" },
  whatsapp: { phoneNumberId: "", accessToken: "", verifyToken: "", businessAccountId: "", embeddedSignupCompleted: false, displayPhoneNumber: "" },
  retell: { apiKey: "", agentId: "", fromNumber: "" },
  ai: { provider: "OPENAI", openaiKey: "", anthropicKey: "", geminiKey: "", model: "" },
  crm: { provider: "HUBSPOT", apiKey: "", instanceUrl: "", accessToken: "", isActive: false, syncOnQualify: true, syncOnBooked: true, minScoreToSync: 70 },
};

interface RetellNumber {
  phone_number: string;
  phone_number_pretty: string;
  nickname?: string;
}

interface TwilioCountry {
  code: string;
  iso: string;
  name: string;
  prefix: string;
}

interface TwilioAvailableNumber {
  phoneNumber: string;
  friendlyName: string;
  locality: string | null;
  region: string | null;
  isoCountry: string;
  capabilities: { voice: boolean; sms: boolean };
}

interface TwilioOwnedNumber {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  country: string;
  purchasedAt: string;
  retellImported: boolean;
  isActive: boolean;
}

export default function SettingsPage() {
  const [config, setConfig] = useState<ConfigState>(defaultConfig);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("workspace");
  const [showTokens, setShowTokens] = useState<Record<string, boolean>>({});
  const [crmTesting, setCrmTesting] = useState(false);
  const [crmTestResult, setCrmTestResult] = useState<{ connected: boolean; error?: string } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  // Embedded Signup state
  const [embeddedSignupLoading, setEmbeddedSignupLoading] = useState(false);

  // Retell number provisioning state (legacy)
  const [retellNumbers, setRetellNumbers] = useState<RetellNumber[]>([]);
  const [retellNumbersLoading, setRetellNumbersLoading] = useState(false);

  // Twilio phone number provisioning state
  const [twilioCountries, setTwilioCountries] = useState<TwilioCountry[]>([]);
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [availableNumbers, setAvailableNumbers] = useState<TwilioAvailableNumber[]>([]);
  const [ownedNumbers, setOwnedNumbers] = useState<TwilioOwnedNumber[]>([]);
  const [searchingNumbers, setSearchingNumbers] = useState(false);
  const [purchasingNumber, setPurchasingNumber] = useState(false);
  const [numberType, setNumberType] = useState<"local" | "mobile" | "tollFree">("local");
  const [areaCode, setAreaCode] = useState("");
  const [showNumberBrowser, setShowNumberBrowser] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Retell agents & voices state
  const [retellAgents, setRetellAgents] = useState<any[]>([]);
  const [retellVoices, setRetellVoices] = useState<any[]>([]);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentVoice, setNewAgentVoice] = useState("11labs-Adrian");

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/crm").then((r) => r.json()),
    ]).then(([data, crmData]) => {
        setConfig({
          workspace: { id: data.id || "", name: data.name || "" },
          whatsapp: {
            phoneNumberId: data.whatsapp?.phoneNumberId || "",
            accessToken: data.whatsapp?.accessToken || "",
            verifyToken: data.whatsapp?.verifyToken || "",
            businessAccountId: data.whatsapp?.businessAccountId || "",
            embeddedSignupCompleted: data.whatsapp?.embeddedSignupCompleted || false,
            displayPhoneNumber: data.whatsapp?.displayPhoneNumber || "",
          },
          retell: {
            apiKey: data.retell?.apiKey || "",
            agentId: data.retell?.agentId || "",
            fromNumber: data.retell?.fromNumber || "",
          },
          ai: {
            provider: data.ai?.provider || "OPENAI",
            openaiKey: data.ai?.openaiKey || "",
            anthropicKey: data.ai?.anthropicKey || "",
            geminiKey: data.ai?.geminiKey || "",
            model: data.ai?.model || "",
          },
          crm: {
            provider: crmData.config?.provider || "HUBSPOT",
            apiKey: "",
            instanceUrl: crmData.config?.instanceUrl || "",
            accessToken: "",
            isActive: crmData.config?.isActive || false,
            syncOnQualify: crmData.config?.syncOnQualify ?? true,
            syncOnBooked: crmData.config?.syncOnBooked ?? true,
            minScoreToSync: crmData.config?.minScoreToSync ?? 70,
          },
        });
        setLoading(false);
      });
  }, []);

  async function saveSection(section: string) {
    setSaving(section);
    try {
      if (section === "crm") {
        await fetch("/api/crm", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config.crm),
        });
      } else {
        await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ section, ...(config as any)[section] }),
        });
      }
      toast.success(`${section.charAt(0).toUpperCase() + section.slice(1)} settings saved`);
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(null);
    }
  }

  async function testCrmConnection() {
    setCrmTesting(true);
    setCrmTestResult(null);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: config.crm.provider,
          apiKey: config.crm.apiKey,
          instanceUrl: config.crm.instanceUrl || undefined,
          accessToken: config.crm.accessToken || undefined,
        }),
      });
      const result = await res.json();
      setCrmTestResult(result);
      if (result.connected) {
        toast.success("CRM connection successful!");
      } else {
        toast.error(result.error || "Connection failed");
      }
    } catch {
      setCrmTestResult({ connected: false, error: "Network error" });
      toast.error("Failed to test connection");
    } finally {
      setCrmTesting(false);
    }
  }

  async function deleteWorkspace() {
    if (deleteConfirmation !== "DELETE WORKSPACE") {
      toast.error('Type "DELETE WORKSPACE" to confirm');
      return;
    }

    if (!config.workspace.id) {
      toast.error("Workspace not loaded yet");
      return;
    }

    setDeletingWorkspace(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: config.workspace.id,
          confirmation: deleteConfirmation,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to delete workspace");
      }

      toast.success("Workspace deleted");
      window.location.href = result.nextWorkspaceId ? "/dashboard" : "/onboarding";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete workspace");
      setDeletingWorkspace(false);
    }
  }

  const toggleToken = (key: string) =>
    setShowTokens((s) => ({ ...s, [key]: !s[key] }));

  const updateConfig = (section: string, field: string, value: string) => {
    setConfig((prev) => ({
      ...prev,
      [section]: { ...(prev as any)[section], [field]: value },
    }));
  };

  // ── WhatsApp Embedded Signup ──
  const startEmbeddedSignup = useCallback(async () => {
    setEmbeddedSignupLoading(true);
    try {
      const configResp = await fetch("/api/whatsapp/embedded-signup");
      const configData = await configResp.json();

      if (!configData.metaAppId) {
        toast.error("META_APP_ID not configured. Add it to your environment variables.");
        setEmbeddedSignupLoading(false);
        return;
      }

      if (!(window as any).FB) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://connect.facebook.net/en_US/sdk.js";
          script.onload = () => {
            (window as any).FB.init({
              appId: configData.metaAppId,
              cookie: true,
              xfbml: true,
              version: "v21.0",
            });
            resolve();
          };
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      (window as any).FB.login(
        async (response: any) => {
          if (response.authResponse) {
            const code = response.authResponse.code;
            try {
              const exchangeResp = await fetch("/api/whatsapp/embedded-signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code }),
              });
              if (!exchangeResp.ok) {
                const err = await exchangeResp.json();
                throw new Error(err.error || "Failed to complete signup");
              }
              const result = await exchangeResp.json();
              toast.success("WhatsApp Business connected successfully!");
              setConfig((prev) => ({
                ...prev,
                whatsapp: {
                  ...prev.whatsapp,
                  embeddedSignupCompleted: true,
                  phoneNumberId: result.phoneNumberId || prev.whatsapp.phoneNumberId,
                  businessAccountId: result.wabaId || prev.whatsapp.businessAccountId,
                  displayPhoneNumber: result.displayPhoneNumber || prev.whatsapp.displayPhoneNumber,
                },
              }));
            } catch (err: any) {
              toast.error(err.message);
            }
          } else {
            toast.error("WhatsApp signup was cancelled");
          }
          setEmbeddedSignupLoading(false);
        },
        {
          config_id: configData.configId,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "",
            sessionInfoVersion: "3",
          },
        }
      );
    } catch {
      toast.error("Failed to start Embedded Signup");
      setEmbeddedSignupLoading(false);
    }
  }, []);

  // ── Retell Phone Numbers (legacy) ──
  async function loadRetellNumbers() {
    setRetellNumbersLoading(true);
    try {
      const resp = await fetch("/api/retell/numbers");
      const data = await resp.json();
      setRetellNumbers(data.numbers || []);
    } catch {
      /* ignore */
    } finally {
      setRetellNumbersLoading(false);
    }
  }

  // ── Twilio Phone Numbers ──
  async function loadTwilioCountries() {
    try {
      const resp = await fetch("/api/twilio/countries");
      const data = await resp.json();
      setTwilioCountries(data.countries || []);
    } catch { /* ignore */ }
  }

  async function loadOwnedNumbers() {
    try {
      const resp = await fetch("/api/twilio/numbers");
      const data = await resp.json();
      setOwnedNumbers(data.numbers || []);
    } catch { /* ignore */ }
  }

  async function searchNumbers() {
    setSearchingNumbers(true);
    setPlanError(null);
    setAvailableNumbers([]);
    try {
      const params = new URLSearchParams({ country: selectedCountry, type: numberType });
      if (areaCode) params.set("areaCode", areaCode);
      const resp = await fetch(`/api/twilio/numbers/available?${params}`);
      const data = await resp.json();
      if (!resp.ok) {
        if (resp.status === 403) {
          setPlanError(data.error);
        } else {
          toast.error(data.error || "No numbers found");
        }
        return;
      }
      setAvailableNumbers(data.numbers || []);
      if (data.numbers?.length === 0) {
        toast.error("No numbers available for this country/area. Try a different country or number type.");
      }
    } catch {
      toast.error("Failed to search numbers");
    } finally {
      setSearchingNumbers(false);
    }
  }

  async function purchaseTwilioNumber(phoneNumber: string) {
    setPurchasingNumber(true);
    try {
      const resp = await fetch("/api/twilio/numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber, country: selectedCountry }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (resp.status === 403) setPlanError(data.error);
        else toast.error(data.error || "Failed to purchase");
        return;
      }
      toast.success(`Number ${data.number.phoneNumber} activated!`);
      setConfig((prev) => ({
        ...prev,
        retell: { ...prev.retell, fromNumber: data.number.phoneNumber },
      }));
      setAvailableNumbers([]);
      setShowNumberBrowser(false);
      loadOwnedNumbers();
    } catch {
      toast.error("Purchase failed");
    } finally {
      setPurchasingNumber(false);
    }
  }

  async function releaseTwilioNumber(sid: string) {
    if (!confirm("Are you sure you want to release this number? This cannot be undone.")) return;
    try {
      const resp = await fetch("/api/twilio/numbers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid }),
      });
      if (resp.ok) {
        toast.success("Number released");
        loadOwnedNumbers();
      } else {
        const data = await resp.json();
        toast.error(data.error || "Failed to release");
      }
    } catch {
      toast.error("Failed to release number");
    }
  }

  async function loadRetellAgents() {
    try {
      const resp = await fetch("/api/retell/agents");
      const data = await resp.json();
      setRetellAgents(data.agents || []);
    } catch { /* ignore */ }
  }

  async function loadRetellVoices() {
    try {
      const resp = await fetch("/api/retell/voices");
      const data = await resp.json();
      setRetellVoices(data.voices || []);
    } catch { /* ignore */ }
  }

  async function createRetellAgent() {
    if (!newAgentName.trim()) return;
    setCreatingAgent(true);
    try {
      const resp = await fetch("/api/retell/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentName: newAgentName, voiceId: newAgentVoice }),
      });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || "Failed to create agent");
      }
      const data = await resp.json();
      const agentId = data.agent?.agent_id || data.agent?.id || "";
      toast.success(`Agent "${newAgentName}" created!`);
      setConfig((prev) => ({ ...prev, retell: { ...prev.retell, agentId } }));
      setNewAgentName("");
      loadRetellAgents();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreatingAgent(false);
    }
  }

  async function selectRetellAgent(agentId: string) {
    try {
      const resp = await fetch("/api/retell/agents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId }),
      });
      if (resp.ok) {
        setConfig((prev) => ({ ...prev, retell: { ...prev.retell, agentId } }));
        toast.success("Agent selected");
      }
    } catch { /* ignore */ }
  }

  const tabs = [
    { id: "workspace", label: "Workspace" },
    { id: "whatsapp", label: "WhatsApp" },
    { id: "retell", label: "Retell AI" },
    { id: "ai", label: "AI / LLM" },
    { id: "crm", label: "CRM Sync" },
  ];

  if (loading) {
    return <div className="animate-pulse h-96 bg-card rounded-2xl" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure integrations and workspace settings
        </p>
      </div>

      <div className="flex gap-2 border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-card border rounded-2xl p-6">
        {activeTab === "workspace" && (
          <div className="space-y-4">
            <h3 className="font-semibold">Workspace Settings</h3>
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Workspace Name
              </label>
              <input
                type="text"
                value={config.workspace.name}
                onChange={(e) => updateConfig("workspace", "name", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
              />
            </div>
            <button
              onClick={() => saveSection("workspace")}
              disabled={saving === "workspace"}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "workspace" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save
            </button>

            <div className="mt-8 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-destructive/10 p-2 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-destructive">Danger Zone</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    Delete this workspace and all of its leads, sequences, bookings, conversations,
                    integrations, audit logs, API keys, and billing data. This cannot be undone.
                  </p>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Type DELETE WORKSPACE to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                  placeholder="DELETE WORKSPACE"
                />
              </div>

              <button
                onClick={deleteWorkspace}
                disabled={deletingWorkspace || deleteConfirmation !== "DELETE WORKSPACE"}
                className="flex items-center gap-2 bg-destructive text-destructive-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {deletingWorkspace ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete Workspace
              </button>
            </div>
          </div>
        )}

        {activeTab === "whatsapp" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">WhatsApp Business API</h3>
              <a
                href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Setup Guide <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* Embedded Signup Section */}
            <div className="border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Quick Setup — Embedded Signup</p>
                    <p className="text-xs text-muted-foreground">
                      Connect your WhatsApp Business account in 2 minutes via Meta
                    </p>
                  </div>
                </div>
                {config.whatsapp.embeddedSignupCompleted && (
                  <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> Connected
                  </span>
                )}
              </div>

              {config.whatsapp.embeddedSignupCompleted && config.whatsapp.displayPhoneNumber && (
                <div className="bg-green-50 dark:bg-green-950/20 rounded-lg p-3 text-sm">
                  <span className="text-muted-foreground">Connected number:</span>{" "}
                  <strong>{config.whatsapp.displayPhoneNumber}</strong>
                </div>
              )}

              {!config.whatsapp.embeddedSignupCompleted && (
                <button
                  onClick={startEmbeddedSignup}
                  disabled={embeddedSignupLoading}
                  className="flex items-center gap-2 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                >
                  {embeddedSignupLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquare className="h-4 w-4" />
                  )}
                  Connect WhatsApp Business
                </button>
              )}
            </div>

            <div className="relative flex items-center gap-3 py-2">
              <hr className="flex-1" />
              <span className="text-xs text-muted-foreground">or configure manually</span>
              <hr className="flex-1" />
            </div>

            {[
              { field: "phoneNumberId", label: "Phone Number ID", secret: false },
              { field: "businessAccountId", label: "Business Account ID", secret: false },
              { field: "accessToken", label: "Access Token", secret: true },
              { field: "verifyToken", label: "Webhook Verify Token", secret: true },
            ].map(({ field, label, secret }) => (
              <div key={field}>
                <label className="text-sm font-medium text-muted-foreground">
                  {label}
                </label>
                <div className="relative mt-1">
                  <input
                    type={secret && !showTokens[field] ? "password" : "text"}
                    value={(config.whatsapp as any)[field]}
                    onChange={(e) => updateConfig("whatsapp", field, e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl text-sm bg-background pr-10"
                    placeholder={`Enter ${label}`}
                  />
                  {secret && (
                    <button
                      onClick={() => toggleToken(field)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {showTokens[field] ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}

            <div className="bg-accent/50 rounded-xl p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-1">Webhook URL</p>
              <code className="text-[11px]">
                {typeof window !== "undefined" ? window.location.origin : "https://yourdomain.com"}
                /api/webhooks/whatsapp
              </code>
            </div>

            <button
              onClick={() => saveSection("whatsapp")}
              disabled={saving === "whatsapp"}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "whatsapp" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save WhatsApp Config
            </button>
          </div>
        )}

        {activeTab === "retell" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Retell AI</h3>
              <a
                href="https://www.retellai.com/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Documentation <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {[
              { field: "apiKey", label: "API Key", secret: true },
              { field: "agentId", label: "Agent ID", secret: false },
            ].map(({ field, label, secret }) => (
              <div key={field}>
                <label className="text-sm font-medium text-muted-foreground">
                  {label}
                </label>
                <div className="relative mt-1">
                  <input
                    type={secret && !showTokens[`retell_${field}`] ? "password" : "text"}
                    value={(config.retell as any)[field]}
                    onChange={(e) => updateConfig("retell", field, e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl text-sm bg-background pr-10"
                    placeholder={`Enter ${label}`}
                  />
                  {secret && (
                    <button
                      onClick={() => toggleToken(`retell_${field}`)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {showTokens[`retell_${field}`] ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Phone Number Provisioning — Twilio */}
            <div className="border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Phone className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium">Phone Numbers for AI Calling</p>
                    <p className="text-xs text-muted-foreground">
                      Get a local number in any country — auto-provisioned via Twilio
                    </p>
                  </div>
                </div>
                {config.retell.fromNumber && (
                  <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> {config.retell.fromNumber}
                  </span>
                )}
              </div>

              {/* Owned numbers */}
              {ownedNumbers.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Your numbers:</p>
                  {ownedNumbers.map((n) => (
                    <div key={n.sid} className="flex items-center justify-between py-2 px-3 bg-accent/30 rounded-lg">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{n.phoneNumber}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{n.country}</span>
                        {n.retellImported && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700">Retell ✓</span>
                        )}
                        {n.isActive && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">Active</span>
                        )}
                      </div>
                      <button
                        onClick={() => releaseTwilioNumber(n.sid)}
                        className="text-xs text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Plan upgrade notice */}
              {planError && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-yellow-800">{planError}</p>
                    <a href="/dashboard/billing" className="text-xs text-yellow-700 underline mt-0.5 inline-block">
                      Upgrade your plan →
                    </a>
                  </div>
                </div>
              )}

              {/* Get a number button */}
              {!showNumberBrowser ? (
                <button
                  onClick={() => {
                    setShowNumberBrowser(true);
                    if (twilioCountries.length === 0) loadTwilioCountries();
                    if (ownedNumbers.length === 0) loadOwnedNumbers();
                  }}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-700 w-full justify-center"
                >
                  <Plus className="h-4 w-4" />
                  Get a Phone Number
                </button>
              ) : (
                <div className="border rounded-lg p-3 space-y-3 bg-muted/20">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Browse Available Numbers</p>
                    <button onClick={() => { setShowNumberBrowser(false); setAvailableNumbers([]); setPlanError(null); }} className="text-xs text-muted-foreground hover:text-foreground">
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground uppercase font-medium">Country</label>
                      <select
                        value={selectedCountry}
                        onChange={(e) => { setSelectedCountry(e.target.value); setAvailableNumbers([]); }}
                        className="w-full px-2 py-1.5 border rounded-lg text-sm bg-background mt-0.5"
                      >
                        {twilioCountries.length > 0 ? (
                          twilioCountries.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.prefix} {c.name}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="US">+1 United States</option>
                            <option value="IN">+91 India</option>
                            <option value="GB">+44 United Kingdom</option>
                            <option value="CA">+1 Canada</option>
                            <option value="AU">+61 Australia</option>
                            <option value="SG">+65 Singapore</option>
                            <option value="AE">+971 UAE</option>
                            <option value="DE">+49 Germany</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground uppercase font-medium">Type</label>
                      <select
                        value={numberType}
                        onChange={(e) => setNumberType(e.target.value as any)}
                        className="w-full px-2 py-1.5 border rounded-lg text-sm bg-background mt-0.5"
                      >
                        <option value="local">Local</option>
                        <option value="mobile">Mobile</option>
                        <option value="tollFree">Toll-Free</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground uppercase font-medium">Area Code</label>
                      <input
                        type="text"
                        value={areaCode}
                        onChange={(e) => setAreaCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="Any"
                        maxLength={5}
                        className="w-full px-2 py-1.5 border rounded-lg text-sm bg-background mt-0.5"
                      />
                    </div>
                  </div>

                  <button
                    onClick={searchNumbers}
                    disabled={searchingNumbers}
                    className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 w-full justify-center"
                  >
                    {searchingNumbers ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    Search Numbers
                  </button>

                  {/* Available numbers list */}
                  {availableNumbers.length > 0 && (
                    <div className="space-y-1 max-h-60 overflow-y-auto">
                      {availableNumbers.map((n) => (
                        <div key={n.phoneNumber} className="flex items-center justify-between py-2 px-3 bg-background border rounded-lg hover:bg-accent/30 transition-colors">
                          <div>
                            <p className="text-sm font-mono font-medium">{n.phoneNumber}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {[n.locality, n.region, n.isoCountry].filter(Boolean).join(", ")}
                              {n.capabilities.sms && " · SMS"}
                            </p>
                          </div>
                          <button
                            onClick={() => purchaseTwilioNumber(n.phoneNumber)}
                            disabled={purchasingNumber}
                            className="flex items-center gap-1 bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                          >
                            {purchasingNumber ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Activate
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-muted-foreground">
                    Numbers cost ~$1–2/month via Twilio. They are auto-assigned to your Retell agent for AI calling.
                  </p>
                </div>
              )}
            </div>

            {/* Manual from number input */}
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                From Phone Number (manual override)
              </label>
              <input
                type="text"
                value={config.retell.fromNumber}
                onChange={(e) => updateConfig("retell", "fromNumber", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                placeholder="+1234567890"
              />
            </div>

            {/* Agent Management */}
            <div className="border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-purple-600" />
                  <div>
                    <p className="text-sm font-medium">AI Agents</p>
                    <p className="text-xs text-muted-foreground">
                      Create and manage Retell AI call agents
                    </p>
                  </div>
                </div>
                {config.retell.agentId && (
                  <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> Active
                  </span>
                )}
              </div>

              {/* Create new agent */}
              <div className="space-y-2">
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className="text-xs text-muted-foreground">Agent Name</label>
                    <input
                      type="text"
                      value={newAgentName}
                      onChange={(e) => setNewAgentName(e.target.value)}
                      placeholder="e.g., Sales Follow-up Agent"
                      className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Voice</label>
                  <select
                    value={newAgentVoice}
                    onChange={(e) => setNewAgentVoice(e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                  >
                    {retellVoices.length > 0 ? (
                      retellVoices.map((v: any) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.gender}, {v.accent})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="11labs-Adrian">Adrian (Male, American)</option>
                        <option value="11labs-Myra">Myra (Female, American)</option>
                        <option value="11labs-Rachel">Rachel (Female, American)</option>
                        <option value="11labs-Drew">Drew (Male, American)</option>
                        <option value="11labs-Sarah">Sarah (Female, American)</option>
                        <option value="11labs-Dave">Dave (Male, British)</option>
                      </>
                    )}
                  </select>
                </div>
                <button
                  onClick={createRetellAgent}
                  disabled={creatingAgent || !config.retell.apiKey || !newAgentName.trim()}
                  className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-purple-700 disabled:opacity-50 w-full justify-center"
                >
                  {creatingAgent ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Create Agent
                </button>
              </div>

              {/* Existing agents */}
              {retellAgents.length > 0 && (
                <div className="space-y-1 mt-2">
                  <p className="text-xs font-medium text-muted-foreground">Your agents:</p>
                  {retellAgents.map((a: any) => (
                    <div key={a.agent_id || a.id} className="flex items-center justify-between py-1.5 text-sm border-b last:border-0">
                      <span>{a.agent_name || a.name || "Unnamed"}</span>
                      {(a.agent_id || a.id) === config.retell.agentId ? (
                        <span className="text-xs text-green-600 font-medium">Active</span>
                      ) : (
                        <button
                          onClick={() => selectRetellAgent(a.agent_id || a.id)}
                          className="text-xs text-primary hover:underline"
                        >
                          Select
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {config.retell.apiKey && retellAgents.length === 0 && (
                <button
                  onClick={() => { loadRetellAgents(); loadRetellVoices(); }}
                  className="text-xs text-primary hover:underline"
                >
                  Load existing agents & voices
                </button>
              )}
            </div>

            <div className="bg-accent/50 rounded-xl p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-1">Webhook URL</p>
              <code className="text-[11px]">
                {typeof window !== "undefined" ? window.location.origin : "https://yourdomain.com"}
                /api/webhooks/retell
              </code>
            </div>

            <button
              onClick={() => saveSection("retell")}
              disabled={saving === "retell"}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "retell" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Retell Config
            </button>
          </div>
        )}

        {activeTab === "ai" && (
          <div className="space-y-4">
            <h3 className="font-semibold">AI / LLM Configuration</h3>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Primary Provider
              </label>
              <select
                value={config.ai.provider}
                onChange={(e) => updateConfig("ai", "provider", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
              >
                <option value="OPENAI">OpenAI</option>
                <option value="ANTHROPIC">Anthropic (Claude)</option>
                <option value="GEMINI">Google Gemini</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Model Override (optional)
              </label>
              <input
                type="text"
                value={config.ai.model}
                onChange={(e) => updateConfig("ai", "model", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                placeholder="e.g., gpt-4o, claude-sonnet-4-20250514, gemini-1.5-pro"
              />
            </div>

            <hr />

            {[
              { field: "openaiKey", label: "OpenAI API Key", show: true },
              { field: "anthropicKey", label: "Anthropic API Key", show: true },
              { field: "geminiKey", label: "Google Gemini API Key", show: true },
            ].map(({ field, label }) => (
              <div key={field}>
                <label className="text-sm font-medium text-muted-foreground">
                  {label}
                </label>
                <div className="relative mt-1">
                  <input
                    type={showTokens[`ai_${field}`] ? "text" : "password"}
                    value={(config.ai as any)[field]}
                    onChange={(e) => updateConfig("ai", field, e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl text-sm bg-background pr-10"
                    placeholder={`Enter ${label}`}
                  />
                  <button
                    onClick={() => toggleToken(`ai_${field}`)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showTokens[`ai_${field}`] ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}

            <p className="text-xs text-muted-foreground">
              Note: OpenAI key is always required for generating embeddings (vector search),
              even if you use another provider for chat.
            </p>

            <button
              onClick={() => saveSection("ai")}
              disabled={saving === "ai"}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "ai" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save AI Config
            </button>
          </div>
        )}

        {activeTab === "crm" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">CRM Integration</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Sync qualified leads to your CRM in real-time
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={config.crm.isActive}
                  onChange={(e) => updateConfig("crm", "isActive", e.target.checked as any)}
                  className="rounded"
                />
                Active
              </label>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">CRM Provider</label>
              <select
                value={config.crm.provider}
                onChange={(e) => updateConfig("crm", "provider", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
              >
                <option value="HUBSPOT">HubSpot</option>
                <option value="SALESFORCE">Salesforce</option>
                <option value="LEADSQUARED">LeadSquared</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                {config.crm.provider === "HUBSPOT"
                  ? "Private App Access Token"
                  : config.crm.provider === "LEADSQUARED"
                  ? "Access Key"
                  : "Consumer Key / Client ID"}
              </label>
              <div className="relative mt-1">
                <input
                  type={showTokens["crm_apiKey"] ? "text" : "password"}
                  value={config.crm.apiKey}
                  onChange={(e) => updateConfig("crm", "apiKey", e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-sm bg-background pr-10"
                  placeholder="Enter API key"
                />
                <button
                  onClick={() => toggleToken("crm_apiKey")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showTokens["crm_apiKey"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {(config.crm.provider === "SALESFORCE" || config.crm.provider === "LEADSQUARED") && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  {config.crm.provider === "SALESFORCE" ? "Instance URL" : "Host (e.g. api-in21.leadsquared.com)"}
                </label>
                <input
                  type="text"
                  value={config.crm.instanceUrl}
                  onChange={(e) => updateConfig("crm", "instanceUrl", e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
                  placeholder={config.crm.provider === "SALESFORCE" ? "https://your-org.my.salesforce.com" : "api-in21.leadsquared.com"}
                />
              </div>
            )}

            {(config.crm.provider === "SALESFORCE" || config.crm.provider === "LEADSQUARED") && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  {config.crm.provider === "SALESFORCE" ? "Access Token" : "Secret Key"}
                </label>
                <div className="relative mt-1">
                  <input
                    type={showTokens["crm_accessToken"] ? "text" : "password"}
                    value={config.crm.accessToken}
                    onChange={(e) => updateConfig("crm", "accessToken", e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl text-sm bg-background pr-10"
                    placeholder={config.crm.provider === "SALESFORCE" ? "Enter access token" : "Enter secret key"}
                  />
                  <button
                    onClick={() => toggleToken("crm_accessToken")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showTokens["crm_accessToken"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <hr />

            <h4 className="font-medium text-sm">Sync Rules</h4>

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={config.crm.syncOnQualify}
                  onChange={(e) => updateConfig("crm", "syncOnQualify", e.target.checked as any)}
                  className="rounded"
                />
                Auto-sync when lead is qualified
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={config.crm.syncOnBooked}
                  onChange={(e) => updateConfig("crm", "syncOnBooked", e.target.checked as any)}
                  className="rounded"
                />
                Auto-sync when a meeting is booked
              </label>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Minimum Score to Auto-Sync (0-100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={config.crm.minScoreToSync}
                onChange={(e) => updateConfig("crm", "minScoreToSync", e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={testCrmConnection}
                disabled={crmTesting || !config.crm.apiKey}
                className="flex items-center gap-2 border px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {crmTesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Test Connection
              </button>
              {crmTestResult && (
                <span className={`flex items-center gap-1 text-xs ${crmTestResult.connected ? "text-green-600" : "text-red-500"}`}>
                  {crmTestResult.connected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {crmTestResult.connected ? "Connected" : crmTestResult.error || "Failed"}
                </span>
              )}
            </div>

            <button
              onClick={() => saveSection("crm")}
              disabled={saving === "crm"}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "crm" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save CRM Config
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
