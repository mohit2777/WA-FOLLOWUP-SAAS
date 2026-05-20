import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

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
      workspaceId: membership.workspaceId,
      ...timeFilter,
    },
    orderBy: {
      startTime: filter === "past" ? "desc" : "asc",
    },
    take: filter === "all" ? 100 : 50,
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          whatsappName: true,
          whatsappPhone: true,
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
    },
  });

  return NextResponse.json({
    bookings: bookings.map((booking) => ({
      id: booking.id,
      title: booking.title,
      startTime: booking.startTime,
      endTime: booking.endTime,
      status: booking.status,
      source: booking.source,
      meetingUrl: booking.meetingLink,
      location: booking.meetingLink ? "Online meeting" : null,
      lead: {
        id: booking.lead.id,
        name: booking.lead.name || booking.lead.whatsappName,
        phone: booking.lead.whatsappPhone,
      },
      consultant: booking.consultant,
    })),
  });
}
