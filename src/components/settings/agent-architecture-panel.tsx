"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Bot, Loader2, Save, Wrench } from "lucide-react";
import { toast } from "sonner";
import { readJsonResponse } from "@/lib/http";

type ArchitectureResponse = {
  architecture?: WorkspaceAgentArchitectureState | null;
};

type WorkspaceAgentArchitectureState = {
  orchestration: {
    useLeadMemory: boolean;
    useKnowledgeBase: boolean;
    useBusinessAssets: boolean;
    useTemporalContext: boolean;
    requireApprovedTemplateOutside24h: boolean;
  };
  whatsappQualification: {
    enabled: boolean;
    allowKnowledgeBaseLookup: boolean;
    allowAssetSelection: boolean;
    allowAutoBooking: boolean;
    allowSequenceEnrollment: boolean;
    allowHumanHandoff: boolean;
    allowCrmSyncOnQualified: boolean;
  };
  whatsappFollowUp: {
    enabled: boolean;
    allowAiGeneratedFreeText: boolean;
    allowTemplateVariableGeneration: boolean;
    allowAssetSelection: boolean;
    allowTemplateSendOutside24h: boolean;
    allowHumanHandoff: boolean;
  };
  vapiVoice: {
    enabled: boolean;
    allowKnowledgeBaseTool: boolean;
    allowBookingTool: boolean;
    allowHumanHandoffTool: boolean;
    allowLeadStatusTool: boolean;
    allowEndCallTool: boolean;
  };
};

const defaultArchitecture: WorkspaceAgentArchitectureState = {
  orchestration: {
    useLeadMemory: true,
    useKnowledgeBase: true,
    useBusinessAssets: true,
    useTemporalContext: true,
    requireApprovedTemplateOutside24h: true,
  },
  whatsappQualification: {
    enabled: true,
    allowKnowledgeBaseLookup: true,
    allowAssetSelection: true,
    allowAutoBooking: true,
    allowSequenceEnrollment: true,
    allowHumanHandoff: true,
    allowCrmSyncOnQualified: true,
  },
  whatsappFollowUp: {
    enabled: true,
    allowAiGeneratedFreeText: true,
    allowTemplateVariableGeneration: true,
    allowAssetSelection: true,
    allowTemplateSendOutside24h: true,
    allowHumanHandoff: true,
  },
  vapiVoice: {
    enabled: true,
    allowKnowledgeBaseTool: true,
    allowBookingTool: true,
    allowHumanHandoffTool: true,
    allowLeadStatusTool: true,
    allowEndCallTool: true,
  },
};

export function AgentArchitecturePanel() {
  const [form, setForm] = useState<WorkspaceAgentArchitectureState>(
    defaultArchitecture
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/settings");
        const data = await readJsonResponse<ArchitectureResponse>(
          response,
          "Failed to load architecture"
        );
        if (data.architecture) {
          setForm(data.architecture);
        }
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to load AI architecture settings"
        );
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "architecture",
          architecture: form,
        }),
      });
      await readJsonResponse(response, "Failed to save architecture");
      toast.success("AI architecture saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save architecture"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">AI Architecture</h3>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Control what Priya may read or request, and what downstream
            workflow the app may run after her turn. WhatsApp uses the direct
            Priya live-tool path; durable state, routing, booking, calls, CRM,
            and delivery remain app-owned.
          </p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Architecture
        </button>
      </div>

      <ArchitectureSection
        title="Shared Context"
        description="These switches decide what context the orchestrator passes into the AI layers."
      >
        <ToggleRow
          label="Use durable lead memory"
          description="Lets agents see rolling summaries, latest intent, and open questions."
          checked={form.orchestration.useLeadMemory}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              orchestration: { ...current.orchestration, useLeadMemory: checked },
            }))
          }
        />
        <ToggleRow
          label="Use knowledge base retrieval"
          description="Lets the system attach RAG context for factual business answers."
          checked={form.orchestration.useKnowledgeBase}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              orchestration: {
                ...current.orchestration,
                useKnowledgeBase: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Use business asset catalog"
          description="Lets WhatsApp layers see image descriptions and choose an asset when useful."
          checked={form.orchestration.useBusinessAssets}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              orchestration: {
                ...current.orchestration,
                useBusinessAssets: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Use temporal context"
          description="Lets the system inject dates, last touch timing, and follow-up timing context."
          checked={form.orchestration.useTemporalContext}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              orchestration: {
                ...current.orchestration,
                useTemporalContext: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Require approved templates outside 24 hours"
          description="Keeps outbound WhatsApp compliant when the free-form reply window has closed."
          checked={form.orchestration.requireApprovedTemplateOutside24h}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              orchestration: {
                ...current.orchestration,
                requireApprovedTemplateOutside24h: checked,
              },
            }))
          }
        />
      </ArchitectureSection>

      <ArchitectureSection
        title="WhatsApp Priya"
        description="Inbound WhatsApp uses direct Priya live tools. The first switches expose Priya-visible tools; the downstream switches allow app-owned policy after Priya finalizes."
      >
        <ToggleRow
          label="Enable WhatsApp qualification layer"
          description="If turned off, inbound conversations are held for human handling instead of AI qualification."
          checked={form.whatsappQualification.enabled}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                enabled: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow Priya knowledge lookup"
          description="Enables lookupKnowledge so Priya can read workspace TXT/CSV facts for factual questions."
          checked={form.whatsappQualification.allowKnowledgeBaseLookup}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowKnowledgeBaseLookup: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow Priya image requests"
          description="Enables requestImageSend. The app validates the workspace image before WhatsApp delivery."
          checked={form.whatsappQualification.allowAssetSelection}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowAssetSelection: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow app-owned booking policy"
          description="Lets the app consider booking progression after Priya captures booking intent. Priya does not create final bookings herself."
          checked={form.whatsappQualification.allowAutoBooking}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowAutoBooking: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow app-owned follow-up enrollment"
          description="Lets the app enroll leads in follow-up policy after validated Priya output. Priya does not decide sequence enrollment."
          checked={form.whatsappQualification.allowSequenceEnrollment}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowSequenceEnrollment: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow human handoff"
          description="Enables requestHumanHandoff. The app performs the AI-off handoff state transition and records the timeline."
          checked={form.whatsappQualification.allowHumanHandoff}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowHumanHandoff: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow app-owned CRM sync on qualified leads"
          description="Lets the app sync accepted qualified state to CRM when CRM is configured. Priya does not sync CRM."
          checked={form.whatsappQualification.allowCrmSyncOnQualified}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappQualification: {
                ...current.whatsappQualification,
                allowCrmSyncOnQualified: checked,
              },
            }))
          }
        />
      </ArchitectureSection>

      <ArchitectureSection
        title="WhatsApp Follow-Up"
        description="These switches control how outbound WhatsApp follow-up messages are generated and delivered."
      >
        <ToggleRow
          label="Enable WhatsApp follow-up layer"
          description="If turned off, the sequence engine will stop AI follow-up generation."
          checked={form.whatsappFollowUp.enabled}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                enabled: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow AI-generated free text"
          description="Lets the follow-up writer create short natural WhatsApp messages within the 24-hour window."
          checked={form.whatsappFollowUp.allowAiGeneratedFreeText}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                allowAiGeneratedFreeText: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow template variable generation"
          description="Lets the AI fill approved template variables from lead context."
          checked={form.whatsappFollowUp.allowTemplateVariableGeneration}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                allowTemplateVariableGeneration: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow asset selection"
          description="Lets follow-ups include one business image when it materially helps."
          checked={form.whatsappFollowUp.allowAssetSelection}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                allowAssetSelection: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow approved template sends outside 24 hours"
          description="Lets the system use approved templates after the free-form reply window closes."
          checked={form.whatsappFollowUp.allowTemplateSendOutside24h}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                allowTemplateSendOutside24h: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="Allow human handoff"
          description="Lets failed or blocked follow-up steps escalate into handoff mode."
          checked={form.whatsappFollowUp.allowHumanHandoff}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              whatsappFollowUp: {
                ...current.whatsappFollowUp,
                allowHumanHandoff: checked,
              },
            }))
          }
        />
      </ArchitectureSection>

      <ArchitectureSection
        title="Vapi Voice Tools"
        description="These become real callable tools on the Vapi assistant when enabled."
        icon={<Wrench className="h-4 w-4 text-primary" />}
      >
        <ToggleRow
          label="Enable Vapi voice layer"
          description="If turned off, the app will refuse AI follow-up call creation."
          checked={form.vapiVoice.enabled}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: { ...current.vapiVoice, enabled: checked },
            }))
          }
        />
        <ToggleRow
          label="lookupKnowledgeBase"
          description="Lets the voice agent fetch factual business information from RAG."
          checked={form.vapiVoice.allowKnowledgeBaseTool}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: {
                ...current.vapiVoice,
                allowKnowledgeBaseTool: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="bookCustomerAppointment"
          description="Lets the voice agent create bookings through the booking tool."
          checked={form.vapiVoice.allowBookingTool}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: { ...current.vapiVoice, allowBookingTool: checked },
            }))
          }
        />
        <ToggleRow
          label="requestHumanHandoff"
          description="Lets the voice agent push the lead into human handoff mode mid-call."
          checked={form.vapiVoice.allowHumanHandoffTool}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: {
                ...current.vapiVoice,
                allowHumanHandoffTool: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="updateLeadStatus"
          description="Lets the voice agent persist live status changes like interested, qualified, or not interested."
          checked={form.vapiVoice.allowLeadStatusTool}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: {
                ...current.vapiVoice,
                allowLeadStatusTool: checked,
              },
            }))
          }
        />
        <ToggleRow
          label="endCall"
          description="Lets the voice agent explicitly end the call when the conversation is complete."
          checked={form.vapiVoice.allowEndCallTool}
          onChange={(checked) =>
            setForm((current) => ({
              ...current,
              vapiVoice: { ...current.vapiVoice, allowEndCallTool: checked },
            }))
          }
        />
      </ArchitectureSection>
    </div>
  );
}

function ArchitectureSection({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-2xl border p-5">
      <div>
        <div className="flex items-center gap-2">
          {icon}
          <h4 className="font-medium">{title}</h4>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-xl border bg-accent/30 p-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 rounded"
      />
    </label>
  );
}
