import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";

// GET /api/leads/export — export leads as CSV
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

  const status = req.nextUrl.searchParams.get("status");
  const where: any = { workspaceId: membership.workspaceId };
  if (status) where.status = status;

  const leads = await prisma.lead.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { conversations: true, bookings: true, callLogs: true } },
    },
  });

  // Build CSV
  const headers = ["Name", "Email", "Phone", "Company", "Status", "Score", "Tags", "Created At", "Conversations", "Bookings", "Calls"];
  const rows = leads.map((lead) => [
    escapeCsv(lead.name || lead.whatsappName || ""),
    escapeCsv(lead.email || ""),
    escapeCsv(lead.whatsappPhone),
    escapeCsv(lead.company || ""),
    lead.status,
    String(lead.score || 0),
    escapeCsv((lead.tags || []).join("; ")),
    lead.createdAt.toISOString(),
    String(lead._count.conversations),
    String(lead._count.bookings),
    String(lead._count.callLogs),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}

// POST /api/leads/export — import leads from CSV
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

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "CSV file required" }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "File must be under 5MB" }, { status: 400 });
  }

  const text = await file.text();
  const lines = text.split("\n").filter((l) => l.trim());

  if (lines.length < 2) {
    return NextResponse.json({ error: "CSV must have a header row and at least one data row" }, { status: 400 });
  }

  const header = parseCsvLine(lines[0]);
  const nameIdx = findIndex(header, ["name", "full name", "contact name"]);
  const emailIdx = findIndex(header, ["email", "email address"]);
  const phoneIdx = findIndex(header, ["phone", "whatsapp", "mobile", "whatsapp phone"]);
  const companyIdx = findIndex(header, ["company", "organization", "org"]);

  if (phoneIdx === -1 && emailIdx === -1) {
    return NextResponse.json(
      { error: "CSV must contain at least a 'phone' or 'email' column" },
      { status: 400 }
    );
  }

  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    try {
      const values = parseCsvLine(lines[i]);
      const phone = phoneIdx !== -1 ? values[phoneIdx]?.trim() : undefined;
      const email = emailIdx !== -1 ? values[emailIdx]?.trim() : undefined;
      const name = nameIdx !== -1 ? values[nameIdx]?.trim() : undefined;
      const company = companyIdx !== -1 ? values[companyIdx]?.trim() : undefined;

      if (!phone && !email) {
        skipped++;
        continue;
      }

      // Check for duplicate by phone
      if (phone) {
        const existing = await prisma.lead.findUnique({
          where: {
            workspaceId_whatsappPhone: {
              workspaceId: membership.workspaceId,
              whatsappPhone: phone,
            },
          },
        });
        if (existing) {
          skipped++;
          continue;
        }
      }

      await prisma.lead.create({
        data: {
          workspaceId: membership.workspaceId,
          name: name || undefined,
          email: email || undefined,
          whatsappPhone: phone || `imported-${Date.now()}-${i}`,
          company: company || undefined,
          status: "NEW",
        },
      });
      imported++;
    } catch (err) {
      errors.push(`Row ${i + 1}: ${String(err)}`);
    }
  }

  return NextResponse.json({
    imported,
    skipped,
    errors: errors.slice(0, 10),
    total: lines.length - 1,
  });
}

function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function findIndex(headers: string[], candidates: string[]): number {
  return headers.findIndex((h) =>
    candidates.some((c) => h.toLowerCase().trim() === c.toLowerCase())
  );
}

function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}
