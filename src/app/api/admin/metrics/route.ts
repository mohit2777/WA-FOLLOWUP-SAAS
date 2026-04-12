import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

// GET /api/admin/metrics — platform-wide metrics
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const [
    totalUsers,
    totalWorkspaces,
    totalLeads,
    totalConversations,
    totalMessages,
    totalCalls,
    totalSequences,
    totalKBDocs,
    activeWhatsApp,
    activeRetell,
    recentLeads,
    recentMessages,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.workspace.count(),
    prisma.lead.count(),
    prisma.conversation.count(),
    prisma.message.count(),
    prisma.callLog.count(),
    prisma.sequence.count(),
    prisma.knowledgeDocument.count(),
    prisma.whatsAppConfig.count({ where: { isActive: true } }),
    prisma.retellConfig.count({ where: { isActive: true } }),
    // Leads created in last 7 days
    prisma.lead.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
    // Messages in last 7 days
    prisma.message.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    }),
  ]);

  // Subscription breakdown
  const subscriptions = await prisma.subscription.groupBy({
    by: ["plan"],
    _count: true,
  });

  const planBreakdown = subscriptions.reduce(
    (acc, s) => ({ ...acc, [s.plan.toLowerCase()]: s._count }),
    {} as Record<string, number>
  );

  return NextResponse.json({
    metrics: {
      totalUsers,
      totalWorkspaces,
      totalLeads,
      totalConversations,
      totalMessages,
      totalCalls,
      totalSequences,
      totalKBDocs,
      activeWhatsApp,
      activeRetell,
      recentLeads,
      recentMessages,
      planBreakdown,
    },
  });
}
