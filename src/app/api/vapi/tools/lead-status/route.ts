import { NextRequest, NextResponse } from "next/server";

import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { prisma } from "@/lib/db";
import { verifyVapiRequest } from "@/lib/vapi";
import {
  getVapiToolArgs,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
} from "@/lib/vapi-tooling";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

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
  const expectedSecret = process.env.VAPI_SERVER_SECRET;
  const body = await req.json();

  if (!verifyVapiRequest(getAuthHeader(req), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const message = body?.message;
  if (message?.type !== "tool-calls") {
    return NextResponse.json({ error: "Unsupported message type" }, { status: 400 });
  }

  const toolCalls = getVapiToolCalls(message);
  const workspaceId = message.call?.metadata?.workspaceId;
  const leadId = message.call?.metadata?.leadId;
  if (!workspaceId || !leadId) {
    return vapiToolErrorResponse(
      toolCalls,
      "updateLeadStatus",
      "workspaceId or leadId missing from call metadata"
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "updateLeadStatus") {
      continue;
    }

    if (!architecture.vapiVoice.allowLeadStatusTool) {
      results.push(
        vapiToolError(
          toolCall,
          "Lead status tool is disabled for this workspace.",
          "updateLeadStatus"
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
            `Unsupported lead status: ${requestedStatus || "missing"}.`,
            "updateLeadStatus"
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
          },
          "updateLeadStatus"
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Lead status update failed: ${error.message}`
            : "Lead status update failed.",
          "updateLeadStatus"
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
