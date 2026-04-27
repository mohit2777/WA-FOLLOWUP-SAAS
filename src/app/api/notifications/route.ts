import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

// GET /api/notifications — get notification preferences
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  let prefs = await prisma.notificationPreference.findUnique({
    where: {
      userId_workspaceId: {
        userId: user.id!,
        workspaceId: membership.workspaceId,
      },
    },
  });

  // Return defaults if no record exists
  if (!prefs) {
    prefs = {
      id: "",
      userId: user.id!,
      workspaceId: membership.workspaceId,
      newLead: true,
      leadQualified: true,
      leadScoreChange: false,
      sequenceComplete: true,
      sequenceFailed: true,
      newBooking: true,
      bookingReminder: true,
      weeklyDigest: true,
      billingAlerts: true,
      teamUpdates: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  return NextResponse.json({ preferences: prefs });
}

// PUT /api/notifications — update notification preferences
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const body = await req.json();

  const allowedFields = [
    "newLead", "leadQualified", "leadScoreChange",
    "sequenceComplete", "sequenceFailed",
    "newBooking", "bookingReminder",
    "weeklyDigest", "billingAlerts", "teamUpdates",
  ];

  const data: Record<string, boolean> = {};
  for (const field of allowedFields) {
    if (typeof body[field] === "boolean") {
      data[field] = body[field];
    }
  }

  const prefs = await prisma.notificationPreference.upsert({
    where: {
      userId_workspaceId: {
        userId: user.id!,
        workspaceId: membership.workspaceId,
      },
    },
    create: {
      userId: user.id!,
      workspaceId: membership.workspaceId,
      ...data,
    },
    update: data,
  });

  return NextResponse.json({ preferences: prefs });
}
