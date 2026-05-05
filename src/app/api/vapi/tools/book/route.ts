import { NextRequest, NextResponse } from "next/server";

import { bookLeadUsingCalendar } from "@/lib/services/pipeline";
import { verifyVapiRequest } from "@/lib/vapi";
import { prisma } from "@/lib/db";
import {
  getVapiToolArgs,
  getVapiContextValue,
  getVapiToolCalls,
  getVapiToolName,
  vapiToolError,
  vapiToolErrorResponse,
  vapiToolResult,
  vapiToolResultsResponse,
  type VapiToolCall,
} from "@/lib/vapi-tooling";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

function getAuthHeader(req: NextRequest) {
  return req.headers.get("authorization") || req.headers.get("x-vapi-secret");
}

export async function POST(req: NextRequest) {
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

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { metadata: true },
    });
    const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
    if (!architecture.vapiVoice.allowBookingTool) {
      return NextResponse.json(
        { error: "Booking tool is disabled for this workspace." },
        { status: 403 }
      );
    }

    const bookingResult = await bookLeadUsingCalendar({
      workspaceId,
      leadId,
      attendeeName:
        typeof body.attendeeName === "string" ? body.attendeeName : undefined,
      attendeeEmail:
        typeof body.attendeeEmail === "string" ? body.attendeeEmail : undefined,
      preferredDate:
        typeof body.preferredDate === "string" ? body.preferredDate : undefined,
      preferredTimeWindow:
        typeof body.preferredTimeWindow === "string"
          ? body.preferredTimeWindow
          : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      source: "VAPI",
    });

    return NextResponse.json({
      success: bookingResult.success,
      alreadyBooked: bookingResult.alreadyBooked || false,
      booking: bookingResult.booking
        ? {
            id: bookingResult.booking.id,
            startTime: bookingResult.booking.startTime,
            endTime: bookingResult.booking.endTime,
            meetingLink: bookingResult.booking.meetingLink,
          }
        : null,
      message:
        bookingResult.success && bookingResult.booking
          ? `Booked for ${bookingResult.booking.startTime.toISOString()}${bookingResult.booking.meetingLink ? ` with link ${bookingResult.booking.meetingLink}` : ""}.`
          : bookingResult.reason || "Booking could not be completed right now.",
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
      "bookCustomerAppointment",
      "workspaceId or leadId missing from call metadata"
    );
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });
  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);
  if (!architecture.vapiVoice.allowBookingTool) {
    return vapiToolResultsResponse(
      disabledToolResults(
        toolCalls,
        "bookCustomerAppointment",
        "Booking tool is disabled for this workspace."
      )
    );
  }

  const results = [];

  for (const toolCall of toolCalls) {
    if (getVapiToolName(toolCall) !== "bookCustomerAppointment") {
      continue;
    }

    try {
      const args = getVapiToolArgs(toolCall);

      const preferredDate =
        typeof args.preferredDate === "string" ? args.preferredDate : undefined;
      const preferredTimeWindow =
        typeof args.preferredTimeWindow === "string"
          ? args.preferredTimeWindow
          : undefined;
      const attendeeName =
        typeof args.attendeeName === "string" ? args.attendeeName : undefined;
      const attendeeEmail =
        typeof args.attendeeEmail === "string" ? args.attendeeEmail : undefined;
      const notes = typeof args.notes === "string" ? args.notes : undefined;

      const bookingResult = await bookLeadUsingCalendar({
        workspaceId,
        leadId,
        attendeeName,
        attendeeEmail,
        preferredDate,
        preferredTimeWindow,
        notes,
        source: "VAPI",
      });

      const messageText = bookingResult.success && bookingResult.booking
        ? `Booked for ${bookingResult.booking.startTime.toISOString()}${bookingResult.booking.meetingLink ? ` with link ${bookingResult.booking.meetingLink}` : ""}.`
        : bookingResult.reason || "Booking could not be completed right now.";

      results.push(
        vapiToolResult(
          toolCall,
          {
            success: bookingResult.success,
            alreadyBooked: bookingResult.alreadyBooked || false,
            booking: bookingResult.booking
              ? {
                  id: bookingResult.booking.id,
                  startTime: bookingResult.booking.startTime,
                  endTime: bookingResult.booking.endTime,
                  meetingLink: bookingResult.booking.meetingLink,
                }
              : null,
            message: messageText,
          },
          "bookCustomerAppointment"
        )
      );
    } catch (error) {
      results.push(
        vapiToolError(
          toolCall,
          error instanceof Error
            ? `Booking failed: ${error.message}`
            : "Booking failed.",
          "bookCustomerAppointment"
        )
      );
    }
  }

  return vapiToolResultsResponse(results);
}

function disabledToolResults(
  input: VapiToolCall[],
  toolName: string,
  message: string
) {
  return input
    .filter((toolCall) => getVapiToolName(toolCall) === toolName)
    .map((toolCall) => vapiToolError(toolCall, message, toolName));
}
