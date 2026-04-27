import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import {
  seedPrebuiltTemplates,
  submitTemplateToMeta,
  syncTemplateStatus,
  PREBUILT_TEMPLATES,
} from "@/lib/whatsapp-templates";

// GET /api/templates — list all templates + seed prebuilt ones
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  // Seed pre-built templates on first access
  await seedPrebuiltTemplates(membership.workspaceId);

  const templates = await prisma.whatsAppTemplate.findMany({
    where: { workspaceId: membership.workspaceId },
    orderBy: [{ isPrebuilt: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(templates);
}

// POST /api/templates — create custom template OR submit/sync existing one
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const body = await req.json();

  // Action: submit template to Meta for approval
  if (body.action === "submit") {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id: body.templateId, workspaceId: membership.workspaceId },
    });
    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
    const result = await submitTemplateToMeta(body.templateId);
    return NextResponse.json(result);
  }

  // Action: sync template status from Meta
  if (body.action === "sync") {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id: body.templateId, workspaceId: membership.workspaceId },
    });
    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
    const result = await syncTemplateStatus(body.templateId);
    return NextResponse.json(result || { status: "unknown" });
  }

  // Create new custom template
  const { name, displayName, category, bodyText, headerText, footerText, variables } = body;

  if (!name || !displayName || !bodyText) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  // Validate name format (lowercase, underscores only)
  if (!/^[a-z0-9_]+$/.test(name)) {
    return NextResponse.json(
      { error: "Template name must be lowercase letters, numbers, and underscores only" },
      { status: 400 }
    );
  }

  const existing = await prisma.whatsAppTemplate.findUnique({
    where: { workspaceId_name: { workspaceId: membership.workspaceId, name } },
  });
  if (existing) {
    return NextResponse.json({ error: "Template with this name already exists" }, { status: 409 });
  }

  const template = await prisma.whatsAppTemplate.create({
    data: {
      workspaceId: membership.workspaceId,
      name,
      displayName,
      category: category || "MARKETING",
      bodyText,
      headerText: headerText || null,
      footerText: footerText || null,
      variables: variables || [],
      isPrebuilt: false,
      status: "DRAFT",
    },
  });

  return NextResponse.json(template, { status: 201 });
}

// PUT /api/templates — update a custom template
export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const body = await req.json();
  const { id, displayName, bodyText, headerText, footerText, variables, category } = body;

  if (!id) {
    return NextResponse.json({ error: "Template ID required" }, { status: 400 });
  }

  const template = await prisma.whatsAppTemplate.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  const updated = await prisma.whatsAppTemplate.update({
    where: { id },
    data: {
      ...(displayName && { displayName }),
      ...(bodyText && { bodyText }),
      ...(headerText !== undefined && { headerText: headerText || null }),
      ...(footerText !== undefined && { footerText: footerText || null }),
      ...(variables && { variables }),
      ...(category && { category }),
      // Reset status to DRAFT when body changes (needs re-approval)
      ...(bodyText && bodyText !== template.bodyText && { status: "DRAFT" as any, metaTemplateId: null, rejectionReason: null }),
    },
  });

  return NextResponse.json(updated);
}

// DELETE /api/templates — delete a template
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { membership, error } = await getWorkspaceMembershipWithRole(user.id!, "ADMIN");
  if (!membership) {
    return NextResponse.json(
      { error: error === "Forbidden" ? "Insufficient permissions" : "No workspace" },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Template ID required" }, { status: 400 });
  }

  const template = await prisma.whatsAppTemplate.findFirst({
    where: { id, workspaceId: membership.workspaceId },
  });
  if (!template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  await prisma.whatsAppTemplate.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
