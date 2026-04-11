import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createCheckoutSession } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  if (!["OWNER", "ADMIN"].includes(membership.role)) {
    return NextResponse.json({ error: "Only owners can manage billing" }, { status: 403 });
  }

  const { plan, billingPeriod = "monthly" } = await req.json();

  if (!plan || !["starter", "professional", "enterprise"].includes(plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  try {
    const url = await createCheckoutSession(
      membership.workspaceId,
      plan,
      billingPeriod,
      user.email!,
      user.name || undefined
    );

    return NextResponse.json({ url });
  } catch (error: any) {
    console.error("Checkout error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
