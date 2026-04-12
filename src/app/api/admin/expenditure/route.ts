import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

// Approximate costs per unit (adjust as needed)
const COST_PER_WHATSAPP_MSG = 0.005; // $0.005 per WhatsApp message (Meta conversation pricing avg)
const COST_PER_AI_CALL_MIN = 0.10;   // $0.10 per minute for Retell AI calls
const AVG_CALL_DURATION_MIN = 3;     // Average AI call duration in minutes
const COST_PER_TWILIO_NUMBER = 1.15; // $1.15/month per Twilio number
const COST_PER_AI_TOKEN_1K = 0.003;  // $0.003 per 1K tokens (GPT-4o-mini avg)

// GET /api/admin/expenditure — platform expenditure estimates
export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  // This month's usage
  const [
    messagesThisMonth,
    callsThisMonth,
    messagesLastMonth,
    callsLastMonth,
    totalMessages,
    totalCalls,
    activeTwilioNumbers,
  ] = await Promise.all([
    prisma.message.count({
      where: { createdAt: { gte: thisMonth } },
    }),
    prisma.callLog.count({
      where: { createdAt: { gte: thisMonth } },
    }),
    prisma.message.count({
      where: {
        createdAt: { gte: lastMonth, lt: thisMonth },
      },
    }),
    prisma.callLog.count({
      where: {
        createdAt: { gte: lastMonth, lt: thisMonth },
      },
    }),
    prisma.message.count(),
    prisma.callLog.count(),
    // Count active Twilio numbers from workspace metadata
    prisma.whatsAppConfig.count({ where: { isActive: true } }),
  ]);

  // Per-workspace breakdown
  const workspaces = await prisma.workspace.findMany({
    select: {
      id: true,
      name: true,
      _count: {
        select: {
          leads: true,
          conversations: true,
        },
      },
    },
  });

  const workspaceExpenditure = await Promise.all(
    workspaces.map(async (ws) => {
      const [msgs, calls] = await Promise.all([
        prisma.message.count({
          where: {
            conversation: { workspaceId: ws.id },
            createdAt: { gte: thisMonth },
          },
        }),
        prisma.callLog.count({
          where: {
            lead: { workspaceId: ws.id },
            createdAt: { gte: thisMonth },
          },
        }),
      ]);

      const whatsappCost = msgs * COST_PER_WHATSAPP_MSG;
      const callCost = calls * AVG_CALL_DURATION_MIN * COST_PER_AI_CALL_MIN;
      // Estimate AI tokens from messages (avg 500 tokens per message for AI processing)
      const aiCost = msgs * 0.5 * COST_PER_AI_TOKEN_1K;

      return {
        workspaceId: ws.id,
        workspaceName: ws.name,
        messagesThisMonth: msgs,
        callsThisMonth: calls,
        costs: {
          whatsapp: Math.round(whatsappCost * 100) / 100,
          calls: Math.round(callCost * 100) / 100,
          ai: Math.round(aiCost * 100) / 100,
          total: Math.round((whatsappCost + callCost + aiCost) * 100) / 100,
        },
      };
    })
  );

  // Platform totals
  const thisMonthWhatsApp = messagesThisMonth * COST_PER_WHATSAPP_MSG;
  const thisMonthCalls = callsThisMonth * AVG_CALL_DURATION_MIN * COST_PER_AI_CALL_MIN;
  const thisMonthAI = messagesThisMonth * 0.5 * COST_PER_AI_TOKEN_1K;
  const thisMonthTwilio = activeTwilioNumbers * COST_PER_TWILIO_NUMBER;

  const lastMonthWhatsApp = messagesLastMonth * COST_PER_WHATSAPP_MSG;
  const lastMonthCalls = callsLastMonth * AVG_CALL_DURATION_MIN * COST_PER_AI_CALL_MIN;
  const lastMonthAI = messagesLastMonth * 0.5 * COST_PER_AI_TOKEN_1K;

  return NextResponse.json({
    expenditure: {
      thisMonth: {
        whatsapp: Math.round(thisMonthWhatsApp * 100) / 100,
        calls: Math.round(thisMonthCalls * 100) / 100,
        ai: Math.round(thisMonthAI * 100) / 100,
        twilioNumbers: Math.round(thisMonthTwilio * 100) / 100,
        total: Math.round((thisMonthWhatsApp + thisMonthCalls + thisMonthAI + thisMonthTwilio) * 100) / 100,
      },
      lastMonth: {
        whatsapp: Math.round(lastMonthWhatsApp * 100) / 100,
        calls: Math.round(lastMonthCalls * 100) / 100,
        ai: Math.round(lastMonthAI * 100) / 100,
        total: Math.round((lastMonthWhatsApp + lastMonthCalls + lastMonthAI) * 100) / 100,
      },
      allTime: {
        totalMessages,
        totalCalls,
        estimatedTotal: Math.round(
          (totalMessages * COST_PER_WHATSAPP_MSG +
            totalCalls * AVG_CALL_DURATION_MIN * COST_PER_AI_CALL_MIN +
            totalMessages * 0.5 * COST_PER_AI_TOKEN_1K) * 100
        ) / 100,
      },
      perWorkspace: workspaceExpenditure,
      costRates: {
        whatsappPerMsg: COST_PER_WHATSAPP_MSG,
        callPerMin: COST_PER_AI_CALL_MIN,
        avgCallDuration: AVG_CALL_DURATION_MIN,
        twilioNumberPerMonth: COST_PER_TWILIO_NUMBER,
        aiPer1KTokens: COST_PER_AI_TOKEN_1K,
      },
    },
  });
}
