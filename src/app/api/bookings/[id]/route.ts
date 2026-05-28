import { NextRequest, NextResponse } from "next/server";

import { createAuditLog } from "@/lib/audit";
import {
  BookingOperationError,
  OPERATIONAL_BOOKING_STATUSES,
  rescheduleBooking,
  updateBookingOperationalStatus,
  type OperationalBookingStatus,
} from "@/lib/services/booking";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const access = await resolveBookingAccess();
  if (access.error) return access.error;

  try {
    const body = await req.json();
    const action = readOptionalString(body.action);

    if (action === "status") {
      const status = readRequiredStatus(body.status);
      const booking = await updateBookingOperationalStatus({
        workspaceId: access.workspaceId,
        bookingId: id,
        status,
        notes: readOptionalString(body.notes) || null,
        actor: {
          userId: access.userId,
          source: "DASHBOARD",
          reason: "booking_status_action",
        },
      });

      await createAuditLog({
        workspaceId: access.workspaceId,
        userId: access.userId,
        action: "booking.status_update",
        resource: "booking",
        resourceId: id,
        details: JSON.stringify({ status }),
      });

      return NextResponse.json({ booking });
    }

    if (action === "reschedule") {
      const booking = await rescheduleBooking({
        workspaceId: access.workspaceId,
        bookingId: id,
        startTime: readRequiredString(body.startTime, "startTime"),
        endTime: readOptionalString(body.endTime) || null,
        notes: readOptionalString(body.notes) || null,
        actor: {
          userId: access.userId,
          source: "DASHBOARD",
          reason: "booking_reschedule_action",
        },
      });

      await createAuditLog({
        workspaceId: access.workspaceId,
        userId: access.userId,
        action: "booking.reschedule",
        resource: "booking",
        resourceId: id,
        details: JSON.stringify({
          startTime: booking.startTime,
          endTime: booking.endTime,
        }),
      });

      return NextResponse.json({ booking });
    }

    throw new BookingOperationError(
      "Unsupported booking action.",
      400,
      "unsupported_booking_action"
    );
  } catch (error) {
    if (error instanceof BookingOperationError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    throw error;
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

function readRequiredStatus(value: unknown): OperationalBookingStatus {
  const status = readRequiredString(value, "status");
  if (!OPERATIONAL_BOOKING_STATUSES.includes(status as OperationalBookingStatus)) {
    throw new BookingOperationError(
      "Unsupported booking status.",
      400,
      "unsupported_booking_status"
    );
  }
  return status as OperationalBookingStatus;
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
