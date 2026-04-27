import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { ensureAdminUser } from "@/lib/admin-user";
import { generateSlug } from "@/lib/utils";

function getWorkspaceDescription(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return "";
  }

  const description = (metadata as Record<string, unknown>).description;
  return typeof description === "string" ? description : "";
}

// GET /api/admin/customers — list all client workspaces
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspaces = await prisma.workspace.findMany({
    include: {
      _count: {
        select: {
          leads: true,
          conversations: true,
          sequences: true,
          knowledgeBases: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const customers = workspaces.map((ws) => ({
    id: ws.id,
    name: ws.name,
    description: getWorkspaceDescription(ws.metadata),
    slug: ws.slug,
    createdAt: ws.createdAt,
    stats: {
      leads: ws._count.leads,
      conversations: ws._count.conversations,
      sequences: ws._count.sequences,
      knowledgeBases: ws._count.knowledgeBases,
    },
  }));

  return NextResponse.json({ customers });
}

// POST /api/admin/customers — create a new client workspace
export async function POST(req: NextRequest) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const { name, description } = await req.json();

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return NextResponse.json(
      { error: "Client name must be at least 2 characters" },
      { status: 400 }
    );
  }

  const adminUser = await ensureAdminUser();
  const trimmedName = name.trim();
  const trimmedDescription =
    typeof description === "string" && description.trim()
      ? description.trim()
      : null;

  const result = await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: trimmedName,
        slug: generateSlug(trimmedName) + "-" + Date.now().toString(36),
        ownerId: adminUser.id,
        metadata: trimmedDescription ? { description: trimmedDescription } : undefined,
        members: {
          create: { userId: adminUser.id, role: "OWNER" },
        },
      },
    });

    return { workspace };
  });

  return NextResponse.json(
    {
      message: "Client created successfully",
      customer: {
        workspaceId: result.workspace.id,
        workspaceName: result.workspace.name,
        description: trimmedDescription,
      },
    },
    { status: 201 }
  );
}
