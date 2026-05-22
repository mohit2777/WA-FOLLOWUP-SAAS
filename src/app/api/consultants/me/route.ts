import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) {
    return NextResponse.json({ error: "No workspace" }, { status: 404 });
  }

  const include = {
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
    } satisfies Prisma.ConsultantInclude;

  const consultant =
    (await prisma.consultant.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        userId: user.id!,
        isActive: true,
      },
      include,
    })) ||
    (user.email
      ? await prisma.consultant.findFirst({
          where: {
            workspaceId: membership.workspaceId,
            email: { equals: user.email, mode: "insensitive" },
            isActive: true,
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include,
        })
      : null);

  return NextResponse.json({
    consultant,
    role: membership.role,
  });
}
