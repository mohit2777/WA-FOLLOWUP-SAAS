import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { buildUnifiedContext, formatContextForPrompt } from "@/lib/ai/context";
import {
  DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
} from "@/lib/ai/qualify";
import { PRIYA_WHATSAPP_JSON_RESPONSE_CONTRACT } from "@/lib/ai/priya-contract";
import { buildDirectWhatsAppAdvisorPrompt } from "@/lib/ai/whatsapp-direct-advisor";
import {
  PRIYA_LIVE_TOOL_NAMES,
  buildDirectPriyaLiveToolInstructionLayer,
  buildDirectPriyaLiveToolSystemPrompt,
} from "@/lib/ai/priya-live-tool-prompt";
import { DEFAULT_FOLLOW_UP_PROMPT } from "@/lib/ai/follow-up";
import { composeChannelSystemPrompt } from "@/lib/ai/prompting";
import { renderPromptTemplate } from "@/lib/prompt-template";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceBusinessProfile,
} from "@/lib/workspace-profile";
import {
  buildOutboundAssistantOverrides,
  buildVoiceMessageTemplates,
  buildVoicePromptTemplate,
} from "@/lib/vapi";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const leadId = req.nextUrl.searchParams.get("leadId");

  const [workspace, aiConfig, vapiConfig, lead] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: membership.workspaceId },
      select: { id: true, name: true, metadata: true },
    }),
    prisma.aIConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
    }),
    prisma.vapiConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
    }),
    leadId
      ? prisma.lead.findFirst({
          where: { id: leadId, workspaceId: membership.workspaceId },
        })
      : Promise.resolve(null),
  ]);

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const businessProfile = getWorkspaceBusinessProfile(workspace.metadata);
  const agentArchitecture = getWorkspaceAgentArchitecture(workspace.metadata);

  const whatsappWorkspaceLayer = buildDirectWhatsAppAdvisorPrompt({
    basePrompt: aiConfig?.chatSystemPrompt || DEFAULT_QUALIFICATION_SYSTEM_PROMPT,
    workspaceName: workspace.name,
    businessProfile,
  });
  const whatsappAppBoundLayer = buildDirectPriyaLiveToolInstructionLayer();
  const whatsappQualificationPrompt =
    buildDirectPriyaLiveToolSystemPrompt(whatsappWorkspaceLayer);

  const whatsappFollowUpPrompt = composeChannelSystemPrompt({
    channel: "WHATSAPP_FOLLOW_UP",
    basePrompt: aiConfig?.followUpPrompt || DEFAULT_FOLLOW_UP_PROMPT,
    workspaceName: workspace.name,
    businessProfile,
    agentArchitecture,
  });

  const responsePayload: Record<string, unknown> = {
    workspace: {
      id: workspace.id,
      name: workspace.name,
    },
    architecture: agentArchitecture,
    lead: lead
      ? {
          id: lead.id,
          name: lead.name || lead.whatsappName || lead.whatsappPhone,
          phone: lead.whatsappPhone,
          status: lead.status,
          score: lead.score,
        }
      : null,
    whatsapp: {
      qualificationPrompt: whatsappQualificationPrompt,
      workspaceLayer: whatsappWorkspaceLayer,
      appBoundLayer: whatsappAppBoundLayer,
      finalizerContract: PRIYA_WHATSAPP_JSON_RESPONSE_CONTRACT,
      liveTools: PRIYA_LIVE_TOOL_NAMES,
      appOwnedWorkflow: [
        "durable lead status",
        "durable lead score",
        "AI call timing",
        "booking finality",
        "consultant assignment",
        "sequence enrollment",
        "CRM sync",
        "retry policy",
        "WhatsApp delivery state",
      ],
      followUpPrompt: whatsappFollowUpPrompt,
    },
  };

    if (lead) {
      const unifiedContext = await buildUnifiedContext(
        membership.workspaceId,
        lead.id,
        undefined,
        { includeInteractionMemory: true }
      );

    responsePayload.context = {
      unifiedContext: formatContextForPrompt(unifiedContext),
    };

    if (vapiConfig) {
      const assistantOverrides = await buildOutboundAssistantOverrides({
        workspaceId: membership.workspaceId,
        workspaceName: workspace.name,
        lead: {
          id: lead.id,
          name: lead.name,
          whatsappName: lead.whatsappName,
          company: lead.company,
          whatsappPhone: lead.whatsappPhone,
          score: lead.score,
          tags: lead.tags || [],
          status: lead.status,
          email: lead.email,
        },
        unifiedContext,
      });

      const variableValues = objectToStringRecord(
        (assistantOverrides.variableValues || {}) as Record<string, unknown>
      );
      const promptTemplate = buildVoicePromptTemplate(
        vapiConfig,
        workspace.name,
        businessProfile,
        agentArchitecture
      );
      const messageTemplates = buildVoiceMessageTemplates(
        vapiConfig,
        workspace.name
      );

      responsePayload.vapi = {
        requiresLeadSelection: false,
        systemPromptTemplate: promptTemplate,
        renderedSystemPrompt: renderPromptTemplate(promptTemplate, variableValues),
        firstMessageTemplate: messageTemplates.firstMessage,
        renderedFirstMessage: renderPromptTemplate(
          messageTemplates.firstMessage,
          variableValues
        ),
        voicemailMessageTemplate: messageTemplates.voicemailMessage,
        renderedVoicemailMessage: renderPromptTemplate(
          messageTemplates.voicemailMessage,
          variableValues
        ),
        endCallMessageTemplate: messageTemplates.endCallMessage,
        renderedEndCallMessage: renderPromptTemplate(
          messageTemplates.endCallMessage,
          variableValues
        ),
        variableValues,
      };
    } else {
      responsePayload.vapi = null;
    }
  } else {
    responsePayload.context = null;
    responsePayload.vapi = vapiConfig
      ? {
          requiresLeadSelection: true,
          systemPromptTemplate: buildVoicePromptTemplate(
            vapiConfig,
            workspace.name,
            businessProfile,
            agentArchitecture
          ),
          ...buildVoiceMessageTemplates(vapiConfig, workspace.name),
        }
      : null;
  }

  return NextResponse.json(responsePayload);
}

function objectToStringRecord(input: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, String(value ?? "")])
  );
}
