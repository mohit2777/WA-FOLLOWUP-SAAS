import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";
import {
  BOOKING_OPERATIONS_INCLUDE,
  BookingOperationError,
  bookLeadUsingCalendar,
  formatBookingForOperations,
  getBookingOperationsView,
} from "@/lib/services/booking";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const access = await resolveBookingAccess();
  if (access.error) return access.error;

  const filter = req.nextUrl.searchParams.get("filter") || "upcoming";
  const now = new Date();
  const timeFilter =
    filter === "past"
      ? { startTime: { lt: now } }
      : filter === "all"
        ? {}
        : { startTime: { gte: now } };

  const bookings = await prisma.booking.findMany({
    where: {
      workspaceId: access.workspaceId,
      ...timeFilter,
    },
    orderBy: {
      startTime: filter === "past" ? "desc" : "asc",
    },
    take: filter === "all" ? 100 : 50,
    include: BOOKING_OPERATIONS_INCLUDE,
  });

  return NextResponse.json({
    bookings: bookings.map(formatBookingForOperations),
  });
}

export async function POST(req: NextRequest) {
  const access = await resolveBookingAccess();
  if (access.error) return access.error;

  try {
    const body = await req.json();
    const leadId = readRequiredString(body.leadId, "leadId");
    const preferredDate = readRequiredString(body.preferredDate, "preferredDate");
    const preferredTime = readRequiredString(body.preferredTime, "preferredTime");

    const result = await bookLeadUsingCalendar({
      workspaceId: access.workspaceId,
      leadId,
      attendeeName: readOptionalString(body.attendeeName),
      attendeeEmail: readOptionalString(body.attendeeEmail),
      preferredDate,
      preferredTime,
      preferredTimeWindow: readOptionalString(body.preferredTimeWindow) || "anytime",
      title: readOptionalString(body.title) || undefined,
      notes: readOptionalString(body.notes) || undefined,
      source: "MANUAL",
    });

    if (!result.success || !result.booking?.id) {
      return NextResponse.json(
        { error: result.reason || "Booking could not be created." },
        { status: 400 }
      );
    }

    await createAuditLog({
      workspaceId: access.workspaceId,
      userId: access.userId,
      action: "booking.create",
      resource: "booking",
      resourceId: result.booking.id,
      details: JSON.stringify({
        leadId,
        source: "MANUAL",
        alreadyBooked: Boolean(result.alreadyBooked),
      }),
    });

    const booking = await getBookingOperationsView({
      workspaceId: access.workspaceId,
      bookingId: result.booking.id,
    });

    return NextResponse.json({ booking, alreadyBooked: Boolean(result.alreadyBooked) });
  } catch (error) {
    return bookingErrorResponse(error);
  }
}

async function resolveBookingAccess() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      workspaceId: "",
      userId: "",
    };
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return {
      error: NextResponse.json({ error: "No workspace" }, { status: 404 }),
      workspaceId: "",
      userId: "",
    };
  }

  return {
    error: null,
    workspaceId: membership.workspaceId,
    userId: user.id!,
  };
}

function readRequiredString(value: unknown, field: string) {
  const text = readOptionalString(value);
  if (!text) {
    throw new BookingOperationError(`${field} is required.`, 400, "missing_field");
  }
  return text;
}

function readOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function bookingErrorResponse(error: unknown) {
  if (error instanceof BookingOperationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  throw error;
}
