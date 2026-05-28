"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";

type LeadOption = {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string;
  status: string;
};

type PreviewResponse = {
  workspace: { id: string; name: string };
  architecture?: Record<string, unknown>;
  lead: { id: string; name: string; phone: string; status: string; score: number } | null;
  context: { unifiedContext: string } | null;
  whatsapp: {
    qualificationPrompt: string;
    workspaceLayer?: string;
    appBoundLayer?: string;
    finalizerContract?: string;
    liveTools?: string[];
    appOwnedWorkflow?: string[];
    followUpPrompt: string;
  };
  vapi:
    | {
        requiresLeadSelection?: boolean;
        systemPromptTemplate: string;
        renderedSystemPrompt?: string;
        firstMessageTemplate?: string;
        renderedFirstMessage?: string;
        voicemailMessageTemplate?: string;
        renderedVoicemailMessage?: string;
        endCallMessageTemplate?: string;
        renderedEndCallMessage?: string;
        variableValues?: Record<string, string>;
        firstMessage?: string;
        voicemailMessage?: string;
        endCallMessage?: string;
      }
    | null;
};

export default function PromptPreviewPage() {
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [leadResponse, previewResponse] = await Promise.all([
          fetch("/api/leads?limit=100"),
          fetch("/api/prompt-preview"),
        ]);

        const leadData = await leadResponse.json();
        const previewData = await previewResponse.json();

        if (!leadResponse.ok) {
          throw new Error(leadData.error || "Failed to load leads");
        }
        if (!previewResponse.ok) {
          throw new Error(previewData.error || "Failed to load prompt preview");
        }

        setLeads(
          Array.isArray(leadData.leads)
            ? leadData.leads.map((lead: LeadOption) => ({
                id: lead.id,
                name: lead.name,
                whatsappName: lead.whatsappName,
                whatsappPhone: lead.whatsappPhone,
                status: lead.status,
              }))
            : []
        );
        setPreview(previewData);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load preview"
        );
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function refreshPreview(leadId?: string) {
    setRefreshing(true);
    setError("");
    try {
      const url = leadId
        ? `/api/prompt-preview?leadId=${encodeURIComponent(leadId)}`
        : "/api/prompt-preview";
      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to refresh prompt preview");
      }
      setPreview(data);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Failed to refresh preview"
      );
    } finally {
      setRefreshing(false);
    }
  }

  const selectedLeadLabel = useMemo(() => {
    const lead = leads.find((item) => item.id === selectedLeadId);
    if (!lead) {
      return "No lead selected";
    }

    return `${lead.name || lead.whatsappName || lead.whatsappPhone} (${lead.status})`;
  }, [leads, selectedLeadId]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Runtime Preview</h1>
        <p className="text-sm text-muted-foreground">
          See the real prompt layers, live-tool contract, and runtime context the app prepares for Priya and the voice provider.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label className="text-sm font-medium text-muted-foreground">
              Lead for runtime context preview
            </label>
            <select
              value={selectedLeadId}
              onChange={(event) => setSelectedLeadId(event.target.value)}
              className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
            >
              <option value="">No lead selected</option>
              {leads.map((lead) => (
                <option key={lead.id} value={lead.id}>
                  {lead.name || lead.whatsappName || lead.whatsappPhone} -{" "}
                  {lead.status}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => refreshPreview(selectedLeadId || undefined)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh Preview
          </button>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          Current selection: {selectedLeadLabel}
        </p>
        {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <PreviewCard
          title="Workspace-Editable Priya Layer"
          content={
            preview?.whatsapp.workspaceLayer ||
            preview?.whatsapp.qualificationPrompt ||
            ""
          }
        />
        <PreviewCard
          title="App-Bound Priya Instruction Layer"
          content={preview?.whatsapp.appBoundLayer || ""}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <PreviewCard
          title="Priya Finalizer Output Contract"
          content={preview?.whatsapp.finalizerContract || ""}
        />
        <PreviewCard
          title="Priya Tool And App Ownership"
          content={formatPriyaOwnership(preview)}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <PreviewCard
          title="Live WhatsApp Runtime Context"
          content={
            preview?.context?.unifiedContext ||
            "Select a lead to preview the business, memory, timeline, and knowledge context attached at runtime."
          }
        />
        <PreviewCard
          title="Follow-up Writer Instructions"
          content={preview?.whatsapp.followUpPrompt || ""}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <PreviewCard
          title="Vapi Voice Instructions"
          content={
            preview?.vapi?.renderedSystemPrompt ||
            preview?.vapi?.systemPromptTemplate ||
            "Vapi is not configured yet."
          }
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <PreviewCard
          title="Vapi First Message"
          content={
            preview?.vapi?.renderedFirstMessage ||
            preview?.vapi?.firstMessage ||
            preview?.vapi?.firstMessageTemplate ||
            "Select a lead to render the first message."
          }
        />
        <PreviewCard
          title="Vapi Voicemail Message"
          content={
            preview?.vapi?.renderedVoicemailMessage ||
            preview?.vapi?.voicemailMessage ||
            preview?.vapi?.voicemailMessageTemplate ||
            "Select a lead to render the voicemail message."
          }
        />
        <PreviewCard
          title="Vapi End Call Message"
          content={
            preview?.vapi?.renderedEndCallMessage ||
            preview?.vapi?.endCallMessage ||
            preview?.vapi?.endCallMessageTemplate ||
            "Select a lead to render the end-call message."
          }
        />
      </div>

      <PreviewCard
        title="Vapi Runtime Variables"
        content={
          preview?.vapi?.variableValues
            ? JSON.stringify(preview.vapi.variableValues, null, 2)
            : preview?.vapi?.requiresLeadSelection
              ? "Select a lead to resolve runtime variables."
              : "Vapi is not configured yet."
        }
      />

      <PreviewCard
        title="Agent Capability Policy"
        content={
          preview?.architecture
            ? JSON.stringify(preview.architecture, null, 2)
            : "No architecture policy returned."
        }
      />
    </div>
  );
}

function formatPriyaOwnership(preview: PreviewResponse | null) {
  if (!preview) {
    return "";
  }

  const tools = preview.whatsapp.liveTools?.length
    ? preview.whatsapp.liveTools
    : [
        "lookupLeadContext",
        "lookupKnowledge",
        "requestImageSend",
        "requestHumanHandoff",
        "finalizePriyaWhatsAppTurn",
      ];
  const appOwned = preview.whatsapp.appOwnedWorkflow?.length
    ? preview.whatsapp.appOwnedWorkflow
    : [
        "durable lead status",
        "durable lead score",
        "AI call timing",
        "booking finality",
        "consultant assignment",
        "sequence enrollment",
        "CRM sync",
        "retry policy",
        "WhatsApp delivery state",
      ];

  return [
    "Priya-visible live tools:",
    ...tools.map((tool) => `- ${tool}`),
    "",
    "App-owned workflow after Priya finalizes:",
    ...appOwned.map((item) => `- ${item}`),
    "",
    "Rule: Priya writes the reply and extracts what she understood. The app validates tools, sends WhatsApp output, and owns durable business actions.",
  ].join("\n");
}

function PreviewCard({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-accent/50 p-4 text-xs leading-6">
        {content}
      </pre>
    </div>
  );
}
