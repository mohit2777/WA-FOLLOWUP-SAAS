import { NextRequest, NextResponse } from "next/server";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { enforceRateLimit } from "@/lib/request-security";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiToolArgs,
  getVapiContextValue,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
} from "@/lib/vapi-tooling";
import { getWorkspaceAgentArchitectureForLead } from "@/lib/voice-tool-security";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "vapi-tool:handoff",
    RATE_LIMITS.webhook
  );
  if (rateLimitResponse) return rateLimitResponse;

  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (body && body.message?.type !== "tool-calls") {
    const workspaceId = getVapiContextValue(null, [], ["workspaceId"], body);
    const leadId = getVapiContextValue(null, [], ["leadId"], body);
    if (!workspaceId || !leadId) {
      return NextResponse.json(
        { error: "workspaceId or leadId missing from request body" },
        { status: 400 }
      );
    }

    let architecture;
    try {
      architecture = await getWorkspaceAgentArchitectureForLead(
        workspaceId,
        leadId
      );
    } catch {
      return NextResponse.json(
        { error: "Lead not found in workspace." },
        { status: 404 }
      );
    }
    if (!architecture.vapiVoice.allowHumanHandoffTool) {
      return NextResponse.json(
        { error: "Human handoff tool is disabled for this workspace." },
        { status: 403 }
      );
    }

    const reason =
      typeof body.reason === "string" ? body.reason : "customer_requested_human";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const handoffReason = mapHandoffReason(reason);
    const conversation = await prisma.conversation.findFirst({
      where: {
        workspaceId,
        leadId,
        channel: "WHATSAPP",
      },
      orderBy: { updatedAt: "desc" },
    });

    if (conversation) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { isAiEnabled: false },
      });
    }

    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: "HANDOFF_REQUIRED",
      patch: {
        handoffReason,
        replyRequired: false,
        lastAiDecision: {
          source: "vapi_tool",
          tool: "requestHumanHandoff",
          reason,
          note: note || null,
        },
      },
    });

    await recordLeadTimelineEvent({
      workspaceId,
      leadId,
      type: "HANDOFF_CHANGED",
      source: "VAPI_TOOL",
      summary: note
        ? `Vapi requested human handoff: ${note}`
        : `Vapi requested human handoff (${reason}).`,
      conversationId: conversation?.id || null,
      details: {
        reason,
        handoffReason,
        note: note || null,
      },
    });

    await refreshLeadMemory({
      workspaceId,
      leadId,
      mode: "light",
    });

    return NextResponse.json({
      success: true,
      handoffReason,
      conversationId: conversation?.id || null,
      message: "Human handoff requested successfully.",
    });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const toolCalls = getVapiToolCalls(message);
  const workspaceId = getVapiContextValue(message, toolCalls, ["workspaceId"], body);
  const leadId = getVapiContextValue(message, toolCalls, ["leadId"], body);
  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      "requestHumanHandoff",
      "workspaceId or leadId missing from call metadata"
    );
  }

  let architecture;
  try {
    architecture = await getWorkspaceAgentArchitectureForLead(workspaceId, leadId);
  } catch (error) {
    return vapiToolErrorResponse(
      toolCalls,
      "requestHumanHandoff",
      error instanceof Error ? error.message : "Lead not found in workspace."
    );
  }
  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "requestHumanHandoff") {
      continue;
    }

    if (!architecture.vapiVoice.allowHumanHandoffTool) {
      results.push(
        vapiToolError(
          toolCall,
          "Human handoff tool is disabled for this workspace."
        )
      );
      continue;
    }

    try {
      const args = getVapiToolArgs(toolCall);
      const reason =
        typeof args.reason === "string" ? args.reason : "customer_requested_human";
      const note = typeof args.note === "string" ? args.note.trim() : "";
      const handoffReason = mapHandoffReason(reason);

      const conversation = await prisma.conversation.findFirst({
        where: {
          workspaceId,
          leadId,
          channel: "WHATSAPP",
        },
        orderBy: { updatedAt: "desc" },
      });

      if (conversation) {
        await prisma.conversation.update({
          where: { id: conversation.id },
          data: { isAiEnabled: false },
        });
      }

      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: "HANDOFF_REQUIRED",
        patch: {
          handoffReason,
          replyRequired: false,
          lastAiDecision: {
            source: "vapi_tool",
            tool: "requestHumanHandoff",
            reason,
            note: note || null,
          },
        },
      });

      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "HANDOFF_CHANGED",
        source: "VAPI_TOOL",
        summary: note
          ? `Vapi requested human handoff: ${note}`
          : `Vapi requested human handoff (${reason}).`,
        conversationId: conversation?.id || null,
        details: {
          reason,
          handoffReason,
          note: note || null,
        },
      });

      await refreshLeadMemory({
        workspaceId,
        leadId,
        mode: "light",
      });

      results.push(
        vapiToolResult(
          toolCall,
          {
            success: true,
            handoffReason,
            conversationId: conversation?.id || null,
            message: "Human handoff requested successfully.",
          }
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Human handoff failed: ${error.message}`
            : "Human handoff failed."
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}

function mapHandoffReason(reason: string) {
  switch (reason) {
    case "low_confidence":
      return "LOW_CONFIDENCE";
    case "compliance_risk":
      return "COMPLIANCE_RISK";
    case "high_value_lead":
      return "HIGH_VALUE_LEAD";
    case "customer_requested_human":
      return "CUSTOMER_REQUESTED_HUMAN";
    default:
      return "LOW_CONFIDENCE";
  }
}
