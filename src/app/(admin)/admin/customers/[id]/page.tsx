"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Cpu,
  ExternalLink,
  Loader2,
  MessageSquare,
  PhoneCall,
  Save,
  User,
  Users,
  Wifi,
} from "lucide-react";
import CustomerAccessManager from "@/components/admin/customer-access-manager";

interface CustomerDetail {
  id: string;
  name: string;
  description: string;
  slug: string;
  createdAt: string;
  members: Array<{
    role: string;
    user: { id: string; name: string; email: string };
  }>;
  whatsappConfig: {
    id: string;
    phoneNumberId: string;
    displayPhoneNumber: string | null;
    businessAccountId: string;
    isActive: boolean;
  } | null;
  vapiConfig: {
    id: string;
    assistantId: string | null;
    phoneNumberId: string | null;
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
  vapi: {
    apiKey: string;
    publicKey: string | null;
    phoneNumberId: string | null;
    assistantName: string | null;
    assistantId: string | null;
    modelProvider: string;
    modelName: string;
    voiceProvider: string;
    voiceId: string;
    transcriberProvider: string;
    transcriberModel: string;
    language: string;
    firstMessage: string | null;
    voicemailMessage: string | null;
    endCallMessage: string | null;
    systemPrompt: string | null;
    customKeywords: string[];
    customKeyterms: string[];
    assistantLastSyncedAt: string | null;
    assistantSyncError: string | null;
    isActive: boolean;
  } | null;
  ai: {
    provider: string;
    apiKey: string;
    model: string;
    chatSystemPrompt: string | null;
    followUpPrompt: string | null;
    qualificationCriteria: string | null;
  } | null;
}

type Tab = "overview" | "access" | "whatsapp" | "vapi" | "ai";

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [impersonating, setImpersonating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [clientForm, setClientForm] = useState({
    name: "",
    description: "",
  });

  const [waForm, setWaForm] = useState({
    phoneNumberId: "",
    businessAccountId: "",
    accessToken: "",
    verifyToken: "",
    webhookSecret: "",
    displayPhoneNumber: "",
    isActive: true,
  });

  const [vapiForm, setVapiForm] = useState({
    apiKey: "",
    publicKey: "",
    phoneNumberId: "",
    assistantName: "",
    assistantId: "",
    modelProvider: "openai",
    modelName: "gpt-4o",
    voiceProvider: "vapi",
    voiceId: "Elliot",
    transcriberProvider: "deepgram",
    transcriberModel: "nova-3",
    language: "en",
    firstMessage: "",
    voicemailMessage: "",
    endCallMessage: "",
    systemPrompt: "",
    customKeywords: "",
    customKeyterms: "",
    isActive: true,
  });

  const [aiForm, setAiForm] = useState({
    provider: "OPENAI",
    apiKey: "",
    model: "gpt-4o",
    chatSystemPrompt: "",
    followUpPrompt: "",
    qualificationCriteria: "",
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/admin/customers/${params.id}`).then((r) => r.json()),
      fetch(`/api/admin/customers/${params.id}/config`).then((r) => r.json()),
    ])
      .then(([customerData, configData]) => {
        setCustomer(customerData.customer);
        setClientForm({
          name: customerData.customer.name || "",
          description: customerData.customer.description || "",
        });
        setConfig(configData);

        if (configData.whatsapp) {
          setWaForm({
            phoneNumberId: configData.whatsapp.phoneNumberId || "",
            businessAccountId: configData.whatsapp.businessAccountId || "",
            accessToken: configData.whatsapp.accessToken || "",
            verifyToken: configData.whatsapp.verifyToken || "",
            webhookSecret: configData.whatsapp.webhookSecret || "",
            displayPhoneNumber: configData.whatsapp.displayPhoneNumber || "",
            isActive: configData.whatsapp.isActive ?? true,
          });
        }

        if (configData.vapi) {
          setVapiForm({
            apiKey: configData.vapi.apiKey || "",
            publicKey: configData.vapi.publicKey || "",
            phoneNumberId: configData.vapi.phoneNumberId || "",
            assistantName: configData.vapi.assistantName || "",
            assistantId: configData.vapi.assistantId || "",
            modelProvider: configData.vapi.modelProvider || "openai",
            modelName: configData.vapi.modelName || "gpt-4o",
            voiceProvider: configData.vapi.voiceProvider || "vapi",
            voiceId: configData.vapi.voiceId || "Elliot",
            transcriberProvider: configData.vapi.transcriberProvider || "deepgram",
            transcriberModel: configData.vapi.transcriberModel || "nova-3",
            language: configData.vapi.language || "en",
            firstMessage: configData.vapi.firstMessage || "",
            voicemailMessage: configData.vapi.voicemailMessage || "",
            endCallMessage: configData.vapi.endCallMessage || "",
            systemPrompt: configData.vapi.systemPrompt || "",
            customKeywords: Array.isArray(configData.vapi.customKeywords)
              ? configData.vapi.customKeywords.join(", ")
              : "",
            customKeyterms: Array.isArray(configData.vapi.customKeyterms)
              ? configData.vapi.customKeyterms.join(", ")
              : "",
            isActive: configData.vapi.isActive ?? true,
          });
        }

        if (configData.ai) {
          setAiForm({
            provider: configData.ai.provider || "OPENAI",
            apiKey: configData.ai.apiKey || "",
            model: configData.ai.model || "gpt-4o",
            chatSystemPrompt: configData.ai.chatSystemPrompt || "",
            followUpPrompt: configData.ai.followUpPrompt || "",
            qualificationCriteria:
              typeof configData.ai.qualificationCriteria === "string"
                ? configData.ai.qualificationCriteria
                : JSON.stringify(configData.ai.qualificationCriteria || "", null, 2),
          });
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  async function saveConfig(
    section: "whatsapp" | "vapi" | "ai",
    payload: Record<string, unknown>
  ) {
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(`/api/admin/customers/${params.id}/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, ...payload }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to save");
      }

      setSaveMsg(result.warning ? `Saved with warning: ${result.warning}` : "Saved successfully");
      setTimeout(() => setSaveMsg(""), 4000);
    } catch (error) {
      setSaveMsg(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleImpersonate() {
    setImpersonating(true);
    try {
      const res = await fetch(`/api/admin/customers/${params.id}/impersonate`, {
        method: "POST",
      });
      if (res.ok) {
        router.push("/dashboard");
      }
    } finally {
      setImpersonating(false);
    }
  }

  async function saveClientProfile() {
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(`/api/admin/customers/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clientForm),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to save client");
      }
      setCustomer((current) =>
        current
          ? {
              ...current,
              name: result.customer.name,
              description: result.customer.description,
            }
          : current
      );
      setSaveMsg("Saved successfully");
      setTimeout(() => setSaveMsg(""), 4000);
    } catch (error) {
      setSaveMsg(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function deleteClient() {
    if (!confirm(`Delete "${customer?.name}" and all of its workspace data?`)) {
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/customers/${params.id}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to delete client");
      }
      router.push("/admin/customers");
    } catch (error) {
      setSaveMsg(error instanceof Error ? error.message : "Failed to delete");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="py-12 text-center">
        <p className="text-gray-400">Client not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push("/admin/customers")}
          className="rounded-lg bg-gray-900 p-2 text-gray-300 hover:bg-gray-800"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <p className="text-sm text-gray-400">
            {customer.description || "No client description yet"} · Created {new Date(customer.createdAt).toLocaleDateString()}
          </p>
        </div>
        <button
          onClick={deleteClient}
          disabled={deleting}
          className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
        >
          {deleting ? "Deleting..." : "Delete Client"}
        </button>
        <button
          onClick={handleImpersonate}
          disabled={impersonating}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <ExternalLink className="h-4 w-4" />
          {impersonating ? "Switching..." : "Enter Workspace"}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Leads" value={customer._count.leads} icon={User} />
        <StatCard label="Conversations" value={customer._count.conversations} icon={MessageSquare} />
        <StatCard label="Calls" value={customer.callCount} icon={PhoneCall} />
        <StatCard label="Knowledge Bases" value={customer._count.knowledgeBases} icon={Cpu} />
        <StatCard label="Members" value={customer._count.members} icon={Users} />
      </div>

      {saveMsg ? (
        <div className="rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm text-gray-200">
          {saveMsg}
        </div>
      ) : null}

        <div className="flex gap-2 border-b border-gray-800">
          {[
            { id: "overview", label: "Overview" },
            { id: "access", label: "Access" },
            { id: "whatsapp", label: "WhatsApp" },
            { id: "vapi", label: "Vapi" },
            { id: "ai", label: "AI" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === tab.id
                ? "border-white text-white"
                : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-800 bg-gray-950 p-6">
        {activeTab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <OverviewCard title="Workspace">
              <div className="space-y-4">
                <Field
                  label="Client Name"
                  value={clientForm.name}
                  onChange={(value) =>
                    setClientForm((current) => ({ ...current, name: value }))
                  }
                />
                <TextArea
                  label="Description"
                  value={clientForm.description}
                  rows={5}
                  onChange={(value) =>
                    setClientForm((current) => ({ ...current, description: value }))
                  }
                />
                <SaveButton saving={saving} onClick={saveClientProfile} />
              </div>
            </OverviewCard>

            <OverviewCard title="Workspace Stats">
              <Row label="Slug" value={customer.slug} />
              <Row
                label="WhatsApp"
                value={customer.whatsappConfig?.isActive ? "Active" : "Inactive"}
              />
              <Row
                label="Vapi"
                value={customer.vapiConfig?.isActive ? "Active" : "Inactive"}
              />
              <Row label="Knowledge Bases" value={String(customer._count.knowledgeBases)} />
              <div className="pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                  Workspace Access
                </p>
                <div className="space-y-2">
                  {customer.members.map((member) => (
                    <div
                      key={member.user.id}
                      className="flex items-center justify-between rounded-lg bg-gray-900 px-3 py-2 text-sm"
                    >
                      <span className="text-gray-200">
                        {member.user.name || member.user.email}
                      </span>
                      <span className="text-gray-500">{member.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            </OverviewCard>
          </div>
        )}

        {activeTab === "access" && (
          <CustomerAccessManager
            workspaceId={customer.id}
            workspaceName={customer.name}
          />
        )}

        {activeTab === "whatsapp" && (
          <div className="space-y-4">
            <SectionTitle icon={Wifi} title="WhatsApp Configuration" />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Phone Number ID" value={waForm.phoneNumberId} onChange={(value) => setWaForm((current) => ({ ...current, phoneNumberId: value }))} />
              <Field label="Business Account ID" value={waForm.businessAccountId} onChange={(value) => setWaForm((current) => ({ ...current, businessAccountId: value }))} />
              <Field label="Access Token" value={waForm.accessToken} onChange={(value) => setWaForm((current) => ({ ...current, accessToken: value }))} />
              <Field label="Verify Token" value={waForm.verifyToken} onChange={(value) => setWaForm((current) => ({ ...current, verifyToken: value }))} />
              <Field label="Webhook Secret" value={waForm.webhookSecret} onChange={(value) => setWaForm((current) => ({ ...current, webhookSecret: value }))} />
              <Field label="Display Number" value={waForm.displayPhoneNumber} onChange={(value) => setWaForm((current) => ({ ...current, displayPhoneNumber: value }))} />
            </div>
            <Toggle
              label="WhatsApp active"
              checked={waForm.isActive}
              onChange={(checked) => setWaForm((current) => ({ ...current, isActive: checked }))}
            />
            <SaveButton
              saving={saving}
              onClick={() => saveConfig("whatsapp", waForm)}
            />
          </div>
        )}

        {activeTab === "vapi" && (
          <div className="space-y-4">
            <SectionTitle icon={PhoneCall} title="Vapi Configuration" />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Vapi API Key" value={vapiForm.apiKey} onChange={(value) => setVapiForm((current) => ({ ...current, apiKey: value }))} />
              <Field label="Vapi Public Key" value={vapiForm.publicKey} onChange={(value) => setVapiForm((current) => ({ ...current, publicKey: value }))} />
              <Field label="Phone Number ID" value={vapiForm.phoneNumberId} onChange={(value) => setVapiForm((current) => ({ ...current, phoneNumberId: value }))} />
              <Field label="Assistant Name" value={vapiForm.assistantName} onChange={(value) => setVapiForm((current) => ({ ...current, assistantName: value }))} />
              <Field label="Assistant ID" value={vapiForm.assistantId} onChange={(value) => setVapiForm((current) => ({ ...current, assistantId: value }))} />
              <Field label="Model Provider" value={vapiForm.modelProvider} onChange={(value) => setVapiForm((current) => ({ ...current, modelProvider: value }))} />
              <Field label="Model Name" value={vapiForm.modelName} onChange={(value) => setVapiForm((current) => ({ ...current, modelName: value }))} />
              <Field label="Voice Provider" value={vapiForm.voiceProvider} onChange={(value) => setVapiForm((current) => ({ ...current, voiceProvider: value }))} />
              <Field label="Voice ID" value={vapiForm.voiceId} onChange={(value) => setVapiForm((current) => ({ ...current, voiceId: value }))} />
              <Field label="Transcriber Provider" value={vapiForm.transcriberProvider} onChange={(value) => setVapiForm((current) => ({ ...current, transcriberProvider: value }))} />
              <Field label="Transcriber Model" value={vapiForm.transcriberModel} onChange={(value) => setVapiForm((current) => ({ ...current, transcriberModel: value }))} />
              <Field label="Language" value={vapiForm.language} onChange={(value) => setVapiForm((current) => ({ ...current, language: value }))} />
              <Field label="Custom Keywords" value={vapiForm.customKeywords} onChange={(value) => setVapiForm((current) => ({ ...current, customKeywords: value }))} />
              <Field label="Custom Keyterms" value={vapiForm.customKeyterms} onChange={(value) => setVapiForm((current) => ({ ...current, customKeyterms: value }))} />
            </div>
            <TextArea label="First Message" value={vapiForm.firstMessage} onChange={(value) => setVapiForm((current) => ({ ...current, firstMessage: value }))} />
            <TextArea label="Voicemail Message" value={vapiForm.voicemailMessage} onChange={(value) => setVapiForm((current) => ({ ...current, voicemailMessage: value }))} />
            <TextArea label="End Call Message" value={vapiForm.endCallMessage} onChange={(value) => setVapiForm((current) => ({ ...current, endCallMessage: value }))} />
            <TextArea label="Voice System Prompt" value={vapiForm.systemPrompt} rows={8} onChange={(value) => setVapiForm((current) => ({ ...current, systemPrompt: value }))} />
            <Toggle
              label="Vapi active"
              checked={vapiForm.isActive}
              onChange={(checked) => setVapiForm((current) => ({ ...current, isActive: checked }))}
            />
            <SaveButton
              saving={saving}
              onClick={() =>
                saveConfig("vapi", {
                  ...vapiForm,
                  customKeywords: commaSeparatedList(vapiForm.customKeywords),
                  customKeyterms: commaSeparatedList(vapiForm.customKeyterms),
                })
              }
            />
            {config?.vapi?.assistantLastSyncedAt ? (
              <p className="text-xs text-gray-500">
                Last synced: {new Date(config.vapi.assistantLastSyncedAt).toLocaleString()}
              </p>
            ) : null}
            {config?.vapi?.assistantSyncError ? (
              <p className="text-xs text-amber-400">{config.vapi.assistantSyncError}</p>
            ) : null}
          </div>
        )}

        {activeTab === "ai" && (
          <div className="space-y-4">
            <SectionTitle icon={Cpu} title="AI Configuration" />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Provider" value={aiForm.provider} onChange={(value) => setAiForm((current) => ({ ...current, provider: value }))} />
              <Field label="API Key" value={aiForm.apiKey} onChange={(value) => setAiForm((current) => ({ ...current, apiKey: value }))} />
              <Field label="Model" value={aiForm.model} onChange={(value) => setAiForm((current) => ({ ...current, model: value }))} />
            </div>
            <TextArea label="WhatsApp Chat Prompt" value={aiForm.chatSystemPrompt} rows={8} onChange={(value) => setAiForm((current) => ({ ...current, chatSystemPrompt: value }))} />
            <TextArea label="WhatsApp Follow-up Prompt" value={aiForm.followUpPrompt} rows={6} onChange={(value) => setAiForm((current) => ({ ...current, followUpPrompt: value }))} />
            <TextArea label="Qualification Criteria (JSON or notes)" value={aiForm.qualificationCriteria} rows={4} onChange={(value) => setAiForm((current) => ({ ...current, qualificationCriteria: value }))} />
            <SaveButton
              saving={saving}
              onClick={() =>
                saveConfig("ai", {
                  ...aiForm,
                  qualificationCriteria: parseQualificationCriteria(aiForm.qualificationCriteria),
                })
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-950 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-gray-500">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div className="text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}

function OverviewCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-950 p-5">
      <h2 className="mb-4 text-lg font-semibold text-white">{title}</h2>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-right text-gray-200">{value || "-"}</span>
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-5 w-5 text-gray-300" />
      <h2 className="text-lg font-semibold text-white">{title}</h2>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm text-gray-400">{label}</label>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white"
      />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm text-gray-400">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white"
      />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm text-gray-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function SaveButton({
  saving,
  onClick,
}: {
  saving: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-gray-200 disabled:opacity-50"
    >
      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
      Save
    </button>
  );
}

function commaSeparatedList(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function parseQualificationCriteria(value: string) {
  if (!value.trim()) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
