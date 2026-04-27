import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

// GET /api/admin/metrics — platform-wide metrics
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const [
    totalWorkspaces,
    totalLeads,
    totalConversations,
    totalMessages,
    totalCalls,
    totalSequences,
    totalKBDocs,
    activeWhatsApp,
    activeVapi,
    recentLeads,
    recentMessages,
  ] = await Promise.all([
    prisma.workspace.count(),
    prisma.lead.count(),
    prisma.conversation.count(),
    prisma.message.count(),
    prisma.callLog.count(),
    prisma.sequence.count(),
    prisma.knowledgeDocument.count(),
    prisma.whatsAppConfig.count({ where: { isActive: true } }),
    prisma.vapiConfig.count({ where: { isActive: true } }),
    // Leads created in last 7 days
    prisma.lead.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
    // Messages in last 7 days
    prisma.message.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
  ]);

  return NextResponse.json({
    metrics: {
      totalWorkspaces,
      totalLeads,
      totalConversations,
      totalMessages,
      totalCalls,
      totalSequences,
      totalKBDocs,
      activeWhatsApp,
      activeVapi,
      recentLeads,
      recentMessages,
    },
  });
}
