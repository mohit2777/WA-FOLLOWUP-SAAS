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

const ALLOWED_LEAD_STATUSES = new Set([
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "BOOKED",
  "CONVERTED",
  "LOST",
]);

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceRateLimit(
    req,
    "vapi-tool:lead-status",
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
    if (!architecture.vapiVoice.allowLeadStatusTool) {
      return NextResponse.json(
        { error: "Lead status tool is disabled for this workspace." },
        { status: 403 }
      );
    }

    const requestedStatus =
      typeof body.status === "string" ? body.status.toUpperCase() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const confidence =
      typeof body.confidence === "number" ? body.confidence : undefined;

    if (!ALLOWED_LEAD_STATUSES.has(requestedStatus)) {
      return NextResponse.json(
        { error: `Unsupported lead status: ${requestedStatus || "missing"}.` },
        { status: 400 }
      );
    }

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: requestedStatus as
          | "NEW"
          | "QUALIFYING"
          | "QUALIFIED"
          | "INTERESTED"
          | "NOT_INTERESTED"
          | "BOOKED"
          | "CONVERTED"
          | "LOST",
      },
    });

    await touchLeadAutomationState({
      workspaceId,
      leadId,
      status: mapLeadStatusToAutomationStatus(requestedStatus),
      patch: {
        lastAiConfidence: confidence,
        lastAiDecision: {
          source: "vapi_tool",
          tool: "updateLeadStatus",
          status: requestedStatus,
          note: note || null,
          confidence: confidence ?? null,
        },
      },
    });

    await recordLeadTimelineEvent({
      workspaceId,
      leadId,
      type: "LEAD_STATUS_UPDATED",
      source: "VAPI_TOOL",
      summary: note
        ? `Lead status updated to ${requestedStatus.toLowerCase()}: ${note}`
        : `Lead status updated to ${requestedStatus.toLowerCase()} from Vapi tool.`,
      details: {
        status: requestedStatus,
        note: note || null,
        confidence: confidence ?? null,
      },
    });

    await refreshLeadMemory({
      workspaceId,
      leadId,
      mode: "light",
    });

    return NextResponse.json({
      success: true,
      status: requestedStatus,
      message: "Lead status updated successfully.",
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
      "updateLeadStatus",
      "workspaceId or leadId missing from call metadata"
    );
  }

  let architecture;
  try {
    architecture = await getWorkspaceAgentArchitectureForLead(workspaceId, leadId);
  } catch (error) {
    return vapiToolErrorResponse(
      toolCalls,
      "updateLeadStatus",
      error instanceof Error ? error.message : "Lead not found in workspace."
    );
  }
  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "updateLeadStatus") {
      continue;
    }

    if (!architecture.vapiVoice.allowLeadStatusTool) {
      results.push(
        vapiToolError(
          toolCall,
          "Lead status tool is disabled for this workspace."
        )
      );
      continue;
    }

    try {
      const args = getVapiToolArgs(toolCall);
      const requestedStatus =
        typeof args.status === "string" ? args.status.toUpperCase() : "";
      const note = typeof args.note === "string" ? args.note.trim() : "";
      const confidence =
        typeof args.confidence === "number" ? args.confidence : undefined;

      if (!ALLOWED_LEAD_STATUSES.has(requestedStatus)) {
        results.push(
          vapiToolError(
            toolCall,
            `Unsupported lead status: ${requestedStatus || "missing"}.`
          )
        );
        continue;
      }

      await prisma.lead.update({
        where: { id: leadId },
        data: {
          status: requestedStatus as
            | "NEW"
            | "QUALIFYING"
            | "QUALIFIED"
            | "INTERESTED"
            | "NOT_INTERESTED"
            | "BOOKED"
            | "CONVERTED"
            | "LOST",
        },
      });

      await touchLeadAutomationState({
        workspaceId,
        leadId,
        status: mapLeadStatusToAutomationStatus(requestedStatus),
        patch: {
          lastAiConfidence: confidence,
          lastAiDecision: {
            source: "vapi_tool",
            tool: "updateLeadStatus",
            status: requestedStatus,
            note: note || null,
            confidence: confidence ?? null,
          },
        },
      });

      await recordLeadTimelineEvent({
        workspaceId,
        leadId,
        type: "LEAD_STATUS_UPDATED",
        source: "VAPI_TOOL",
        summary: note
          ? `Lead status updated to ${requestedStatus.toLowerCase()}: ${note}`
          : `Lead status updated to ${requestedStatus.toLowerCase()} from Vapi tool.`,
        details: {
          status: requestedStatus,
          note: note || null,
          confidence: confidence ?? null,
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
            status: requestedStatus,
            message: "Lead status updated successfully.",
          }
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Lead status update failed: ${error.message}`
            : "Lead status update failed."
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}

function mapLeadStatusToAutomationStatus(status: string) {
  switch (status) {
    case "BOOKED":
    case "CONVERTED":
      return "COMPLETED";
    case "NOT_INTERESTED":
    case "LOST":
      return "STOPPED";
    default:
      return "ACTIVE";
  }
}
