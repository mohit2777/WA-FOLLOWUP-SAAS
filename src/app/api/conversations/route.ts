import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

const logger = createLogger({ component: "conversationsApi" });

export const dynamic = "force-dynamic";

function clampNumber(value: string | null, fallback: number, min: number, max: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(Math.max(Math.round(parsed), min), max);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await getWorkspaceForAPI(user.id!);
    if (!membership) {
      return NextResponse.json({ error: "No workspace" }, { status: 404 });
    }

    const searchParams = req.nextUrl.searchParams;
    const status = searchParams.get("status")?.trim();
    const search = searchParams.get("search")?.trim();
    const page = clampNumber(searchParams.get("page"), 1, 1, 1000);
    const limit = clampNumber(searchParams.get("limit"), 50, 1, 100);
    const leadFilter: Record<string, unknown> = {};

    if (status && status !== "ALL") {
      leadFilter.status = status;
    }

    if (search) {
      leadFilter.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { whatsappName: { contains: search, mode: "insensitive" } },
        { whatsappPhone: { contains: search } },
        { email: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
      ];
    }

    const where = {
      workspaceId: membership.workspaceId,
      isActive: true,
      ...(Object.keys(leadFilter).length ? { lead: leadFilter } : {}),
    };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          isAiEnabled: true,
          updatedAt: true,
          lead: {
            select: {
              id: true,
              name: true,
              whatsappName: true,
              whatsappPhone: true,
              status: true,
              score: true,
              profilePictureUrl: true,
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              content: true,
              role: true,
              createdAt: true,
            },
          },
          _count: { select: { messages: true } },
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    const sortedConversations = conversations
      .map((conversation) => ({
        ...conversation,
        lastMessageAt:
          conversation.messages[0]?.createdAt ||
          conversation.updatedAt ||
          null,
      }))
      .sort((left, right) => {
        const leftTime = left.lastMessageAt
          ? new Date(left.lastMessageAt).getTime()
          : 0;
        const rightTime = right.lastMessageAt
          ? new Date(right.lastMessageAt).getTime()
          : 0;
        return rightTime - leftTime;
      });

    return NextResponse.json({
      conversations: sortedConversations,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    logger.error("conversationsApi.listFailed", error);
    return NextResponse.json(
      { error: errorMessage(error) || "Failed to load conversations" },
      { status: 500 }
    );
  }
}
