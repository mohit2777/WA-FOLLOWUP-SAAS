"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Wifi,
} from "lucide-react";

import { VapiSettingsPanel } from "@/components/settings/vapi-settings-panel";

type SettingsResponse = {
  id: string;
  name: string;
  whatsapp: {
    phoneNumberId: string;
    businessAccountId: string;
    displayPhoneNumber?: string | null;
    embeddedSignupCompleted?: boolean;
    isActive: boolean;
  } | null;
  ai: {
    provider: string;
    model: string;
    chatSystemPrompt?: string | null;
    followUpPrompt?: string | null;
    qualificationCriteria?: unknown;
    hasApiKey?: boolean;
  } | null;
};

type CrmConfigResponse = {
  config: {
    provider: string;
    instanceUrl?: string | null;
    isActive: boolean;
    syncOnQualify: boolean;
    syncOnBooked: boolean;
    minScoreToSync: number;
  } | null;
};

type Tab = "workspace" | "whatsapp" | "vapi" | "ai" | "crm";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("workspace");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [crmTesting, setCrmTesting] = useState(false);
  const [crmTestResult, setCrmTestResult] = useState<{
    connected: boolean;
    error?: string;
  } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);
  const [embeddedSignupLoading, setEmbeddedSignupLoading] = useState(false);

  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [whatsappForm, setWhatsappForm] = useState({
    phoneNumberId: "",
    businessAccountId: "",
    accessToken: "",
    verifyToken: "",
    webhookSecret: "",
    displayPhoneNumber: "",
    isActive: true,
    embeddedSignupCompleted: false,
  });
  const [aiForm, setAiForm] = useState({
    provider: "OPENAI",
    apiKey: "",
    model: "gpt-4o",
    chatSystemPrompt: "",
    followUpPrompt: "",
    qualificationCriteria: "",
    hasApiKey: false,
  });
  const [crmForm, setCrmForm] = useState({
    provider: "HUBSPOT",
    apiKey: "",
    instanceUrl: "",
    accessToken: "",
    isActive: false,
    syncOnQualify: true,
    syncOnBooked: true,
    minScoreToSync: 70,
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json() as Promise<SettingsResponse>),
      fetch("/api/crm").then((r) => r.json() as Promise<CrmConfigResponse>),
    ])
      .then(([settings, crm]) => {
        setWorkspaceName(settings.name || "");
        setWorkspaceId(settings.id || "");

        if (settings.whatsapp) {
          const whatsapp = settings.whatsapp;
          setWhatsappForm((current) => ({
            ...current,
            phoneNumberId: whatsapp.phoneNumberId || "",
            businessAccountId: whatsapp.businessAccountId || "",
            displayPhoneNumber: whatsapp.displayPhoneNumber || "",
            isActive: whatsapp.isActive ?? true,
            embeddedSignupCompleted: whatsapp.embeddedSignupCompleted ?? false,
          }));
        }

        if (settings.ai) {
          setAiForm({
            provider: settings.ai.provider || "OPENAI",
            apiKey: "",
            model: settings.ai.model || "gpt-4o",
            chatSystemPrompt: settings.ai.chatSystemPrompt || "",
            followUpPrompt: settings.ai.followUpPrompt || "",
            qualificationCriteria:
              typeof settings.ai.qualificationCriteria === "string"
                ? settings.ai.qualificationCriteria
                : JSON.stringify(settings.ai.qualificationCriteria || "", null, 2),
            hasApiKey: !!settings.ai.hasApiKey,
          });
        }

        if (crm.config) {
          const crmConfig = crm.config;
          setCrmForm((current) => ({
            ...current,
            provider: crmConfig.provider || "HUBSPOT",
            instanceUrl: crmConfig.instanceUrl || "",
            isActive: crmConfig.isActive || false,
            syncOnQualify: crmConfig.syncOnQualify ?? true,
            syncOnBooked: crmConfig.syncOnBooked ?? true,
            minScoreToSync: crmConfig.minScoreToSync ?? 70,
          }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveWorkspace() {
    await saveSettingsSection("workspace", { name: workspaceName });
  }

  async function saveWhatsApp() {
    await saveSettingsSection("whatsapp", whatsappForm);
  }

  async function saveAI() {
    await saveSettingsSection("ai", {
      provider: aiForm.provider,
      apiKey: aiForm.apiKey,
      model: aiForm.model,
      chatSystemPrompt: aiForm.chatSystemPrompt,
      followUpPrompt: aiForm.followUpPrompt,
      qualificationCriteria: parseQualificationCriteria(aiForm.qualificationCriteria),
    });
    setAiForm((current) => ({ ...current, apiKey: "", hasApiKey: true }));
  }

  async function saveSettingsSection(section: string, payload: Record<string, unknown>) {
    setSaving(section);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, ...payload }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to save settings");
      }

      if (result.warning) {
        toast.warning(result.warning);
      } else {
        toast.success("Settings saved");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  }

  async function saveCrm() {
    setSaving("crm");
    try {
      const response = await fetch("/api/crm", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(crmForm),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to save CRM config");
      }
      toast.success("CRM settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save CRM");
    } finally {
      setSaving(null);
    }
  }

  async function testCrmConnection() {
    setCrmTesting(true);
    setCrmTestResult(null);
    try {
      const response = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: crmForm.provider,
          apiKey: crmForm.apiKey,
          instanceUrl: crmForm.instanceUrl || undefined,
          accessToken: crmForm.accessToken || undefined,
        }),
      });
      const result = await response.json();
      setCrmTestResult(result);
      if (result.connected) {
        toast.success("CRM connection successful");
      } else {
        toast.error(result.error || "CRM connection failed");
      }
    } catch {
      setCrmTestResult({ connected: false, error: "Network error" });
      toast.error("Failed to test CRM connection");
    } finally {
      setCrmTesting(false);
    }
  }

  async function deleteWorkspace() {
    if (deleteConfirmation !== "DELETE WORKSPACE") {
      toast.error('Type "DELETE WORKSPACE" to confirm');
      return;
    }

    setDeletingWorkspace(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          confirmation: deleteConfirmation,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to delete workspace");
      }

      toast.success("Workspace deleted");
      window.location.href = result.nextWorkspaceId ? "/dashboard" : "/admin/customers";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete workspace");
      setDeletingWorkspace(false);
    }
  }

  const startEmbeddedSignup = useCallback(async () => {
    setEmbeddedSignupLoading(true);
    try {
      const configResp = await fetch("/api/whatsapp/embedded-signup");
      const configData = await configResp.json();
      const metaAppId = configData.metaAppId || configData.appId;

      if (!metaAppId) {
        toast.error("META_APP_ID is not configured.");
        setEmbeddedSignupLoading(false);
        return;
      }

      if (!(window as any).FB) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://connect.facebook.net/en_US/sdk.js";
          script.onload = () => {
            (window as any).FB.init({
              appId: metaAppId,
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
          if (!response.authResponse?.code) {
            toast.error("WhatsApp signup was cancelled");
            setEmbeddedSignupLoading(false);
            return;
          }

          try {
            const exchangeResp = await fetch("/api/whatsapp/embedded-signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: response.authResponse.code }),
            });
            const result = await exchangeResp.json();
            if (!exchangeResp.ok) {
              throw new Error(result.error || "Failed to complete WhatsApp signup");
            }

            toast.success("WhatsApp Business connected successfully");
            setWhatsappForm((current) => ({
              ...current,
              phoneNumberId: result.phoneNumberId || current.phoneNumberId,
              businessAccountId: result.wabaId || current.businessAccountId,
              displayPhoneNumber:
                result.displayPhoneNumber || current.displayPhoneNumber,
              embeddedSignupCompleted: true,
            }));
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Failed to complete WhatsApp signup"
            );
          } finally {
            setEmbeddedSignupLoading(false);
          }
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
      toast.error("Failed to start WhatsApp Embedded Signup");
      setEmbeddedSignupLoading(false);
    }
  }, []);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure the internal orchestration tool for WhatsApp, Vapi, AI prompts, and CRM sync.
        </p>
      </div>

      <div className="flex gap-2 border-b">
        {[
          { id: "workspace", label: "Workspace" },
          { id: "whatsapp", label: "WhatsApp" },
          { id: "vapi", label: "Vapi AI" },
          { id: "ai", label: "AI Prompts" },
          { id: "crm", label: "CRM Sync" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border bg-card p-6">
        {activeTab === "workspace" && (
          <div className="space-y-5">
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Workspace Name
              </label>
              <input
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>

            <button
              onClick={saveWorkspace}
              disabled={saving === "workspace"}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "workspace" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Workspace
            </button>

            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-destructive/10 p-2 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="font-semibold">Delete Workspace</h3>
                    <p className="text-sm text-muted-foreground">
                      This removes leads, conversations, bookings, sequences, knowledge bases, and integration settings.
                    </p>
                  </div>
                  <input
                    value={deleteConfirmation}
                    onChange={(event) => setDeleteConfirmation(event.target.value)}
                    placeholder='Type "DELETE WORKSPACE"'
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  />
                  <button
                    onClick={deleteWorkspace}
                    disabled={deletingWorkspace}
                    className="inline-flex items-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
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
            </div>
          </div>
        )}

        {activeTab === "whatsapp" && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Wifi className="h-5 w-5 text-emerald-500" />
                  <h3 className="font-semibold">WhatsApp Configuration</h3>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Connect the client WhatsApp number and enable the AI chatbot channel.
                </p>
              </div>
              <button
                onClick={startEmbeddedSignup}
                disabled={embeddedSignupLoading}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {embeddedSignupLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Embedded Signup
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Phone Number ID"
                value={whatsappForm.phoneNumberId}
                onChange={(value) =>
                  setWhatsappForm((current) => ({ ...current, phoneNumberId: value }))
                }
              />
              <Field
                label="Business Account ID"
                value={whatsappForm.businessAccountId}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    businessAccountId: value,
                  }))
                }
              />
              <Field
                label="Access Token"
                value={whatsappForm.accessToken}
                onChange={(value) =>
                  setWhatsappForm((current) => ({ ...current, accessToken: value }))
                }
              />
              <Field
                label="Verify Token"
                value={whatsappForm.verifyToken}
                onChange={(value) =>
                  setWhatsappForm((current) => ({ ...current, verifyToken: value }))
                }
              />
              <Field
                label="Webhook Secret"
                value={whatsappForm.webhookSecret}
                onChange={(value) =>
                  setWhatsappForm((current) => ({ ...current, webhookSecret: value }))
                }
              />
              <Field
                label="Display Number"
                value={whatsappForm.displayPhoneNumber}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    displayPhoneNumber: value,
                  }))
                }
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={whatsappForm.isActive}
                onChange={(event) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
              />
              WhatsApp active
            </label>

            {whatsappForm.embeddedSignupCompleted ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Embedded signup completed
              </div>
            ) : null}

            <button
              onClick={saveWhatsApp}
              disabled={saving === "whatsapp"}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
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

        {activeTab === "vapi" && <VapiSettingsPanel />}

        {activeTab === "ai" && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">AI Prompt Configuration</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Keep WhatsApp chatbot behavior separate from the Vapi voice agent prompt.
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Primary Provider"
                value={aiForm.provider}
                onChange={(value) =>
                  setAiForm((current) => ({ ...current, provider: value }))
                }
              />
              <Field
                label="Model"
                value={aiForm.model}
                onChange={(value) =>
                  setAiForm((current) => ({ ...current, model: value }))
                }
              />
              <Field
                label="LLM API Key"
                value={aiForm.apiKey}
                placeholder={
                  aiForm.hasApiKey
                    ? "Stored securely. Enter only to replace it."
                    : "Enter the primary LLM API key"
                }
                onChange={(value) =>
                  setAiForm((current) => ({ ...current, apiKey: value }))
                }
              />
            </div>

            <TextAreaField
              label="WhatsApp Chat Prompt"
              value={aiForm.chatSystemPrompt}
              rows={8}
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  chatSystemPrompt: value,
                }))
              }
            />

            <TextAreaField
              label="WhatsApp Follow-up Prompt"
              value={aiForm.followUpPrompt}
              rows={6}
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  followUpPrompt: value,
                }))
              }
            />

            <TextAreaField
              label="Qualification Criteria"
              value={aiForm.qualificationCriteria}
              rows={4}
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  qualificationCriteria: value,
                }))
              }
            />

            <p className="text-xs text-muted-foreground">
              OpenAI embeddings are still required for document indexing and RAG retrieval, even if chat uses another provider.
            </p>

            <button
              onClick={saveAI}
              disabled={saving === "ai"}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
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
          <div className="space-y-5">
            <h3 className="font-semibold">CRM Sync</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Provider"
                value={crmForm.provider}
                onChange={(value) =>
                  setCrmForm((current) => ({ ...current, provider: value }))
                }
              />
              <Field
                label="API Key"
                value={crmForm.apiKey}
                onChange={(value) =>
                  setCrmForm((current) => ({ ...current, apiKey: value }))
                }
              />
              <Field
                label="Instance URL / Host"
                value={crmForm.instanceUrl}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    instanceUrl: value,
                  }))
                }
              />
              <Field
                label="Access Token / Secret Key"
                value={crmForm.accessToken}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    accessToken: value,
                  }))
                }
              />
              <Field
                label="Minimum Score To Sync"
                type="number"
                value={String(crmForm.minScoreToSync)}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    minScoreToSync: Number(value) || 0,
                  }))
                }
              />
            </div>

            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.isActive}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      isActive: event.target.checked,
                    }))
                  }
                />
                CRM sync active
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.syncOnQualify}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      syncOnQualify: event.target.checked,
                    }))
                  }
                />
                Sync when a lead is qualified
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.syncOnBooked}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      syncOnBooked: event.target.checked,
                    }))
                  }
                />
                Sync when a lead is booked
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={testCrmConnection}
                disabled={crmTesting || !crmForm.apiKey}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {crmTesting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Test Connection
              </button>

              {crmTestResult ? (
                <span
                  className={`text-sm ${
                    crmTestResult.connected ? "text-emerald-600" : "text-destructive"
                  }`}
                >
                  {crmTestResult.connected
                    ? "Connected"
                    : crmTestResult.error || "Connection failed"}
                </span>
              ) : null}
            </div>

            <button
              onClick={saveCrm}
              disabled={saving === "crm"}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "crm" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save CRM Config
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  rows,
  onChange,
}: {
  label: string;
  value: string;
  rows: number;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function parseQualificationCriteria(input: string) {
  if (!input.trim()) {
    return null;
  }

  try {
    return JSON.parse(input);
  } catch {
    return input;
  }
}
