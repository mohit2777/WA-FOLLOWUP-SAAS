import { NextRequest, NextResponse } from "next/server";

import { bookLeadUsingCalendar } from "@/lib/services/pipeline";
import { verifyVapiRequest } from "@/lib/vapi";

type VapiToolCall = {
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
};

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

  const workspaceId = message.call?.metadata?.workspaceId;
  const leadId = message.call?.metadata?.leadId;
  if (!workspaceId || !leadId) {
    return NextResponse.json(
      { error: "workspaceId or leadId missing from call metadata" },
      { status: 400 }
    );
  }

  const toolCalls: VapiToolCall[] = Array.isArray(message.toolCallList)
    ? message.toolCallList
    : [];

  const results = [];

  for (const toolCall of toolCalls) {
    if (toolCall.name !== "bookCustomerAppointment") {
      continue;
    }

    const args =
      (toolCall.arguments as Record<string, unknown>) ||
      (toolCall.parameters as Record<string, unknown>) ||
      {};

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

    results.push({
      name: "bookCustomerAppointment",
      toolCallId: toolCall.id,
      result: {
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
    });
  }

  return NextResponse.json({ results });
}
