import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      console.warn("STRIPE_SECRET_KEY not set. Billing features will not work.");
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
      apiVersion: "2026-03-25.dahlia",
    });
  }
  return _stripe;
}

// ─── PLAN DEFINITIONS ──────────────────────────────────────────

export interface PlanConfig {
  name: string;
  stripePriceIdMonthly: string;
  stripePriceIdYearly: string;
  limits: {
    leads: number;
    sequences: number;
    teamMembers: number;
    aiCallsPerMonth: number;
    whatsappMessagesPerMonth: number;
    knowledgeBases: number;
    phoneNumbers: number;
  };
  features: string[];
}

export const PLANS: Record<string, PlanConfig> = {
  free: {
    name: "Free",
    stripePriceIdMonthly: "",
    stripePriceIdYearly: "",
    limits: {
      leads: 50,
      sequences: 2,
      teamMembers: 1,
      aiCallsPerMonth: 10,
      whatsappMessagesPerMonth: 100,
      knowledgeBases: 1,
      phoneNumbers: 0,
    },
    features: [
      "50 leads",
      "2 sequences",
      "10 AI calls/month",
      "100 WhatsApp messages/month",
      "Basic analytics",
    ],
  },
  starter: {
    name: "Starter",
    stripePriceIdMonthly: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_STARTER_YEARLY_PRICE_ID || "",
    limits: {
      leads: 500,
      sequences: 10,
      teamMembers: 3,
      aiCallsPerMonth: 100,
      whatsappMessagesPerMonth: 1000,
      knowledgeBases: 3,
      phoneNumbers: 1,
    },
    features: [
      "500 leads",
      "10 sequences",
      "100 AI calls/month",
      "1,000 WhatsApp messages/month",
      "3 team members",
      "CRM integration",
      "Priority support",
    ],
  },
  professional: {
    name: "Professional",
    stripePriceIdMonthly: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_PRO_YEARLY_PRICE_ID || "",
    limits: {
      leads: 5000,
      sequences: 50,
      teamMembers: 10,
      aiCallsPerMonth: 500,
      whatsappMessagesPerMonth: 10000,
      knowledgeBases: 10,
      phoneNumbers: 3,
    },
    features: [
      "5,000 leads",
      "50 sequences",
      "500 AI calls/month",
      "10,000 WhatsApp messages/month",
      "10 team members",
      "CRM integration",
      "API access",
      "Advanced analytics",
      "Priority support",
    ],
  },
  enterprise: {
    name: "Enterprise",
    stripePriceIdMonthly: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_ENTERPRISE_YEARLY_PRICE_ID || "",
    limits: {
      leads: -1, // unlimited
      sequences: -1,
      teamMembers: -1,
      aiCallsPerMonth: -1,
      whatsappMessagesPerMonth: -1,
      knowledgeBases: -1,
      phoneNumbers: 10,
    },
    features: [
      "Unlimited leads",
      "Unlimited sequences",
      "Unlimited AI calls",
      "Unlimited WhatsApp messages",
      "Unlimited team members",
      "CRM integration",
      "API access",
      "Advanced analytics",
      "Dedicated support",
      "Custom onboarding",
    ],
  },
};

// ─── STRIPE HELPERS ────────────────────────────────────────────

export async function createOrGetStripeCustomer(
  workspaceId: string,
  email: string,
  name?: string
): Promise<string> {
  const { prisma } = await import("@/lib/db");

  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  if (subscription?.stripeCustomerId) {
    return subscription.stripeCustomerId;
  }

  const customer = await getStripeClient().customers.create({
    email,
    name: name || undefined,
    metadata: { workspaceId },
  });

  await prisma.subscription.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      stripeCustomerId: customer.id,
      plan: "free",
      status: "active",
    },
    update: {
      stripeCustomerId: customer.id,
    },
  });

  return customer.id;
}

export async function createCheckoutSession(
  workspaceId: string,
  plan: string,
  billingPeriod: "monthly" | "yearly",
  email: string,
  name?: string
): Promise<string> {
  const planConfig = PLANS[plan];
  if (!planConfig) throw new Error(`Unknown plan: ${plan}`);

  const priceId =
    billingPeriod === "yearly"
      ? planConfig.stripePriceIdYearly
      : planConfig.stripePriceIdMonthly;

  if (!priceId) throw new Error(`No ${billingPeriod} price configured for plan: ${plan}`);

  const customerId = await createOrGetStripeCustomer(workspaceId, email, name);

  const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

  const session = await getStripeClient().checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${APP_URL}/dashboard/billing?success=true`,
    cancel_url: `${APP_URL}/dashboard/billing?canceled=true`,
    metadata: { workspaceId, plan },
  });

  return session.url!;
}

export async function createPortalSession(
  workspaceId: string
): Promise<string> {
  const { prisma } = await import("@/lib/db");

  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  if (!subscription?.stripeCustomerId) {
    throw new Error("No billing account found");
  }

  const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

  const session = await getStripeClient().billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: `${APP_URL}/dashboard/billing`,
  });

  return session.url;
}

// ─── PLAN GATING ───────────────────────────────────────────────

export async function getWorkspacePlan(workspaceId: string): Promise<string> {
  const { prisma } = await import("@/lib/db");

  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  if (!subscription || subscription.status !== "active") {
    return "free";
  }

  return subscription.plan;
}

export async function checkPlanLimit(
  workspaceId: string,
  resource: keyof PlanConfig["limits"],
  currentCount: number
): Promise<{ allowed: boolean; limit: number; current: number; plan: string }> {
  const plan = await getWorkspacePlan(workspaceId);
  const planConfig = PLANS[plan];
  const limit = planConfig?.limits[resource] ?? 0;

  if (limit === -1) {
    return { allowed: true, limit: -1, current: currentCount, plan };
  }

  return {
    allowed: currentCount < limit,
    limit,
    current: currentCount,
    plan,
  };
}
