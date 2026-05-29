import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { deleteWorkspaceCascade } from "@/lib/workspace-admin";

function getWorkspaceDescription(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return "";
  }

  const description = (metadata as Record<string, unknown>).description;
  return typeof description === "string" ? description : "";
}

// GET /api/admin/customers/[id] — full customer workspace details
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      whatsappConfig: {
        select: {
          id: true,
          provider: true,
          phoneNumberId: true,
          displayPhoneNumber: true,
          isActive: true,
          businessAccountId: true,
        },
      },
      vapiConfig: {
        select: {
          id: true,
          assistantId: true,
          phoneNumberId: true,
          isActive: true,
        },
      },
      _count: {
        select: {
          leads: true,
          conversations: true,
          sequences: true,
          members: true,
          knowledgeBases: true,
        },
      },
    },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  // Get message and call counts
  const [messageCount, callCount] = await Promise.all([
    prisma.message.count({
      where: { conversation: { workspaceId: workspace.id } },
    }),
    prisma.callLog.count({
      where: { lead: { workspaceId: workspace.id } },
    }),
  ]);

  return NextResponse.json({
    customer: {
      ...workspace,
      description: getWorkspaceDescription(workspace.metadata),
      messageCount,
      callCount,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const body = await req.json();
  const name =
    typeof body.name === "string" && body.name.trim() ? body.name.trim() : null;
  const description =
    typeof body.description === "string" ? body.description.trim() : "";

  if (!name) {
    return NextResponse.json({ error: "Client name is required" }, { status: 400 });
  }

  const existing = await prisma.workspace.findUnique({
    where: { id },
    select: { metadata: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const metadata =
    existing.metadata && typeof existing.metadata === "object" && !Array.isArray(existing.metadata)
      ? { ...(existing.metadata as Record<string, unknown>) }
      : {};

  if (description) {
    metadata.description = description;
  } else {
    delete metadata.description;
  }

  const workspace = await prisma.workspace.update({
    where: { id },
    data: {
      name,
      metadata: metadata as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      name: true,
      metadata: true,
    },
  });

  return NextResponse.json({
    customer: {
      id: workspace.id,
      name: workspace.name,
      description: getWorkspaceDescription(workspace.metadata),
    },
  });
}

// DELETE /api/admin/customers/[id] — delete workspace completely
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const workspace = await prisma.workspace.findUnique({
    where: { id },
  });

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await deleteWorkspaceCascade(tx, workspace.id);
  });

  return NextResponse.json({ message: "Workspace deleted" });
}
