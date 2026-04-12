import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY environment variable is not set. Billing features require a valid Stripe key.");
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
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

export const TRIAL_DAYS = 14;

export const PLANS: Record<string, PlanConfig> = {
  trial: {
    name: "Trial",
    stripePriceIdMonthly: "",
    stripePriceIdYearly: "",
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
      "14-day full access",
      "500 leads",
      "10 sequences",
      "100 AI calls/month",
      "1,000 WhatsApp messages/month",
      "3 team members",
      "All features included",
    ],
  },
  growth: {
    name: "Growth",
    stripePriceIdMonthly: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_STARTER_YEARLY_PRICE_ID || "",
    limits: {
      leads: 1000,
      sequences: 20,
      teamMembers: 5,
      aiCallsPerMonth: 250,
      whatsappMessagesPerMonth: 5000,
      knowledgeBases: 5,
      phoneNumbers: 2,
    },
    features: [
      "1,000 leads",
      "20 sequences",
      "250 AI calls/month",
      "5,000 WhatsApp messages/month",
      "5 team members",
      "2 phone numbers",
      "CRM integration",
      "ROI analytics",
      "Priority support",
    ],
  },
  professional: {
    name: "Professional",
    stripePriceIdMonthly: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_PRO_YEARLY_PRICE_ID || "",
    limits: {
      leads: 10000,
      sequences: 100,
      teamMembers: 15,
      aiCallsPerMonth: 1000,
      whatsappMessagesPerMonth: 25000,
      knowledgeBases: 20,
      phoneNumbers: 5,
    },
    features: [
      "10,000 leads",
      "100 sequences",
      "1,000 AI calls/month",
      "25,000 WhatsApp messages/month",
      "15 team members",
      "5 phone numbers",
      "CRM integration",
      "API access",
      "ROI analytics",
      "Advanced analytics",
      "Priority support",
    ],
  },
  enterprise: {
    name: "Enterprise",
    stripePriceIdMonthly: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID || "",
    stripePriceIdYearly: process.env.STRIPE_ENTERPRISE_YEARLY_PRICE_ID || "",
    limits: {
      leads: -1,
      sequences: -1,
      teamMembers: -1,
      aiCallsPerMonth: -1,
      whatsappMessagesPerMonth: -1,
      knowledgeBases: -1,
      phoneNumbers: 20,
    },
    features: [
      "Unlimited leads",
      "Unlimited sequences",
      "Unlimited AI calls",
      "Unlimited WhatsApp messages",
      "Unlimited team members",
      "20 phone numbers",
      "CRM integration",
      "API access",
      "ROI analytics",
      "Advanced analytics",
      "Dedicated support",
      "Custom onboarding",
      "White-glove setup",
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
      plan: "trial",
      status: "active",
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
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

  const APP_URL = process.env.NEXTAUTH_URL;
  if (!APP_URL) throw new Error("NEXTAUTH_URL environment variable is not set");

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

  const APP_URL = process.env.NEXTAUTH_URL;
  if (!APP_URL) throw new Error("NEXTAUTH_URL environment variable is not set");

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

  if (!subscription) {
    return "trial";
  }

  // Handle trial expiry
  if (subscription.plan === "trial" || subscription.plan === "free") {
    if (subscription.trialEndsAt && new Date(subscription.trialEndsAt) < new Date()) {
      return "expired";
    }
    return "trial";
  }

  if (subscription.status !== "active") {
    return "expired";
  }

  return subscription.plan;
}

export interface TrialInfo {
  isTrialing: boolean;
  isExpired: boolean;
  daysRemaining: number;
  trialEndsAt: Date | null;
  plan: string;
}

export async function getTrialInfo(workspaceId: string): Promise<TrialInfo> {
  const { prisma } = await import("@/lib/db");

  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
  });

  const plan = await getWorkspacePlan(workspaceId);

  if (plan !== "trial" && plan !== "expired") {
    return { isTrialing: false, isExpired: false, daysRemaining: 0, trialEndsAt: null, plan };
  }

  const trialEndsAt = subscription?.trialEndsAt ? new Date(subscription.trialEndsAt) : null;
  const now = new Date();
  const daysRemaining = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : TRIAL_DAYS;

  return {
    isTrialing: plan === "trial",
    isExpired: plan === "expired",
    daysRemaining,
    trialEndsAt,
    plan,
  };
}

export async function createTrialSubscription(workspaceId: string): Promise<void> {
  const { prisma } = await import("@/lib/db");

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

  await prisma.subscription.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      stripeCustomerId: `trial_${workspaceId}`,
      plan: "trial",
      status: "active",
      trialEndsAt,
    },
    update: {},
  });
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
