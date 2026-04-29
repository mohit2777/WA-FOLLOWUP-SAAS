import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const workspaceId = membership.workspaceId;
  const searchParams = req.nextUrl.searchParams;
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim();
  const page = parseInt(searchParams.get("page") || "1");
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "20"), 1), 100);

  const where: any = { workspaceId };
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { whatsappName: { contains: search, mode: "insensitive" } },
      { whatsappPhone: { contains: search } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
    ];
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { conversations: true, bookings: true } },
        conversations: {
          orderBy: { updatedAt: "desc" as const },
          take: 1,
          include: {
            messages: { orderBy: { createdAt: "desc" as const }, take: 1 },
            _count: { select: { messages: true } },
          },
        },
      },
    }),
    prisma.lead.count({ where }),
  ]);

  return NextResponse.json({
    leads,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}
