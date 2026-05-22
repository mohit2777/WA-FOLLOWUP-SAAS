import { NextRequest, NextResponse } from "next/server";

import { resolveEmbeddingConfig } from "@/lib/ai/embeddings";
import { processTextDocument } from "@/lib/ai/rag";
import { prisma } from "@/lib/db";
import { resolveSimulatorVapiServerSecret } from "@/lib/vapi-simulator-auth";
export type SimulationFixture = {
  workspaceId: string;
  knowledgeBaseId: string;
  documentIds: string[];
  templateIds: {
    approvedFollowUp: string;
  };
  sequenceIds: {
    defaultVoice: string;
    sendMessage: string;
    scheduledTemplate: string;
    aiCall: string;
  };
};

export async function ensureSimulationFixture(workspaceId: string) {
  await prisma.whatsAppConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
    update: {
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
  });

  await prisma.vapiConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Simulation Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      modelProvider: "openai",
      modelName: "gpt-4o",
      voiceProvider: "vapi",
      voiceId: "Elliot",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-3",
      language: "en",
      firstMessage: "Hi, I'm following up on your WhatsApp questions.",
      systemPrompt:
        "You are a careful voice agent. Use the knowledge base tool for factual questions and the booking tool when the customer agrees to book.",
      customKeywords: ["LeadFlow", "policy", "onboarding"],
      customKeyterms: ["visiting policy", "onboarding procedure"],
      isActive: true,
    },
    update: {
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Simulation Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      modelProvider: "openai",
      modelName: "gpt-4o",
      voiceProvider: "vapi",
      voiceId: "Elliot",
      transcriberProvider: "deepgram",
      transcriberModel: "nova-3",
      language: "en",
      firstMessage: "Hi, I'm following up on your WhatsApp questions.",
      systemPrompt:
        "You are a careful voice agent. Use the knowledge base tool for factual questions and the booking tool when the customer agrees to book.",
      customKeywords: ["LeadFlow", "policy", "onboarding"],
      customKeyterms: ["visiting policy", "onboarding procedure"],
      isActive: true,
      assistantSyncError: null,
      assistantLastSyncedAt: new Date(),
    },
  });

  await prisma.aIConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
      chatSystemPrompt: null,
      followUpPrompt: null,
    },
    update: {
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
      chatSystemPrompt: null,
      followUpPrompt: null,
    },
  });

  await prisma.calendarConfig.upsert({
    where: {
      workspaceId_provider: {
        workspaceId,
        provider: "GOOGLE",
      },
    },
    create: {
      workspaceId,
      provider: "GOOGLE",
      accessToken: "mock_calendar",
      refreshToken: "mock_calendar_refresh",
      calendarId: "mock_calendar_id",
      isActive: true,
    },
    update: {
      accessToken: "mock_calendar",
      refreshToken: "mock_calendar_refresh",
      calendarId: "mock_calendar_id",
      isActive: true,
    },
  });

  await prisma.crmConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "HUBSPOT",
      apiKey: "mock_crm",
      isActive: true,
      syncOnQualify: true,
      syncOnBooked: true,
      minScoreToSync: 50,
    },
    update: {
      provider: "HUBSPOT",
      apiKey: "mock_crm",
      isActive: true,
      syncOnQualify: true,
      syncOnBooked: true,
      minScoreToSync: 50,
    },
  });

  const kb =
    (await prisma.knowledgeBase.findFirst({
      where: { workspaceId, name: "Simulation Knowledge Base" },
    })) ||
    (await prisma.knowledgeBase.create({
      data: {
        workspaceId,
        name: "Simulation Knowledge Base",
        description: "Structured simulation documents for WhatsApp and Vapi testing.",
      },
    }));

  const embeddingConfig = await resolveEmbeddingConfig(workspaceId);
  const documents = [
    {
      title: "Visiting Policy",
      label: "Policies",
      guide:
        "Use this to answer visiting policy, access policy, and guest-entry questions.",
      content:
        "Visitors are welcome Monday to Saturday from 9 AM to 6 PM by prior confirmation. Every visit must be confirmed in advance and the team shares onboarding instructions before arrival. Pricing questions should be handled separately using the Pricing label.",
    },
    {
      title: "Pricing Guide",
      label: "Pricing",
      guide: "Use this to answer pricing, package, and plan questions.",
      content:
        "Starter plans begin at 499 USD per month for light follow-up volume. Higher tiers include more workflows, more WhatsApp throughput, and deeper CRM sync options.",
    },
    {
      title: "Onboarding Procedure",
      label: "Procedures",
      guide:
        "Use this to answer onboarding steps, setup process, and booking-prep questions.",
      content:
        "Onboarding begins with a discovery call, then WhatsApp setup, knowledge-base labeling, Vapi assistant setup, and CRM mapping. Most setups are ready for internal testing within two business days.",
    },
  ];

  const readyDocuments: string[] = [];
  for (const doc of documents) {
    const existing =
      (await prisma.knowledgeDocument.findFirst({
        where: {
          knowledgeBaseId: kb.id,
          title: doc.title,
        },
      })) ||
      (await prisma.knowledgeDocument.create({
        data: {
          knowledgeBaseId: kb.id,
          title: doc.title,
          label: doc.label,
          guide: doc.guide,
          sourceType: "TEXT",
          content: doc.content,
          status: "PROCESSING",
        },
      }));

    await processTextDocument(existing.id, doc.content, embeddingConfig, {
        title: doc.title,
        label: doc.label,
        guide: doc.guide,
      sourceType: "TEXT",
    });

    readyDocuments.push(existing.id);
  }

  const approvedTemplate = await ensureSimulationTemplate(workspaceId);
  const sequenceIds = await ensureSimulationSequences(
    workspaceId,
    approvedTemplate.id,
    approvedTemplate.displayName
  );

  return {
    workspaceId,
    knowledgeBaseId: kb.id,
    documentIds: readyDocuments,
    templateIds: {
      approvedFollowUp: approvedTemplate.id,
    },
    sequenceIds,
  };
}

async function ensureSimulationTemplate(workspaceId: string) {
  const templateName = "simulation_followup_reengagement";
  const existing = await prisma.whatsAppTemplate.findFirst({
    where: { workspaceId, name: templateName },
  });

  if (existing) {
    return prisma.whatsAppTemplate.update({
      where: { id: existing.id },
      data: {
        displayName: "Simulation Re-engagement Template",
        category: "MARKETING",
        language: "en",
        bodyText:
          "Hi {{first_name}}, this is {{business_name}}. {{follow_up_message}}",
        variables: [
          {
            name: "first_name",
            description: "Lead's first name",
            example: "Jordan",
          },
          {
            name: "business_name",
            description: "Business name",
            example: "Simulation Workspace",
          },
          {
            name: "follow_up_message",
            description: "Context-aware re-engagement message",
            example:
              "We wanted to check back in after your earlier questions and offer the next step when you're ready.",
          },
        ],
        status: "APPROVED",
        rejectionReason: null,
      },
    });
  }

  return prisma.whatsAppTemplate.create({
    data: {
      workspaceId,
      name: templateName,
      displayName: "Simulation Re-engagement Template",
      category: "MARKETING",
      language: "en",
      bodyText:
        "Hi {{first_name}}, this is {{business_name}}. {{follow_up_message}}",
      variables: [
        {
          name: "first_name",
          description: "Lead's first name",
          example: "Jordan",
        },
        {
          name: "business_name",
          description: "Business name",
          example: "Simulation Workspace",
        },
        {
          name: "follow_up_message",
          description: "Context-aware re-engagement message",
          example:
            "We wanted to check back in after your earlier questions and offer the next step when you're ready.",
        },
      ],
      status: "APPROVED",
    },
  });
}

async function ensureSimulationSequences(
  workspaceId: string,
  approvedTemplateId: string,
  approvedTemplateName: string
) {
  type SimulationSequenceNode = {
    nodeId: string;
    type:
      | "TRIGGER"
      | "WAIT"
      | "SEND_MESSAGE"
      | "SCHEDULED_MESSAGE"
      | "AI_CALL"
      | "END";
    config: Record<string, unknown>;
    position: { x: number; y: number };
    order: number;
  };

  type SimulationSequenceSeed = {
    key: keyof SimulationFixture["sequenceIds"];
    name: string;
    description: string;
    isDefault: boolean;
    flowData: Record<string, unknown>;
    nodes: SimulationSequenceNode[];
  };

  await prisma.sequence.updateMany({
    where: { workspaceId, isDefault: true },
    data: { isDefault: false },
  });

  const definitions: SimulationSequenceSeed[] = [
    {
      key: "defaultVoice" as const,
      name: "Simulation Default Voice Flow",
      description:
        "Simulation-only default flow that sends a follow-up and then places a Vapi call.",
      isDefault: true,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "send_follow_up",
            type: "sendMessage",
            data: {
              label: "Send follow-up",
              message:
                "Just checking in after your policy questions. I can also have our AI assistant call you to walk through the next step.",
            },
          },
          { id: "voice_call", type: "aiCall", data: { label: "AI call" } },
        ],
        edges: [
          { id: "trigger-send", source: "trigger", target: "send_follow_up" },
          {
            id: "send-call",
            source: "send_follow_up",
            target: "voice_call",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "send_follow_up",
          type: "SEND_MESSAGE",
          config: {
            message:
              "Just checking in after your policy questions. I can also have our AI assistant call you to walk through the next step.",
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
        {
          nodeId: "voice_call",
          type: "AI_CALL",
          config: {},
          position: { x: 440, y: 0 },
          order: 2,
        },
      ],
    },
    {
      key: "sendMessage" as const,
      name: "Simulation Send Message Flow",
      description:
        "Smoke test flow for a direct sequence follow-up message send.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "send_message",
            type: "sendMessage",
            data: {
              label: "Send message",
              message:
                "Thanks again for reaching out. This is a simulation follow-up to verify the direct sequence send path.",
            },
          },
        ],
        edges: [
          {
            id: "trigger-send",
            source: "trigger",
            target: "send_message",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "send_message",
          type: "SEND_MESSAGE",
          config: {
            message:
              "Thanks again for reaching out. This is a simulation follow-up to verify the direct sequence send path.",
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
      ],
    },
    {
      key: "scheduledTemplate" as const,
      name: "Simulation Scheduled Template Flow",
      description:
        "Smoke test flow for a scheduled WhatsApp template message sent by cron.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          {
            id: "scheduled_message",
            type: "scheduledMessage",
            data: {
              label: "Scheduled template",
              days: 1,
              time: "11:00",
              message:
                "Fallback scheduled message for smoke testing the cron path.",
              templateId: approvedTemplateId,
              templateStatus: "APPROVED",
              templateDisplayName: approvedTemplateName,
            },
          },
          { id: "end", type: "end", data: { label: "End" } },
        ],
        edges: [
          {
            id: "trigger-scheduled",
            source: "trigger",
            target: "scheduled_message",
          },
          {
            id: "scheduled-end",
            source: "scheduled_message",
            target: "end",
          },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "scheduled_message",
          type: "SCHEDULED_MESSAGE",
          config: {
            days: 1,
            time: "11:00",
            message:
              "Fallback scheduled message for smoke testing the cron path.",
            templateId: approvedTemplateId,
            templateName: approvedTemplateName,
          },
          position: { x: 220, y: 0 },
          order: 1,
        },
        {
          nodeId: "end",
          type: "END",
          config: {},
          position: { x: 440, y: 0 },
          order: 2,
        },
      ],
    },
    {
      key: "aiCall" as const,
      name: "Simulation AI Call Flow",
      description:
        "Smoke test flow for a sequence that directly triggers the Vapi calling layer.",
      isDefault: false,
      flowData: {
        nodes: [
          { id: "trigger", type: "trigger", data: { label: "Trigger" } },
          { id: "voice_call", type: "aiCall", data: { label: "AI call" } },
        ],
        edges: [
          { id: "trigger-call", source: "trigger", target: "voice_call" },
        ],
      },
      nodes: [
        {
          nodeId: "trigger",
          type: "TRIGGER",
          config: {},
          position: { x: 0, y: 0 },
          order: 0,
        },
        {
          nodeId: "voice_call",
          type: "AI_CALL",
          config: {},
          position: { x: 220, y: 0 },
          order: 1,
        },
      ],
    },
  ];

  const sequenceIds: SimulationFixture["sequenceIds"] = {
    defaultVoice: "",
    sendMessage: "",
    scheduledTemplate: "",
    aiCall: "",
  };

  for (const definition of definitions) {
    sequenceIds[definition.key] = await recreateSimulationSequence({
      workspaceId,
      name: definition.name,
      description: definition.description,
      isDefault: definition.isDefault,
      flowData: definition.flowData,
      nodes: definition.nodes,
    });
  }

  return sequenceIds;
}

async function recreateSimulationSequence(params: {
  workspaceId: string;
  name: string;
  description: string;
  isDefault: boolean;
  flowData: Record<string, unknown>;
  nodes: Array<{
    nodeId: string;
    type: "TRIGGER" | "WAIT" | "SEND_MESSAGE" | "SCHEDULED_MESSAGE" | "AI_CALL" | "END";
    config: Record<string, unknown>;
    position: { x: number; y: number };
    order: number;
  }>;
}) {
  const existing = await prisma.sequence.findFirst({
    where: { workspaceId: params.workspaceId, name: params.name },
  });

  if (existing) {
    await prisma.sequenceEnrollment.deleteMany({
      where: { sequenceId: existing.id },
    });
    await prisma.sequenceNode.deleteMany({ where: { sequenceId: existing.id } });
    await prisma.sequence.delete({ where: { id: existing.id } });
  }

  const sequence = await prisma.sequence.create({
    data: {
      workspaceId: params.workspaceId,
      name: params.name,
      description: params.description,
      isActive: true,
      isDefault: params.isDefault,
      flowData: params.flowData as any,
    },
  });

  for (const node of params.nodes) {
    await prisma.sequenceNode.create({
      data: {
        sequenceId: sequence.id,
        nodeId: node.nodeId,
        type: node.type,
        config: node.config as any,
        position: node.position,
        order: node.order,
      },
    });
  }

  return sequence.id;
}

export async function resetLeadState(workspaceId: string, phone: string) {
  const existingLead = await prisma.lead.findUnique({
    where: {
      workspaceId_whatsappPhone: {
        workspaceId,
        whatsappPhone: phone,
      },
    },
  });

  if (!existingLead) {
    return;
  }

  await prisma.leadTimelineEvent.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.outboundMessage.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.leadMemory.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.leadAutomationState.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.automationJob.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.crmSyncLog.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.booking.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.callLog.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.sequenceEnrollment.deleteMany({ where: { leadId: existingLead.id } });

  const conversations = await prisma.conversation.findMany({
    where: { leadId: existingLead.id },
    select: { id: true },
  });

  for (const conversation of conversations) {
    await prisma.message.deleteMany({ where: { conversationId: conversation.id } });
  }

  await prisma.conversation.deleteMany({ where: { leadId: existingLead.id } });
  await prisma.lead.delete({ where: { id: existingLead.id } });
}

export async function callVapiToolRoute(
  handler: (req: NextRequest) => Promise<NextResponse>,
  path: string,
  body: Record<string, unknown>
) {
  const vapiServerSecret = resolveSimulatorVapiServerSecret();
  const request = new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${vapiServerSecret}`,
    },
    body: JSON.stringify(body),
  });

  const response = await handler(request);
  const data = await response.json();
  return {
    status: response.status,
    data,
  };
}
