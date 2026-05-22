import { NextRequest } from "next/server";

import { bookLeadUsingCalendar } from "@/lib/services/pipeline";
import { handleVapiToolRequest } from "@/lib/services/vapi-tool-handler";
import { getWorkspaceAgentArchitectureForLead } from "@/lib/voice-tool-security";

type BookingPayload = {
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  notes?: string;
};

function readBookingPayload(input: Record<string, any>): BookingPayload {
  return {
    attendeeName:
      typeof input.attendeeName === "string" ? input.attendeeName : undefined,
    attendeeEmail:
      typeof input.attendeeEmail === "string" ? input.attendeeEmail : undefined,
    preferredDate:
      typeof input.preferredDate === "string" ? input.preferredDate : undefined,
    preferredTimeWindow:
      typeof input.preferredTimeWindow === "string"
        ? input.preferredTimeWindow
        : undefined,
    notes: typeof input.notes === "string" ? input.notes : undefined,
  };
}

async function bookLead(input: {
  workspaceId: string;
  leadId: string;
  payload: BookingPayload;
}) {
  const bookingResult = await bookLeadUsingCalendar({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    ...input.payload,
    source: "VAPI",
  });

  const messageText =
    bookingResult.success && bookingResult.booking
      ? `Booked for ${bookingResult.booking.startTime.toISOString()}${
          bookingResult.booking.meetingLink
            ? ` with link ${bookingResult.booking.meetingLink}`
            : ""
        }.`
      : bookingResult.reason || "Booking could not be completed right now.";

  return {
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
  };
}

export async function POST(req: NextRequest) {
  return handleVapiToolRequest(req, {
    rateLimitKey: "vapi-tool:book",
    toolName: "bookCustomerAppointment",
    disabledMessage: "Booking tool is disabled for this workspace.",
    prepareContext: ({ workspaceId, leadId }) =>
      getWorkspaceAgentArchitectureForLead(workspaceId, leadId),
    contextErrorMessage: (error, mode) =>
      mode === "direct"
        ? "Lead not found in workspace."
        : error instanceof Error
          ? error.message
          : "Lead not found in workspace.",
    isToolEnabled: (architecture) => architecture.vapiVoice.allowBookingTool,
    handleDirectBody: ({ body, workspaceId, leadId }) =>
      bookLead({
        workspaceId,
        leadId,
        payload: readBookingPayload(body),
      }),
    handleToolCall: ({ args, workspaceId, leadId }) =>
      bookLead({
        workspaceId,
        leadId,
        payload: readBookingPayload(args),
      }),
    toolErrorPrefix: "Booking failed",
  });
}
