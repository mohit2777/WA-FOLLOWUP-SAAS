import type { Prisma } from "@prisma/client";

import { recordLeadTimelineEvent, refreshLeadMemory } from "@/lib/automation/memory";
import { createCalendarClient } from "@/lib/calendar";
import type { CalendarProvider } from "@/lib/calendar";
import { assignConsultantToLead } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import {
  cancelDeterministicRoutingJobsForLead,
  evaluateAndApplyLeadRouting,
} from "@/lib/services/lead-routing";
import { syncLeadToCrm } from "./crm-sync";

const logger = createLogger({ component: "booking" });

export const OPERATIONAL_BOOKING_STATUSES = [
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
  "NO_SHOW",
] as const;

export type OperationalBookingStatus =
  (typeof OPERATIONAL_BOOKING_STATUSES)[number];

type BookingSource = "WHATSAPP" | "VAPI" | "BOLNA" | "MANUAL";

type BookingActor = {
  userId?: string | null;
  source?: string | null;
  reason?: string | null;
};

export const BOOKING_OPERATIONS_INCLUDE = {
  lead: {
    select: {
      id: true,
      name: true,
      whatsappName: true,
      whatsappPhone: true,
      email: true,
      company: true,
      status: true,
      score: true,
      assignedConsultantId: true,
    },
  },
  consultant: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      title: true,
    },
  },
} satisfies Prisma.BookingInclude;

type BookingForOperations = Prisma.BookingGetPayload<{
  include: typeof BOOKING_OPERATIONS_INCLUDE;
}>;

export class BookingOperationError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "booking_operation_failed") {
    super(message);
    this.name = "BookingOperationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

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
  source: BookingSource;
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
    timer.success({ success: false, reason: "lead_not_found" });
    return { success: false, reason: "Lead not found" };
  }

  const consultantId = await ensureBookingConsultant({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    currentConsultantId: lead.assignedConsultantId,
    actor: { source: input.source, reason: `booking_${input.source.toLowerCase()}` },
  });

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
    timer.success({ success: false, reason: "no_slots_available" });
    return {
      success: false,
      reason: "No suitable slots were available in the next 7 days",
    };
  }

  const title =
    input.title ||
    `Call with ${input.attendeeName || lead.name || lead.whatsappName || "Lead"}`;
  const description = buildCalendarDescription({
    lead: {
      name: lead.name || lead.whatsappName || "Unknown",
      phone: lead.whatsappPhone,
      company: lead.company,
    },
    notes: input.notes,
  });

  const bookingResult = calConfig
    ? await createCalendarClient(
        calConfig.provider as CalendarProvider,
        calConfig.accessToken,
        calConfig.refreshToken,
        calConfig.calendarId || undefined
      ).createBooking({
        title,
        description,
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
      metadata: buildBookingMetadata(null, {
        action: "created",
        actor: { source: input.source },
        preferredDate: input.preferredDate || null,
        preferredTimeWindow: input.preferredTimeWindow || null,
        preferredTime: input.preferredTime || null,
        calendarConfigured: Boolean(calConfig),
        calendarProvider: calConfig?.provider || "LOCAL",
        calendarSyncStatus: bookingResult?.eventId ? "SYNCED" : "LOCAL_ONLY",
        calendarSyncMessage: bookingResult?.eventId
          ? "External calendar event created."
          : "Local booking only. No external calendar event was created.",
      }),
    },
  });

  await applyConfirmedBookingEffects({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    bookingId: booking.id,
    source: input.source,
    occurredAt: booking.createdAt,
    summary: `Booking created for ${slot.start.toISOString()} via ${input.source.toLowerCase()}.`,
    details: {
      bookingId: booking.id,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      meetingLink: booking.meetingLink,
      source: input.source,
      attendeeEmail: input.attendeeEmail || lead.email || null,
      calendarEventId: booking.calendarEventId,
      calendarProvider: calConfig?.provider || "LOCAL",
      consultantId,
    },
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

export async function updateBookingOperationalStatus(input: {
  workspaceId: string;
  bookingId: string;
  status: OperationalBookingStatus;
  notes?: string | null;
  actor?: BookingActor;
}) {
  assertOperationalStatus(input.status);
  const booking = await loadBookingForOperations(input.workspaceId, input.bookingId);
  const previousStatus = booking.status as OperationalBookingStatus;
  const now = new Date();
  const actor = normalizeActor(input.actor);

  const consultantId =
    input.status === "CONFIRMED"
      ? await ensureBookingConsultant({
          workspaceId: input.workspaceId,
          leadId: booking.leadId,
          currentConsultantId:
            booking.consultantId || booking.lead.assignedConsultantId,
          actor: { ...actor, reason: "booking_status_confirmed" },
        })
      : booking.consultantId;

  const calendarSync =
    input.status === "CANCELLED"
      ? await cancelExternalCalendarEventIfPossible(booking)
      : null;

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: input.status,
      consultantId,
      notes: normalizeOptionalText(input.notes) ?? booking.notes,
      metadata: buildBookingMetadata(booking.metadata, {
        action: `status_${input.status.toLowerCase()}`,
        actor,
        previousStatus,
        nextStatus: input.status,
        calendarSyncStatus: calendarSync?.status,
        calendarSyncMessage: calendarSync?.message,
      }),
    },
    include: BOOKING_OPERATIONS_INCLUDE,
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: updated.leadId,
    type: "BOOKING_UPDATED",
    source: actor.source,
    summary: `Booking status changed from ${previousStatus.toLowerCase()} to ${input.status.toLowerCase()}.`,
    bookingId: updated.id,
    occurredAt: now,
    details: {
      bookingId: updated.id,
      previousStatus,
      nextStatus: input.status,
      userId: actor.userId,
      note: normalizeOptionalText(input.notes),
      calendarSync,
    },
  });

  await applyBookingStatusSideEffects({
    workspaceId: input.workspaceId,
    leadId: updated.leadId,
    bookingId: updated.id,
    status: input.status,
    source: actor.source,
    occurredAt: now,
  });

  return formatBookingForOperations(updated);
}

export async function rescheduleBooking(input: {
  workspaceId: string;
  bookingId: string;
  startTime: string;
  endTime?: string | null;
  notes?: string | null;
  actor?: BookingActor;
}) {
  const booking = await loadBookingForOperations(input.workspaceId, input.bookingId);
  const startTime = parseOperationDate(input.startTime, "startTime");
  const endTime = input.endTime
    ? parseOperationDate(input.endTime, "endTime")
    : new Date(startTime.getTime() + 30 * 60 * 1000);
  const actor = normalizeActor(input.actor);

  if (startTime.getTime() <= Date.now()) {
    throw new BookingOperationError(
      "Booking start time must be in the future.",
      400,
      "booking_start_time_in_past"
    );
  }
  if (endTime.getTime() <= startTime.getTime()) {
    throw new BookingOperationError(
      "Booking end time must be after start time.",
      400,
      "booking_end_time_invalid"
    );
  }

  const conflictingBooking = await prisma.booking.findFirst({
    where: {
      workspaceId: input.workspaceId,
      leadId: booking.leadId,
      id: { not: booking.id },
      status: "CONFIRMED",
      startTime: { gte: new Date() },
    },
    select: { id: true, startTime: true },
  });
  if (conflictingBooking) {
    throw new BookingOperationError(
      "This lead already has another future confirmed booking.",
      409,
      "lead_already_has_future_booking"
    );
  }

  const consultantId = await ensureBookingConsultant({
    workspaceId: input.workspaceId,
    leadId: booking.leadId,
    currentConsultantId: booking.consultantId || booking.lead.assignedConsultantId,
    actor: { ...actor, reason: "booking_rescheduled" },
  });

  const calendarSync = await createReplacementCalendarEvent({
    booking,
    startTime,
    endTime,
    notes: normalizeOptionalText(input.notes) ?? booking.notes,
  });

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      consultantId,
      startTime,
      endTime,
      status: "CONFIRMED",
      calendarEventId:
        calendarSync.newEventId !== undefined
          ? calendarSync.newEventId
          : booking.calendarEventId,
      meetingLink:
        calendarSync.meetingLink !== undefined
          ? calendarSync.meetingLink
          : booking.meetingLink,
      notes: normalizeOptionalText(input.notes) ?? booking.notes,
      metadata: buildBookingMetadata(booking.metadata, {
        action: "rescheduled",
        actor,
        previousStartTime: booking.startTime.toISOString(),
        previousEndTime: booking.endTime.toISOString(),
        nextStartTime: startTime.toISOString(),
        nextEndTime: endTime.toISOString(),
        calendarSyncStatus: calendarSync.status,
        calendarSyncMessage: calendarSync.message,
      }),
    },
    include: BOOKING_OPERATIONS_INCLUDE,
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: updated.leadId,
    type: "BOOKING_UPDATED",
    source: actor.source,
    summary: `Booking rescheduled from ${booking.startTime.toISOString()} to ${startTime.toISOString()}.`,
    bookingId: updated.id,
    occurredAt: new Date(),
    details: {
      bookingId: updated.id,
      previousStartTime: booking.startTime.toISOString(),
      previousEndTime: booking.endTime.toISOString(),
      nextStartTime: updated.startTime.toISOString(),
      nextEndTime: updated.endTime.toISOString(),
      userId: actor.userId,
      note: normalizeOptionalText(input.notes),
      calendarSync,
    },
  });

  await applyConfirmedBookingEffects({
    workspaceId: input.workspaceId,
    leadId: updated.leadId,
    bookingId: updated.id,
    source: actor.source,
    occurredAt: new Date(),
    timelineType: "BOOKING_UPDATED",
    summary: "Lead remains booked after reschedule.",
    details: {
      bookingId: updated.id,
      startTime: updated.startTime.toISOString(),
      endTime: updated.endTime.toISOString(),
      calendarEventId: updated.calendarEventId,
      calendarSyncStatus: calendarSync.status,
    },
    recordBookingTimeline: false,
  });

  return formatBookingForOperations(updated);
}

export async function getBookingOperationsView(input: {
  workspaceId: string;
  bookingId: string;
}) {
  const booking = await loadBookingForOperations(
    input.workspaceId,
    input.bookingId
  );
  return formatBookingForOperations(booking);
}

export function formatBookingForOperations(booking: BookingForOperations) {
  const metadata = asRecord(booking.metadata);
  const calendarProvider =
    readString(metadata.calendarProvider) ||
    (booking.calendarEventId ? "UNKNOWN" : "LOCAL");
  const calendarSyncStatus =
    readString(metadata.calendarSyncStatus) ||
    (booking.calendarEventId ? "SYNCED" : "LOCAL_ONLY");

  return {
    id: booking.id,
    title: booking.title,
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: booking.status,
    source: booking.source,
    notes: booking.notes,
    meetingUrl: booking.meetingLink,
    meetingLink: booking.meetingLink,
    location: booking.meetingLink ? "Online meeting" : null,
    calendarEventId: booking.calendarEventId,
    calendarProvider,
    calendarConfigured: metadata.calendarConfigured === true,
    calendarSyncStatus,
    calendarSyncMessage: readString(metadata.calendarSyncMessage) || null,
    isLocalOnly: !booking.calendarEventId,
    lead: {
      id: booking.lead.id,
      name: booking.lead.name || booking.lead.whatsappName,
      phone: booking.lead.whatsappPhone,
      status: booking.lead.status,
      score: booking.lead.score,
    },
    consultant: booking.consultant,
  };
}

async function loadBookingForOperations(workspaceId: string, bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, workspaceId },
    include: BOOKING_OPERATIONS_INCLUDE,
  });

  if (!booking) {
    throw new BookingOperationError("Booking not found.", 404, "booking_not_found");
  }

  return booking;
}

async function ensureBookingConsultant(input: {
  workspaceId: string;
  leadId: string;
  currentConsultantId?: string | null;
  actor: BookingActor;
}) {
  if (input.currentConsultantId) {
    return input.currentConsultantId;
  }

  const assignment = await assignConsultantToLead({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    assignedByUserId: input.actor.userId || null,
    reason: input.actor.reason || "booking_operation",
  }).catch((error) => {
    logger.warn("booking.ensureConsultantFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      error,
    });
    return null;
  });

  return assignment?.consultant?.id || null;
}

async function applyConfirmedBookingEffects(input: {
  workspaceId: string;
  leadId: string;
  bookingId: string;
  source: string;
  occurredAt: Date;
  summary: string;
  details: Prisma.InputJsonValue;
  timelineType?: "BOOKING_CREATED" | "BOOKING_UPDATED";
  recordBookingTimeline?: boolean;
}) {
  const lead = await prisma.lead.findFirst({
    where: { id: input.leadId, workspaceId: input.workspaceId },
    select: { status: true },
  });

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: "BOOKED" },
  });

  if (input.recordBookingTimeline !== false) {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: input.timelineType || "BOOKING_CREATED",
      source: input.source,
      summary: input.summary,
      bookingId: input.bookingId,
      occurredAt: input.occurredAt,
      details: input.details,
    });
  }

  if (lead?.status !== "BOOKED") {
    await recordLeadTimelineEvent({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      type: "LEAD_STATUS_UPDATED",
      source: input.source,
      summary: "Lead status updated to booked after confirmed booking.",
      bookingId: input.bookingId,
      occurredAt: input.occurredAt,
      details: {
        previousStatus: lead?.status || null,
        status: "BOOKED",
        bookingId: input.bookingId,
      },
    });
  }

  await prisma.sequenceEnrollment.updateMany({
    where: { leadId: input.leadId, status: "ACTIVE" },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

  await cancelDeterministicRoutingJobsForLead({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    reason: "booking_confirmed",
  }).catch((error) => {
    logger.warn("booking.cancelRoutingJobsFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      bookingId: input.bookingId,
      error,
    });
  });

  syncLeadToCrm({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "booked",
  }).catch((error) =>
    logger.error("booking.crmSyncFailed", error, {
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
}

async function applyBookingStatusSideEffects(input: {
  workspaceId: string;
  leadId: string;
  bookingId: string;
  status: OperationalBookingStatus;
  source: string;
  occurredAt: Date;
}) {
  if (input.status === "CONFIRMED") {
    await applyConfirmedBookingEffects({
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      bookingId: input.bookingId,
      source: input.source,
      occurredAt: input.occurredAt,
      timelineType: "BOOKING_UPDATED",
      summary: "Booking confirmed by operator.",
      details: {
        bookingId: input.bookingId,
        status: "CONFIRMED",
      },
      recordBookingTimeline: false,
    });
    return;
  }

  const nextLeadStatus =
    input.status === "COMPLETED" ? "QUALIFIED" : "INTERESTED";
  await clearBookedLeadStatusIfNoFutureBooking({
    ...input,
    nextLeadStatus,
  });

  await evaluateAndApplyLeadRouting({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    trigger: "MANUAL_STATUS_CHANGE",
    reason: `booking_${input.status.toLowerCase()}`,
  }).catch((error) => {
    logger.warn("booking.routingAfterStatusFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      bookingId: input.bookingId,
      status: input.status,
      error,
    });
  });

  await refreshLeadMemory({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    mode: "full",
  }).catch((error) => {
    logger.warn("booking.memoryRefreshAfterStatusFailed", {
      workspaceId: input.workspaceId,
      leadId: input.leadId,
      bookingId: input.bookingId,
      status: input.status,
      error,
    });
  });
}

async function clearBookedLeadStatusIfNoFutureBooking(input: {
  workspaceId: string;
  leadId: string;
  bookingId: string;
  status: OperationalBookingStatus;
  source: string;
  occurredAt: Date;
  nextLeadStatus: "INTERESTED" | "QUALIFIED";
}) {
  const [lead, futureBooking] = await Promise.all([
    prisma.lead.findFirst({
      where: { id: input.leadId, workspaceId: input.workspaceId },
      select: { status: true },
    }),
    prisma.booking.findFirst({
      where: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        status: "CONFIRMED",
        startTime: { gte: new Date() },
      },
      select: { id: true },
    }),
  ]);

  if (lead?.status !== "BOOKED" || futureBooking) {
    return;
  }

  await prisma.lead.update({
    where: { id: input.leadId },
    data: { status: input.nextLeadStatus },
  });

  await recordLeadTimelineEvent({
    workspaceId: input.workspaceId,
    leadId: input.leadId,
    type: "LEAD_STATUS_UPDATED",
    source: input.source,
    summary: `Lead status changed from booked to ${input.nextLeadStatus.toLowerCase()} after booking ${input.status.toLowerCase()}.`,
    bookingId: input.bookingId,
    occurredAt: input.occurredAt,
    details: {
      previousStatus: "BOOKED",
      status: input.nextLeadStatus,
      bookingId: input.bookingId,
      bookingStatus: input.status,
    },
  });
}

async function cancelExternalCalendarEventIfPossible(booking: BookingForOperations) {
  if (!booking.calendarEventId) {
    return {
      status: "LOCAL_ONLY",
      message: "Local booking only. No external calendar event was cancelled.",
    };
  }

  const calConfig = await prisma.calendarConfig.findFirst({
    where: { workspaceId: booking.workspaceId, isActive: true },
  });
  if (!calConfig) {
    return {
      status: "FAILED_CONFIG_MISSING",
      message:
        "External event was not cancelled because no active calendar configuration is available.",
    };
  }

  try {
    await createCalendarClient(
      calConfig.provider as CalendarProvider,
      calConfig.accessToken,
      calConfig.refreshToken,
      calConfig.calendarId || undefined
    ).cancelBooking(booking.calendarEventId);
    return {
      status: "CANCELLED",
      message: "External calendar event cancelled.",
    };
  } catch (error) {
    logger.warn("booking.cancelExternalCalendarEventFailed", {
      workspaceId: booking.workspaceId,
      bookingId: booking.id,
      calendarEventId: booking.calendarEventId,
      error,
    });
    return {
      status: "FAILED",
      message: safeErrorMessage(error, "External calendar event cancellation failed."),
    };
  }
}

async function createReplacementCalendarEvent(input: {
  booking: BookingForOperations;
  startTime: Date;
  endTime: Date;
  notes?: string | null;
}) {
  const calConfig = await prisma.calendarConfig.findFirst({
    where: { workspaceId: input.booking.workspaceId, isActive: true },
  });

  if (!calConfig) {
    return {
      status: input.booking.calendarEventId ? "FAILED_CONFIG_MISSING" : "LOCAL_ONLY",
      message: input.booking.calendarEventId
        ? "External event was not rescheduled because active calendar configuration is missing."
        : "Local booking only. No external calendar event was created.",
      newEventId: undefined as string | null | undefined,
      meetingLink: undefined as string | null | undefined,
    };
  }

  const client = createCalendarClient(
    calConfig.provider as CalendarProvider,
    calConfig.accessToken,
    calConfig.refreshToken,
    calConfig.calendarId || undefined
  );

  try {
    const result = await client.createBooking({
      title: input.booking.title,
      description: buildCalendarDescription({
        lead: {
          name:
            input.booking.lead.name ||
            input.booking.lead.whatsappName ||
            "Unknown",
          phone: input.booking.lead.whatsappPhone,
          company: input.booking.lead.company,
        },
        notes: input.notes || undefined,
      }),
      startTime: input.startTime,
      endTime: input.endTime,
      attendeeEmail: input.booking.lead.email || undefined,
      attendeeName:
        input.booking.lead.name || input.booking.lead.whatsappName || undefined,
    });

    let cancelOldStatus = "old_event_not_present";
    if (input.booking.calendarEventId) {
      try {
        await client.cancelBooking(input.booking.calendarEventId);
        cancelOldStatus = "old_event_cancelled";
      } catch (error) {
        logger.warn("booking.cancelOldCalendarEventAfterRescheduleFailed", {
          workspaceId: input.booking.workspaceId,
          bookingId: input.booking.id,
          calendarEventId: input.booking.calendarEventId,
          error,
        });
        cancelOldStatus = "old_event_cancel_failed";
      }
    }

    return {
      status:
        cancelOldStatus === "old_event_cancel_failed"
          ? "SYNCED_WITH_OLD_EVENT_CANCEL_FAILED"
          : "SYNCED",
      message:
        cancelOldStatus === "old_event_cancel_failed"
          ? "New external calendar event created, but the old event could not be cancelled."
          : "External calendar event rescheduled.",
      newEventId: result.eventId || null,
      meetingLink: result.meetingLink || result.htmlLink || null,
    };
  } catch (error) {
    logger.warn("booking.createReplacementCalendarEventFailed", {
      workspaceId: input.booking.workspaceId,
      bookingId: input.booking.id,
      error,
    });
    return {
      status: "FAILED",
      message: safeErrorMessage(error, "External calendar event was not rescheduled."),
      newEventId: undefined as string | null | undefined,
      meetingLink: undefined as string | null | undefined,
    };
  }
}

function buildCalendarDescription(input: {
  lead: { name: string; phone: string; company?: string | null };
  notes?: string | null;
}) {
  return [
    `Lead: ${input.lead.name}`,
    `Phone: ${input.lead.phone}`,
    input.lead.company ? `Company: ${input.lead.company}` : "",
    input.notes ? `Notes: ${input.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildBookingMetadata(
  existing: unknown,
  update: Record<string, unknown>
): Prisma.InputJsonObject {
  const current = asRecord(existing);
  const history = Array.isArray(current.operationHistory)
    ? current.operationHistory.filter(isJsonRecord).slice(-9)
    : [];
  const action = compactJsonObject({
    action: update.action,
    at: new Date().toISOString(),
    actor: update.actor,
    previousStatus: update.previousStatus,
    nextStatus: update.nextStatus,
    previousStartTime: update.previousStartTime,
    previousEndTime: update.previousEndTime,
    nextStartTime: update.nextStartTime,
    nextEndTime: update.nextEndTime,
  });

  return compactJsonObject({
    ...current,
    preferredDate: update.preferredDate ?? current.preferredDate ?? null,
    preferredTimeWindow:
      update.preferredTimeWindow ?? current.preferredTimeWindow ?? null,
    preferredTime: update.preferredTime ?? current.preferredTime ?? null,
    calendarConfigured:
      update.calendarConfigured ?? current.calendarConfigured ?? false,
    calendarProvider: update.calendarProvider ?? current.calendarProvider ?? "LOCAL",
    calendarSyncStatus:
      update.calendarSyncStatus ?? current.calendarSyncStatus ?? null,
    calendarSyncMessage:
      update.calendarSyncMessage ?? current.calendarSyncMessage ?? null,
    lastOperatorAction: action,
    operationHistory: [...history, action],
  });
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

function assertOperationalStatus(status: string): asserts status is OperationalBookingStatus {
  if (!OPERATIONAL_BOOKING_STATUSES.includes(status as OperationalBookingStatus)) {
    throw new BookingOperationError(
      "Unsupported booking status.",
      400,
      "unsupported_booking_status"
    );
  }
}

function parseOperationDate(value: string, label: string) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new BookingOperationError(
      `${label} must be a valid date/time.`,
      400,
      "invalid_booking_datetime"
    );
  }
  return date;
}

function normalizeActor(actor?: BookingActor) {
  return {
    userId: actor?.userId || null,
    source: actor?.source || "DASHBOARD",
    reason: actor?.reason || null,
  };
}

function normalizeOptionalText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isJsonRecord(value: unknown): value is Prisma.InputJsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function compactJsonObject(value: Record<string, unknown>): Prisma.InputJsonObject {
  return Object.entries(value).reduce((acc, [key, entry]) => {
    if (entry !== undefined) {
      acc[key] = entry as Prisma.InputJsonValue;
    }
    return acc;
  }, {} as Record<string, Prisma.InputJsonValue>) as Prisma.InputJsonObject;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function safeErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
