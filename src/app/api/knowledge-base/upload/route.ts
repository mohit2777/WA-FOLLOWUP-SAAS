import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { processKnowledgeDocument } from "@/lib/services/pipeline";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "@/lib/rate-limit";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(req: NextRequest) {
  // Rate limit uploads
  const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
  const rl = checkRateLimit(getRateLimitKey(ip, "upload"), RATE_LIMITS.upload);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const formData = await req.formData();
  const knowledgeBaseId = formData.get("knowledgeBaseId") as string;
  const title = formData.get("title") as string;
  const sourceType = formData.get("sourceType") as string;
  const textContent = formData.get("content") as string | null;
  const file = formData.get("file") as File | null;

  if (!knowledgeBaseId || !title || !sourceType) {
    return NextResponse.json(
      { error: "knowledgeBaseId, title, and sourceType are required" },
      { status: 400 }
    );
  }

  // Verify knowledge base belongs to workspace
  const kb = await prisma.knowledgeBase.findFirst({
    where: { id: knowledgeBaseId, workspaceId: membership.workspaceId },
  });
  if (!kb) {
    return NextResponse.json({ error: "Knowledge base not found" }, { status: 404 });
  }

  let fileUrl: string | undefined;
  let fileSize: number | undefined;

  // Handle file upload
  if (sourceType === "PDF" && file) {
    // S12: Validate file size (max 10MB) and type
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    const ALLOWED_TYPES = ["application/pdf", "text/plain", "text/csv", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File size must be under 10MB" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Only PDF, TXT, CSV, and DOCX files are allowed" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // SECURITY: Sanitize filename to prevent path traversal
    const safeName = file.name
      .replace(/[/\\]/g, "_")     // strip path separators
      .replace(/\.\./g, "_")      // strip parent directory references
      .replace(/[^a-zA-Z0-9._-]/g, "_"); // whitelist safe chars
    const fileName = `${membership.workspaceId}/${knowledgeBaseId}/${Date.now()}-${safeName}`;

    const sb = getSupabase();
    const { error } = await sb.storage
      .from("knowledge-base")
      .upload(fileName, buffer, {
        contentType: file.type,
      });

    if (error) {
      return NextResponse.json({ error: "File upload failed" }, { status: 500 });
    }

    const { data: urlData } = sb.storage
      .from("knowledge-base")
      .getPublicUrl(fileName);
    fileUrl = urlData.publicUrl;
    fileSize = file.size;
  }

  // Create document record
  const doc = await prisma.knowledgeDocument.create({
    data: {
      knowledgeBaseId,
      title,
      sourceType: sourceType as any,
      content: textContent || undefined,
      fileUrl,
      fileSize,
      status: "PROCESSING",
    },
  });

  // Trigger async processing directly
  processKnowledgeDocument({
    documentId: doc.id,
    workspaceId: membership.workspaceId,
  }).catch((e) => console.error("Document processing error:", e));

  return NextResponse.json(doc, { status: 201 });
}
