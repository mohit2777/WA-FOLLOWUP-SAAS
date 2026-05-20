/**
 * Booking Service — handles calendar booking for leads.
 * Extracted from pipeline.ts for module separation.
 */

import { prisma } from "@/lib/db";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { createOutboundMessageRecord } from "@/lib/automation/outbound";
import { touchLeadAutomationState } from "@/lib/automation/jobs";
import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { assignConsultantToLead } from "@/lib/consultants";
import { createLogger } from "@/lib/logging";
import { cancelDeterministicRoutingJobsForLead } from "@/lib/services/lead-routing";
import { syncLeadToCrm } from "./crm-sync";

const logger = createLogger({ component: "booking" });

export function formatBookingReply(
  bookingResult: Record<string, any>,
  contactName?: string
) {
  const firstName =
    typeof contactName === "string" && contactName.trim()
      ? ` ${contactName.trim().split(/\s+/)[0]}`
      : "";
  const booking =
    bookingResult.booking && typeof bookingResult.booking === "object"
      ? (bookingResult.booking as Record<string, any>)
      : null;
  const startTime = booking?.startTime ? new Date(booking.startTime) : null;
  const when =
    startTime && !Number.isNaN(startTime.getTime())
      ? ` for ${startTime.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })} at ${startTime.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      : "";

  return `Done${firstName} - your call is booked${when}. Our team will get in touch with the details shortly.`;
}

export function inferPreferredTimeWindow(text: string) {
  if (/\bmorning\b|9\s*(?:-|to)\s*12/i.test(text)) {
    return "morning";
  }
  if (/\bafternoon\b|1\s*(?:-|to)\s*4/i.test(text)) {
    return "afternoon";
  }
  if (/\bevening\b|6\s*(?:-|to)\s*8/i.test(text)) {
    return "evening";
  }

  return "anytime";
}

export function extractPreferredDate(text: string) {
  const isoMatch = text.match(/\b(20\d{2}-[01]\d-[0-3]\d)\b/);
  return isoMatch?.[1] || "";
}

export function extractPreferredTime(text: string) {
  const match = text.match(
    /\b([01]?\d|2[0-3])(?:[:.,\s]([0-5]\d))?\s*(am|pm)?\b/i
  );
  if (!match) {
    return "";
  }

  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridian = match[3]?.toLowerCase();
  if (meridian === "pm" && hour < 12) {
    hour += 12;
  }
  if (meridian === "am" && hour === 12) {
    hour = 0;
  }

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return "";
  }

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export async function bookLeadUsingCalendar(input: {
  workspaceId: string;
  leadId: string;
  attendeeName?: string;
  attendeeEmail?: string;
  preferredDate?: string;
  preferredTimeWindow?: string;
  preferredTime?: string;
  notes?: string;
  title?: string;
  source: "WHATSAPP" | "VAPI" | "BOLNA" | "MANUAL";
}) {
  const timer = logger.startTimer("bookLeadUsingCalendar", {
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    source: input.source,
    preferredDate: input.preferredDate || null,
    preferredTimeWindow: input.preferredTimeWindow || null,
    preferredTime: input.preferredTime || null,
  });
  const [lead, calConfig, existingBooking] = await Promise.all([
    prisma.lead.findFirst({
      where: { id: input.leadId, workspaceId: input.workspaceId },
      select: {
        id: true,
        name: true,
        whatsappName: true,
        whatsappPhone: true,
        email: true,
        company: true,
        assignedConsultantId: true,
      },
    }),
    prisma.calendarConfig.findFirst({
      where: { workspaceId: input.workspaceId, isActive: true },
    }),
    prisma.booking.findFirst({
      where: {
        leadId: input.leadId,
        workspaceId: input.workspaceId,
        startTime: { gte: new Date() },
        status: "CONFIRMED",
      },
      orderBy: { startTime: "asc" },
    }),
  ]);

  if (existingBooking) {
    timer.success({
      success: true,
      alreadyBooked: true,
      bookingId: existingBooking.id,
    });
    return {
      success: true,
      booking: existingBooking,
      alreadyBooked: true,
    };
  }

  if (!lead) {
    timer.success({
      success: false,
      reason: "lead_not_found",
    });
    return {
      success: false,
      reason: "Lead not found",
    };
  }

  let consultantId = lead.assignedConsultantId;
  if (!consultantId) {
    const assignment = await assignConsultantToLead({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      reason: `booking_${input.source.toLowerCase()}`,
    }).catch((error) => {
      logger.warn("bookLeadUsingCalendar.consultantAssignmentFailed", {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        source: input.source,
        error,
      });
      return null;
    });
    consultantId = assignment?.consultant?.id || null;
  }

  const slot = calConfig
    ? await findBestBookingSlot(
        createCalendarClient(
          calConfig.provider as CalendarProvider,
          calConfig.accessToken,
          calConfig.refreshToken,
          calConfig.calendarId || undefined
        ),
        {
          preferredDate: input.preferredDate,
          preferredTimeWindow: input.preferredTimeWindow,
          preferredTime: input.preferredTime,
        }
      )
    : findLocalFallbackBookingSlot({
        preferredDate: input.preferredDate,
        preferredTimeWindow: input.preferredTimeWindow,
        preferredTime: input.preferredTime,
      });

  if (!slot) {
    timer.success({
      success: false,
      reason: "no_slots_available",
    });
    return {
      success: false,
      reason: "No suitable slots were available in the next 7 days",
    };
  }

  const title = input.title || `Call with ${input.attendeeName || lead.name || lead.whatsappName || "Lead"}`;
  const descriptionLines = [
    `Lead: ${lead.name || lead.whatsappName || "Unknown"}`,
    `Phone: ${lead.whatsappPhone}`,
    lead.company ? `Company: ${lead.company}` : "",
    input.notes ? `Notes: ${input.notes}` : "",
  ].filter(Boolean);

  const bookingResult = calConfig
    ? await createCalendarClient(
        calConfig.provider as CalendarProvider,
        calConfig.accessToken,
        calConfig.refreshToken,
        calConfig.calendarId || undefined
      ).createBooking({
        title,
        description: descriptionLines.join("\n"),
        startTime: slot.start,
        endTime: slot.end,
        attendeeEmail: input.attendeeEmail || lead.email || undefined,
        attendeeName:
          input.attendeeName || lead.name || lead.whatsappName || undefined,
      })
    : null;

  const booking = await prisma.booking.create({
    data: {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      consultantId,
      calendarEventId: bookingResult?.eventId || null,
      title,
      startTime: slot.start,
      endTime: slot.end,
      meetingLink: bookingResult?.meetingLink || bookingResult?.htmlLink || null,
      notes: input.notes || null,
      source: input.source,
      metadata: {
        preferredDate: input.preferredDate || null,
        preferredTimeWindow: input.preferredTimeWindow || null,
        preferredTime: input.preferredTime || null,
        calendarConfigured: Boolean(calConfig),
        calendarProvider: calConfig?.provider || "LOCAL",
      },
    },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: "BOOKED" },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "BOOKING_CREATED",
    source: input.source,
    summary: `Booking created for ${slot.start.toISOString()} via ${input.source.toLowerCase()}.`,
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      bookingId: booking.id,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      meetingLink: booking.meetingLink,
      source: input.source,
      attendeeEmail: input.attendeeEmail || lead.email || null,
    },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: input.source,
    summary: "Lead status updated to booked after successful booking creation.",
    bookingId: booking.id,
    occurredAt: booking.createdAt,
    details: {
      status: "BOOKED",
      bookingId: booking.id,
    },
  });

  await prisma.sequenceEnrollment.updateMany({
    where: {
      leadId: input.leadId,
      status: "ACTIVE",
    },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  await cancelDeterministicRoutingJobsForLead({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    reason: "booking_created",
  }).catch((error) => {
    logger.warn("bookLeadUsingCalendar.cancelRoutingJobsFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      bookingId: booking.id,
      error,
    });
  });

  syncLeadToCrm({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "booked",
  }).catch((error) =>
    logger.error("bookLeadUsingCalendar.crmSyncFailed", error, {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      trigger: "booked",
    })
  );

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "full",
  });

  timer.success({
    success: true,
    alreadyBooked: false,
    bookingId: booking.id,
    startTime: booking.startTime,
  });
  return {
    success: true,
    booking,
    alreadyBooked: false,
  };
}

async function findBestBookingSlot(
  calClient: ReturnType<typeof createCalendarClient>,
  options: {
    preferredDate?: string;
    preferredTimeWindow?: string;
    preferredTime?: string;
  }
) {
  const requestedDate = parsePreferredDate(options.preferredDate);
  const requestedTime = parsePreferredTime(options.preferredTime);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = requestedDate ? new Date(requestedDate) : new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + offset);

    const slots = await calClient.getAvailableSlots(day, 30);
    const matchingSlot =
      (requestedTime
        ? slots.find((slot) => matchesPreferredTime(slot.start, requestedTime))
        : null) ||
      slots.find((slot) =>
        matchesTimeWindow(slot.start, options.preferredTimeWindow)
      );

    if (matchingSlot) {
      return matchingSlot;
    }

    if (requestedDate) {
      break;
    }
  }

  return null;
}

function findLocalFallbackBookingSlot(options: {
  preferredDate?: string;
  preferredTimeWindow?: string;
  preferredTime?: string;
}) {
  const requestedDate = parsePreferredDate(options.preferredDate);
  const requestedTime = parsePreferredTime(options.preferredTime);
  const day = requestedDate || new Date();
  day.setSeconds(0, 0);

  if (requestedTime) {
    day.setHours(requestedTime.hour, requestedTime.minute, 0, 0);
    if (day.getTime() <= Date.now()) {
      day.setDate(day.getDate() + 1);
    }
    return {
      start: new Date(day),
      end: new Date(day.getTime() + 30 * 60 * 1000),
    };
  }

  const hour =
    options.preferredTimeWindow === "afternoon"
      ? 14
      : options.preferredTimeWindow === "evening"
        ? 18
        : 10;
  day.setHours(hour, 0, 0, 0);
  if (day.getTime() <= Date.now()) {
    day.setDate(day.getDate() + 1);
  }

  return {
    start: new Date(day),
    end: new Date(day.getTime() + 30 * 60 * 1000),
  };
}

function parsePreferredDate(preferredDate?: string) {
  if (!preferredDate?.trim()) {
    return null;
  }

  const parsed = new Date(preferredDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function parsePreferredTime(preferredTime?: string) {
  if (!preferredTime?.trim()) {
    return null;
  }

  const match = preferredTime
    .trim()
    .match(/\b([01]?\d|2[0-3])(?:[:.,\s]?([0-5]\d))?\s*(am|pm)?\b/i);
  if (!match) {
    return null;
  }

  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridian = match[3]?.toLowerCase();
  if (meridian === "pm" && hour < 12) {
    hour += 12;
  }
  if (meridian === "am" && hour === 12) {
    hour = 0;
  }

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return null;
  }

  return { hour, minute };
}

function matchesPreferredTime(
  date: Date,
  preferredTime: { hour: number; minute: number }
) {
  return (
    date.getHours() === preferredTime.hour &&
    date.getMinutes() === preferredTime.minute
  );
}

function matchesTimeWindow(date: Date, preferredTimeWindow?: string) {
  if (!preferredTimeWindow || preferredTimeWindow === "anytime") {
    return true;
  }

  const hour = date.getHours();

  switch (preferredTimeWindow) {
    case "morning":
      return hour >= 9 && hour < 12;
    case "afternoon":
      return hour >= 12 && hour < 17;
    case "evening":
      return hour >= 17 && hour < 21;
    default:
      return true;
  }
}

function formatBookingConfirmation(startTime: Date, meetingLink?: string | null) {
  return `Great! I've booked a call for you on ${startTime.toLocaleDateString()} at ${startTime.toLocaleTimeString()}.${meetingLink ? ` Meeting link: ${meetingLink}` : ""}`;
}

