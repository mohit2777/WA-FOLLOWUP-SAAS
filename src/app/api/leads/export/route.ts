import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import {
  ingestWorkspaceLead,
  LeadInitialWhatsAppError,
  LeadIntakeValidationError,
  normalizeLeadPhone,
  readString,
} from "@/lib/leads/intake";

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
  const rows = parseCsv(text).filter((row) =>
    row.some((value) => value.trim())
  );

  if (rows.length < 2) {
    return NextResponse.json({ error: "CSV must have a header row and at least one data row" }, { status: 400 });
  }

  const header = rows[0];
  const nameIdx = findIndex(header, ["name", "full name", "contact name"]);
  const emailIdx = findIndex(header, ["email", "email address"]);
  const phoneIdx = findIndex(header, ["phone", "whatsapp", "mobile", "whatsapp phone"]);
  const companyIdx = findIndex(header, ["company", "organization", "org"]);
  const statusIdx = findIndex(header, ["status", "lead status"]);
  const scoreIdx = findIndex(header, ["score", "lead score", "qualification score"]);
  const tagsIdx = findIndex(header, ["tags", "tag"]);
  const sourceIdx = findIndex(header, ["source", "lead source", "campaign"]);
  const metadataIdx = findIndex(header, ["metadata", "json metadata"]);
  const assignedConsultantIdx = findIndex(header, [
    "assigned consultant id",
    "consultant id",
    "assignedConsultantId",
  ]);

  if (phoneIdx === -1) {
    return NextResponse.json(
      {
        error:
          "CSV must contain a phone/whatsapp/mobile column. Email-only rows cannot enter the WhatsApp and AI-calling pipeline.",
      },
      { status: 400 }
    );
  }

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];
  const triggerPipeline = readBoolean(formData.get("triggerPipeline")) ||
    readBoolean(formData.get("runRouting"));
  const sendInitialWhatsApp = readBoolean(formData.get("sendInitialWhatsApp"));
  const templateName = readString(formData.get("templateName"));
  const templateLanguage = readString(formData.get("templateLanguage")) || "en";
  const sendFollowUpWhatsApp = readBoolean(formData.get("sendFollowUpWhatsApp"));
  const followUpTemplateName = readString(formData.get("followUpTemplateName"));

  if (sendInitialWhatsApp && !templateName) {
    return NextResponse.json(
      { error: "templateName is required when CSV import sends initial WhatsApp outreach." },
      { status: 400 }
    );
  }

  for (let i = 1; i < rows.length; i++) {
    try {
      const values = rows[i];
      const phone = normalizeLeadPhone(values[phoneIdx]);
      const email = emailIdx !== -1 ? values[emailIdx]?.trim() : undefined;
      const name = nameIdx !== -1 ? values[nameIdx]?.trim() : undefined;
      const company = companyIdx !== -1 ? values[companyIdx]?.trim() : undefined;

      if (!phone) {
        skipped++;
        errors.push(`Row ${i + 1}: missing or invalid WhatsApp phone number`);
        continue;
      }

      const metadata = buildImportMetadata({
        header,
        values,
        metadataIdx,
        sourceIdx,
      });

      const result = await ingestWorkspaceLead({
        workspaceId: membership.workspaceId,
        userId: user.id!,
        phone,
        name,
        email,
        company,
        tags: tagsIdx !== -1 ? values[tagsIdx] : undefined,
        score: scoreIdx !== -1 ? values[scoreIdx] : undefined,
        status: statusIdx !== -1 ? values[statusIdx] : undefined,
        metadata,
        realEstateProfile: buildRealEstateProfileFromRow(header, values),
        source:
          (sourceIdx !== -1 ? values[sourceIdx] : undefined) || "CSV_IMPORT",
        assignedConsultantId:
          assignedConsultantIdx !== -1 ? values[assignedConsultantIdx] : undefined,
        sendInitialWhatsApp,
        templateName,
        templateLanguage,
        sendFollowUpWhatsApp,
        followUpTemplateName,
        runRouting: triggerPipeline,
        routingReason: "csv_lead_import",
        timelineSource: "CSV_IMPORT",
      });

      if (result.created) imported++;
      else updated++;
    } catch (err) {
      if (err instanceof LeadIntakeValidationError) {
        skipped++;
        errors.push(`Row ${i + 1}: ${err.message}`);
      } else if (err instanceof LeadInitialWhatsAppError) {
        errors.push(`Row ${i + 1}: initial WhatsApp failed: ${err.message}`);
      } else {
        errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return NextResponse.json({
    imported,
    updated,
    skipped,
    errors: errors.slice(0, 10),
    total: rows.length - 1,
    pipelineTriggered: triggerPipeline,
    initialWhatsAppRequested: sendInitialWhatsApp,
  });
}

function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(current.trim());
      rows.push(row);
      row = [];
      current = "";
    } else if (char === "," && !inQuotes) {
      row.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  row.push(current.trim());
  rows.push(row);
  return rows;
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

function readBoolean(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return false;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function buildImportMetadata(input: {
  header: string[];
  values: string[];
  metadataIdx: number;
  sourceIdx: number;
}) {
  const metadata =
    input.metadataIdx !== -1
      ? safeJsonParse<Record<string, unknown>>(
          input.values[input.metadataIdx],
          {}
        )
      : {};
  const importedColumns: Record<string, string> = {};

  input.header.forEach((heading, index) => {
    const key = heading.trim();
    const value = input.values[index]?.trim();
    if (key && value) {
      importedColumns[key] = value;
    }
  });

  return {
    ...metadata,
    importedColumns,
    source:
      input.sourceIdx !== -1 && input.values[input.sourceIdx]
        ? input.values[input.sourceIdx]
        : "CSV_IMPORT",
  };
}

function buildRealEstateProfileFromRow(header: string[], values: string[]) {
  const profile: Record<string, unknown> = {};
  const map: Record<string, string> = {
    leadtype: "leadType",
    purpose: "purpose",
    propertytype: "propertyType",
    configuration: "configuration",
    budgetmin: "budgetMin",
    budgetmax: "budgetMax",
    budgetcurrency: "budgetCurrency",
    preferredlocations: "preferredLocations",
    projectinterest: "projectInterest",
    timeline: "timeline",
    financing: "financing",
    decisionmaker: "decisionMaker",
    sitevisitinterest: "siteVisitInterest",
    preferredcallbacktime: "preferredCallbackTime",
    preferredlanguage: "preferredLanguage",
    objections: "objections",
    urgencyscore: "urgencyScore",
    fitscore: "fitScore",
    nextbestaction: "nextBestAction",
    assignedagentid: "assignedAgentId",
    sourcecampaign: "sourceCampaign",
  };

  header.forEach((heading, index) => {
    const normalized = heading.toLowerCase().replace(/[^a-z0-9]/g, "");
    const field = map[normalized];
    const value = values[index]?.trim();
    if (!field || !value) return;

    if (field === "preferredLocations" || field === "projectInterest" || field === "objections") {
      profile[field] = value.split(/[;|]/).map((item) => item.trim()).filter(Boolean);
    } else if (field === "budgetMin" || field === "budgetMax" || field === "urgencyScore" || field === "fitScore") {
      profile[field] = Number(value);
    } else {
      profile[field] = value;
    }
  });

  return profile;
}
