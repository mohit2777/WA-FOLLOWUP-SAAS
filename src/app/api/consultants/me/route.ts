import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const consultant = await prisma.consultant.findFirst({
    where: {
      workspaceId: membership.workspaceId,
      OR: [
        { userId: user.id! },
        ...(user.email ? [{ email: user.email }] : []),
      ],
    },
    include: {
      assignedLeads: {
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
        include: {
          bookings: {
            orderBy: { startTime: "asc" },
            take: 3,
          },
          callLogs: {
            orderBy: { createdAt: "desc" },
            take: 2,
          },
          conversations: {
            orderBy: { updatedAt: "desc" },
            take: 1,
            include: {
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      },
      bookings: {
        where: {
          startTime: { gte: new Date() },
          status: "CONFIRMED",
        },
        include: {
          lead: {
            select: {
              id: true,
              name: true,
              whatsappName: true,
              whatsappPhone: true,
              status: true,
              score: true,
            },
          },
        },
        orderBy: { startTime: "asc" },
        take: 100,
      },
    },
  });

  return NextResponse.json({
    consultant,
    role: membership.role,
  });
}
