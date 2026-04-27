import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({
    plan: "internal",
    planName: "Internal",
    status: "disabled",
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    limits: {},
    features: [],
    usage: {
      leads: 0,
      sequences: 0,
      teamMembers: 0,
    },
    trial: {
      isTrialing: false,
      isExpired: false,
      daysRemaining: 0,
      trialEndsAt: null,
    },
    allPlans: [],
    billingEnabled: false,
    message: "Billing is disabled in this admin-managed deployment.",
  });
}
