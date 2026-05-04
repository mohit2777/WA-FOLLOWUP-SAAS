import { NextRequest, NextResponse } from "next/server";

import type { AgentToolExecutionRecord } from "@/lib/ai/chat-agent-types";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export const dynamic = "force-dynamic";

type LeadSnapshot = {
  id: string | null;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string | null;
};

type DashboardActivityItem = {
  id: string;
  kind: "message" | "job" | "agent" | "tool" | "reply" | "error";
  severity: "info" | "running" | "success" | "warning" | "error";
  title: string;
  description: string | null;
  timestamp: string;
  lead: LeadSnapshot;
  href: string | null;
  source: string;
};

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const workspaceId = membership.workspaceId;
  const rawLimit = Number(req.nextUrl.searchParams.get("limit") || "40");
  const limit = Math.max(10, Math.min(80, Number.isFinite(rawLimit) ? rawLimit : 40));
  const queryLimit = Math.max(limit, 40);

  const [messages, traces, jobs, outboundMessages] = await Promise.all([
    prisma.message.findMany({
      where: {
        role: { in: ["USER", "ASSISTANT"] },
        conversation: { workspaceId },
      },
      orderBy: { createdAt: "desc" },
      take: queryLimit,
      include: {
        conversation: {
          select: {
            id: true,
            lead: {
              select: {
                id: true,
                name: true,
                whatsappName: true,
                whatsappPhone: true,
              },
            },
          },
        },
      },
    }),
    prisma.agentTurnTrace.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: queryLimit,
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            whatsappName: true,
            whatsappPhone: true,
          },
        },
      },
    }),
    prisma.automationJob.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: queryLimit,
    }),
    prisma.outboundMessage.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      take: queryLimit,
    }),
  ]);

  const leadIds = Array.from(
    new Set(
      [
        ...jobs.map((job) => job.leadId),
        ...outboundMessages.map((message) => message.leadId),
      ].filter((leadId): leadId is string => Boolean(leadId))
    )
  );
  const leads = leadIds.length
    ? await prisma.lead.findMany({
        where: { workspaceId, id: { in: leadIds } },
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
        },
      })
    : [];
  const leadMap = new Map(leads.map((lead) => [lead.id, leadSnapshot(lead)]));

  const items: DashboardActivityItem[] = [];

  for (const message of messages) {
    const lead = leadSnapshot(message.conversation.lead);
    const isInbound = message.role === "USER";
    items.push({
      id: `message:${message.id}`,
      kind: isInbound ? "message" : "reply",
      severity: "info",
      title: isInbound
        ? `Message received from ${leadLabel(lead)}`
        : `Bot reply saved for ${leadLabel(lead)}`,
      description: previewText(message.content, 180),
      timestamp: message.createdAt.toISOString(),
      lead,
      href: `/dashboard/conversations/${message.conversation.id}`,
      source: isInbound ? "WhatsApp inbound" : "Assistant message",
    });
  }

  for (const job of jobs) {
    const lead = leadMap.get(job.leadId || "") || emptyLead();
    const jobState = describeJob(job.type, job.status, lead);
    items.push({
      id: `job:${job.id}:${job.status}`,
      kind: jobState.severity === "error" ? "error" : "job",
      severity: jobState.severity,
      title: jobState.title,
      description:
        job.lastError ||
        `Job ${job.type} is ${job.status.toLowerCase()} after ${job.attempts} attempt(s).`,
      timestamp:
        job.status === "PENDING" ? job.createdAt.toISOString() : job.updatedAt.toISOString(),
      lead,
      href: lead.id ? `/dashboard/leads/${lead.id}` : null,
      source: "Automation queue",
    });
  }

  for (const trace of traces) {
    const lead = leadSnapshot(trace.lead);
    const traceState = describeTrace(trace.status, trace.agentId, lead);
    items.push({
      id: `trace:${trace.id}:${trace.status}`,
      kind: traceState.severity === "error" ? "error" : "agent",
      severity: traceState.severity,
      title: traceState.title,
      description:
        trace.errorMessage ||
        [
          trace.provider && trace.model
            ? `${trace.provider} / ${trace.model}`
            : null,
          trace.triggerSource ? `trigger: ${trace.triggerSource}` : null,
          trace.usedTechnicalFallback ? "technical fallback used" : null,
          trace.usedDirectAiFallback ? "direct AI fallback used" : null,
        ]
          .filter(Boolean)
          .join(" | ") ||
        null,
      timestamp: trace.updatedAt.toISOString(),
      lead,
      href: `/dashboard/ai-traces/${trace.id}`,
      source: "Agent trace",
    });

    const executedTools = asToolRecords(trace.executedTools);
    executedTools.forEach((tool, index) => {
      const toolState = describeTool(tool, lead);
      items.push({
        id: `tool:${trace.id}:${index}:${tool.name}`,
        kind: toolState.severity === "error" ? "error" : "tool",
        severity: toolState.severity,
        title: toolState.title,
        description: toolState.description,
        timestamp: readToolTimestamp(tool) || trace.updatedAt.toISOString(),
        lead,
        href: `/dashboard/ai-traces/${trace.id}`,
        source: `${trace.agentId} tool`,
      });
    });
  }

  for (const outbound of outboundMessages) {
    const lead = leadMap.get(outbound.leadId) || emptyLead();
    const failed = outbound.status === "FAILED";
    items.push({
      id: `outbound:${outbound.id}:${outbound.status}`,
      kind: failed ? "error" : "reply",
      severity: failed ? "error" : outbound.status === "SENT" ? "success" : "info",
      title: failed
        ? `WhatsApp reply failed for ${leadLabel(lead)}`
        : `WhatsApp reply ${outbound.status.toLowerCase()} for ${leadLabel(lead)}`,
      description: outbound.failedReason || previewText(outbound.content, 180),
      timestamp: outbound.updatedAt.toISOString(),
      lead,
      href: outbound.conversationId
        ? `/dashboard/conversations/${outbound.conversationId}`
        : lead.id
          ? `/dashboard/leads/${lead.id}`
          : null,
      source: "WhatsApp delivery",
    });
  }

  const sorted = items
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
    .slice(0, limit);

  return NextResponse.json(
    {
      items: sorted,
      generatedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

function leadSnapshot(lead: {
  id: string | null;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string | null;
} | null): LeadSnapshot {
  return {
    id: lead?.id || null,
    name: lead?.name || null,
    whatsappName: lead?.whatsappName || null,
    whatsappPhone: lead?.whatsappPhone || null,
  };
}

function emptyLead(): LeadSnapshot {
  return {
    id: null,
    name: null,
    whatsappName: null,
    whatsappPhone: null,
  };
}

function leadLabel(lead: LeadSnapshot) {
  return lead.name || lead.whatsappName || lead.whatsappPhone || "unknown lead";
}

function describeJob(
  type: string,
  status: string,
  lead: LeadSnapshot
): Pick<DashboardActivityItem, "severity" | "title"> {
  const label = leadLabel(lead);
  const task =
    type === "PROCESS_INBOUND_MESSAGE"
      ? "AI call"
      : type
          .toLowerCase()
          .split("_")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ");

  if (status === "PENDING") {
    return { severity: "info", title: `${task} triggered for ${label}` };
  }
  if (status === "LEASED") {
    return { severity: "running", title: `${task} running for ${label}` };
  }
  if (status === "SUCCEEDED") {
    return { severity: "success", title: `${task} completed for ${label}` };
  }
  return { severity: "error", title: `${task} errored for ${label}` };
}

function describeTrace(
  status: string,
  agentId: string,
  lead: LeadSnapshot
): Pick<DashboardActivityItem, "severity" | "title"> {
  const label = leadLabel(lead);
  if (status === "QUEUED") {
    return { severity: "info", title: `${agentId} queued for ${label}` };
  }
  if (status === "RUNNING") {
    return { severity: "running", title: `${agentId} is working for ${label}` };
  }
  if (status === "SUCCEEDED") {
    return { severity: "success", title: `${agentId} completed for ${label}` };
  }
  return { severity: "error", title: `${agentId} failed for ${label}` };
}

function describeTool(tool: AgentToolExecutionRecord, lead: LeadSnapshot) {
  const result = asRecord(tool.result);
  const hasFailure =
    result?.success === false ||
    result?.accepted === false ||
    typeof result?.error === "string";
  const label = leadLabel(lead);
  const toolLabel = toolDisplayName(tool.name);
  const error = typeof result?.error === "string" ? result.error : null;

  return {
    severity: hasFailure ? ("error" as const) : ("success" as const),
    title: hasFailure
      ? `Bot hit an error in ${toolLabel} for ${label}`
      : `Bot used ${toolLabel} for ${label}`,
    description:
      error ||
      toolDescription(tool.name, result) ||
      `Tool completed in ${tool.durationMs ?? "unknown"}ms.`,
  };
}

function toolDisplayName(toolName: string) {
  const labels: Record<string, string> = {
    lookupKnowledgeBase: "RAG tool",
    replyToLead: "reply tool",
    finalizeConversationTurn: "finalize tool",
    bookCustomerAppointment: "booking tool",
    requestHumanHandoff: "handoff tool",
    enrollDefaultFollowUpSequence: "follow-up sequence tool",
    listBusinessAssets: "asset lookup tool",
    inspectAvailableTemplates: "template inventory tool",
    useExistingTemplate: "approved template selection tool",
    draftNewMetaTemplate: "template drafting tool",
    submitTemplateForApproval: "Meta approval submission tool",
    recordTemplateLearning: "template learning tool",
    finalizeFollowUpPlan: "follow-up plan finalizer",
  };
  return labels[toolName] || `${toolName} tool`;
}

function toolDescription(toolName: string, result: Record<string, unknown> | null) {
  if (!result) {
    return null;
  }

  if (toolName === "lookupKnowledgeBase") {
    const matches = Array.isArray(result.matches) ? result.matches.length : null;
    return matches === null
      ? "Knowledge base lookup completed."
      : `Knowledge base lookup returned ${matches} match(es).`;
  }

  if (toolName === "replyToLead") {
    return result.message && typeof result.message === "string"
      ? previewText(result.message, 180)
      : "Reply draft accepted by the agent runtime.";
  }

  if (toolName === "bookCustomerAppointment") {
    return result.message && typeof result.message === "string"
      ? String(result.message)
      : "Booking tool completed.";
  }

  if (toolName === "finalizeConversationTurn") {
    const status = typeof result.status === "string" ? result.status : null;
    const nextAction =
      typeof result.nextAction === "string" ? result.nextAction : null;
    return [status ? `status: ${status}` : null, nextAction ? `next: ${nextAction}` : null]
      .filter(Boolean)
      .join(" | ");
  }

  if (toolName === "inspectAvailableTemplates") {
    const approvedCount =
      typeof result.approvedCount === "number" ? result.approvedCount : null;
    return approvedCount === null
      ? "Template inventory loaded."
      : `Template inventory loaded with ${approvedCount} approved template(s).`;
  }

  if (toolName === "useExistingTemplate") {
    return typeof result.fitReason === "string"
      ? result.fitReason
      : "Approved template selected for this follow-up.";
  }

  if (toolName === "draftNewMetaTemplate") {
    const template = asRecord(result.template);
    return template?.name
      ? `Draft created: ${String(template.name)}`
      : "Template draft action completed.";
  }

  if (toolName === "submitTemplateForApproval") {
    if (result.success === false && typeof result.error === "string") {
      return result.error;
    }
    return result.metaTemplateId
      ? `Submitted to Meta: ${String(result.metaTemplateId)}`
      : "Template submission action completed.";
  }

  if (toolName === "recordTemplateLearning") {
    return result.learningId
      ? `Learning saved: ${String(result.learningId)}`
      : "Template learning saved.";
  }

  if (toolName === "finalizeFollowUpPlan") {
    const plan = asRecord(result.plan);
    const mode = typeof plan?.mode === "string" ? plan.mode : null;
    const reason = typeof plan?.reason === "string" ? plan.reason : null;
    return [mode ? `mode: ${mode}` : null, reason].filter(Boolean).join(" | ");
  }

  return result.message && typeof result.message === "string"
    ? String(result.message)
    : null;
}

function asToolRecords(value: unknown): AgentToolExecutionRecord[] {
  return Array.isArray(value)
    ? value
        .map((entry) => asRecord(entry))
        .filter((entry): entry is Record<string, unknown> => Boolean(entry))
        .map((entry) => ({
          name: typeof entry.name === "string" ? entry.name : "unknown",
          arguments: asRecord(entry.arguments) || {},
          result: entry.result,
          executedAt:
            typeof entry.executedAt === "string" ? entry.executedAt : undefined,
          durationMs:
            typeof entry.durationMs === "number" ? entry.durationMs : undefined,
        }))
    : [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readToolTimestamp(tool: AgentToolExecutionRecord) {
  if (!tool.executedAt) {
    return null;
  }
  const timestamp = Date.parse(tool.executedAt);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

function previewText(value: string, maxLength: number) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 3))}...`;
}
