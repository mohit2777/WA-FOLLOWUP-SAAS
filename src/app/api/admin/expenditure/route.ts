import { NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";

const DEFAULT_WHATSAPP_COST_PER_MESSAGE = 0.005;
const DEFAULT_AI_CALL_COST_PER_MINUTE = 0.2;
const DEFAULT_FALLBACK_CALL_DURATION_MINUTES = 3;
const DEFAULT_AI_COST_PER_1K_TOKENS = 0.003;
const DEFAULT_ESTIMATED_AI_TOKENS_PER_WHATSAPP_MESSAGE = 500;

function readNumberEnv(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) {
    return { value: fallback, usingDefault: true };
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: fallback, usingDefault: true };
  }

  return { value: parsed, usingDefault: false };
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function estimateAiCost(
  outboundWhatsAppMessages: number,
  aiCostPer1KTokens: number,
  estimatedAiTokensPerWhatsAppMessage: number
) {
  return (
    outboundWhatsAppMessages *
    (estimatedAiTokensPerWhatsAppMessage / 1000) *
    aiCostPer1KTokens
  );
}

function estimateCallCost(input: {
  totalCalls: number;
  callsWithKnownDuration: number;
  knownDurationSeconds: number;
  fallbackDurationMinutes: number;
  costPerMinute: number;
}) {
  const missingDurationCalls = Math.max(
    0,
    input.totalCalls - input.callsWithKnownDuration
  );
  const knownMinutes = input.knownDurationSeconds / 60;
  const fallbackMinutes = missingDurationCalls * input.fallbackDurationMinutes;
  const estimatedMinutes = knownMinutes + fallbackMinutes;

  return {
    missingDurationCalls,
    estimatedMinutes,
    cost: estimatedMinutes * input.costPerMinute,
  };
}

async function summarizeWorkspaceExpenditure(input: {
  workspaceId: string;
  from?: Date;
  to?: Date;
  whatsappCostPerMessage: number;
  callCostPerMinute: number;
  fallbackCallDurationMinutes: number;
  aiCostPer1KTokens: number;
  estimatedAiTokensPerWhatsAppMessage: number;
}) {
  const timeWindow =
    input.from || input.to
      ? {
          ...(input.from ? { gte: input.from } : {}),
          ...(input.to ? { lt: input.to } : {}),
        }
      : undefined;

  const [outboundWhatsAppMessages, totalCalls, callDurationAggregate] =
    await Promise.all([
      prisma.outboundMessage.count({
        where: {
          workspaceId: input.workspaceId,
          channel: "WHATSAPP",
          ...(timeWindow
            ? {
                OR: [
                  { sentAt: timeWindow },
                  { sentAt: null, createdAt: timeWindow },
                ],
              }
            : {}),
        },
      }),
      prisma.callLog.count({
        where: {
          lead: { workspaceId: input.workspaceId },
          ...(timeWindow ? { createdAt: timeWindow } : {}),
        },
      }),
      prisma.callLog.aggregate({
        where: {
          lead: { workspaceId: input.workspaceId },
          ...(timeWindow ? { createdAt: timeWindow } : {}),
        },
        _sum: {
          duration: true,
        },
        _count: {
          duration: true,
        },
      }),
    ]);

  const callCost = estimateCallCost({
    totalCalls,
    callsWithKnownDuration: callDurationAggregate._count.duration,
    knownDurationSeconds: callDurationAggregate._sum.duration || 0,
    fallbackDurationMinutes: input.fallbackCallDurationMinutes,
    costPerMinute: input.callCostPerMinute,
  });

  const whatsappCost =
    outboundWhatsAppMessages * input.whatsappCostPerMessage;
  const aiCost = estimateAiCost(
    outboundWhatsAppMessages,
    input.aiCostPer1KTokens,
    input.estimatedAiTokensPerWhatsAppMessage
  );

  return {
    outboundWhatsAppMessages,
    totalCalls,
    callMinutesEstimated: roundCurrency(callCost.estimatedMinutes),
    callsMissingDuration: callCost.missingDurationCalls,
    costs: {
      whatsapp: roundCurrency(whatsappCost),
      calls: roundCurrency(callCost.cost),
      ai: roundCurrency(aiCost),
      total: roundCurrency(whatsappCost + callCost.cost + aiCost),
    },
  };
}

export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  const whatsappRate = readNumberEnv(
    "WHATSAPP_COST_PER_MESSAGE",
    DEFAULT_WHATSAPP_COST_PER_MESSAGE
  );
  const callRate = readNumberEnv(
    "AI_CALL_COST_PER_MINUTE",
    DEFAULT_AI_CALL_COST_PER_MINUTE
  );
  const fallbackDuration = readNumberEnv(
    "FALLBACK_AI_CALL_DURATION_MINUTES",
    DEFAULT_FALLBACK_CALL_DURATION_MINUTES
  );
  const aiRate = readNumberEnv(
    "AI_COST_PER_1K_TOKENS",
    DEFAULT_AI_COST_PER_1K_TOKENS
  );
  const estimatedAiTokens = readNumberEnv(
    "ESTIMATED_AI_TOKENS_PER_WHATSAPP_MESSAGE",
    DEFAULT_ESTIMATED_AI_TOKENS_PER_WHATSAPP_MESSAGE
  );

  const now = new Date();
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const workspaces = await prisma.workspace.findMany({
    select: {
      id: true,
      name: true,
    },
    orderBy: { createdAt: "asc" },
  });

  async function loadAllWorkspaceUsage(input: {
    from?: Date;
    to?: Date;
  }) {
    const timeWindow =
      input.from || input.to
        ? {
            ...(input.from ? { gte: input.from } : {}),
            ...(input.to ? { lt: input.to } : {}),
          }
        : undefined;

    const [outboundWhatsAppMessages, totalCalls, callDurationAggregate] =
      await Promise.all([
        prisma.outboundMessage.count({
          where: {
            channel: "WHATSAPP",
            ...(timeWindow
              ? {
                  OR: [
                    { sentAt: timeWindow },
                    { sentAt: null, createdAt: timeWindow },
                  ],
                }
              : {}),
          },
        }),
        prisma.callLog.count({
          where: {
            ...(timeWindow ? { createdAt: timeWindow } : {}),
          },
        }),
        prisma.callLog.aggregate({
          where: {
            ...(timeWindow ? { createdAt: timeWindow } : {}),
          },
          _sum: {
            duration: true,
          },
          _count: {
            duration: true,
          },
        }),
      ]);

    const callCost = estimateCallCost({
      totalCalls,
      callsWithKnownDuration: callDurationAggregate._count.duration,
      knownDurationSeconds: callDurationAggregate._sum.duration || 0,
      fallbackDurationMinutes: fallbackDuration.value,
      costPerMinute: callRate.value,
    });

    const whatsappCost =
      outboundWhatsAppMessages * whatsappRate.value;
    const aiCost = estimateAiCost(
      outboundWhatsAppMessages,
      aiRate.value,
      estimatedAiTokens.value
    );

    return {
      outboundWhatsAppMessages,
      totalCalls,
      estimatedCallMinutes: roundCurrency(callCost.estimatedMinutes),
      callsMissingDuration: callCost.missingDurationCalls,
      costs: {
        whatsapp: roundCurrency(whatsappCost),
        calls: roundCurrency(callCost.cost),
        ai: roundCurrency(aiCost),
        total: roundCurrency(whatsappCost + callCost.cost + aiCost),
      },
    };
  }

  const [platformThisMonth, platformLastMonth, platformAllTime, perWorkspace] =
    await Promise.all([
      loadAllWorkspaceUsage({ from: thisMonth }),
      loadAllWorkspaceUsage({ from: lastMonth, to: thisMonth }),
      loadAllWorkspaceUsage({}),
      Promise.all(
        workspaces.map(async (workspace) => {
          const usage = await summarizeWorkspaceExpenditure({
            workspaceId: workspace.id,
            from: thisMonth,
            whatsappCostPerMessage: whatsappRate.value,
            callCostPerMinute: callRate.value,
            fallbackCallDurationMinutes: fallbackDuration.value,
            aiCostPer1KTokens: aiRate.value,
            estimatedAiTokensPerWhatsAppMessage: estimatedAiTokens.value,
          });

          return {
            workspaceId: workspace.id,
            workspaceName: workspace.name,
            outboundWhatsAppMessagesThisMonth:
              usage.outboundWhatsAppMessages,
            callsThisMonth: usage.totalCalls,
            callMinutesEstimatedThisMonth: usage.callMinutesEstimated,
            callsMissingDurationThisMonth: usage.callsMissingDuration,
            costs: usage.costs,
          };
        })
      ),
    ]);

  return NextResponse.json({
    expenditure: {
      thisMonth: platformThisMonth.costs,
      lastMonth: platformLastMonth.costs,
      allTime: {
        totalMessages: platformAllTime.outboundWhatsAppMessages,
        totalCalls: platformAllTime.totalCalls,
        estimatedCallMinutes: platformAllTime.estimatedCallMinutes,
        callsMissingDuration: platformAllTime.callsMissingDuration,
        estimatedTotal: platformAllTime.costs.total,
      },
      perWorkspace,
      assumptions: {
        outboundWhatsAppCountSource: "OutboundMessage channel=WHATSAPP",
        callDurationSource: "CallLog.duration seconds with fallback for null durations",
        estimatedAiTokensPerWhatsAppMessage: estimatedAiTokens.value,
      },
      costRates: {
        whatsappPerMsg: whatsappRate.value,
        callPerMin: callRate.value,
        fallbackCallDurationMinutes: fallbackDuration.value,
        aiPer1KTokens: aiRate.value,
      },
      defaultsInUse: {
        whatsappPerMsg: whatsappRate.usingDefault,
        callPerMin: callRate.usingDefault,
        fallbackCallDurationMinutes: fallbackDuration.usingDefault,
        aiPer1KTokens: aiRate.usingDefault,
        estimatedAiTokensPerWhatsAppMessage: estimatedAiTokens.usingDefault,
      },
      warnings: [
        "AI cost remains estimated because token usage is not yet stored per interaction.",
      ],
    },
  });
}
