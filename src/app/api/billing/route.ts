import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { PLANS, getWorkspacePlan, getTrialInfo } from "@/lib/stripe";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId: membership.workspaceId },
  });

  const plan = await getWorkspacePlan(membership.workspaceId);
  const planConfig = PLANS[plan] || PLANS.trial;
  const trialInfo = await getTrialInfo(membership.workspaceId);

  const [leadCount, sequenceCount, memberCount] = await Promise.all([
    prisma.lead.count({ where: { workspaceId: membership.workspaceId } }),
    prisma.sequence.count({ where: { workspaceId: membership.workspaceId } }),
    prisma.workspaceMember.count({ where: { workspaceId: membership.workspaceId } }),
  ]);

  return NextResponse.json({
    plan,
    planName: planConfig.name,
    status: subscription?.status || "active",
    currentPeriodEnd: subscription?.currentPeriodEnd,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd || false,
    limits: planConfig.limits,
    features: planConfig.features,
    usage: {
      leads: leadCount,
      sequences: sequenceCount,
      teamMembers: memberCount,
    },
    trial: {
      isTrialing: trialInfo.isTrialing,
      isExpired: trialInfo.isExpired,
      daysRemaining: trialInfo.daysRemaining,
      trialEndsAt: trialInfo.trialEndsAt,
    },
    allPlans: Object.entries(PLANS).map(([key, config]) => ({
      key,
      name: config.name,
      features: config.features,
      limits: config.limits,
    })),
  });
}
