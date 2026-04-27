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

export const TRIAL_DAYS = 0;

const INTERNAL_LIMITS: PlanConfig["limits"] = {
  leads: -1,
  sequences: -1,
  teamMembers: -1,
  aiCallsPerMonth: -1,
  whatsappMessagesPerMonth: -1,
  knowledgeBases: -1,
  phoneNumbers: -1,
};

export const PLANS: Record<string, PlanConfig> = {
  internal: {
    name: "Internal",
    stripePriceIdMonthly: "",
    stripePriceIdYearly: "",
    limits: INTERNAL_LIMITS,
    features: [
      "Single-admin deployment",
      "Per-client workspaces",
      "Unlimited internal usage",
      "UI-managed WhatsApp and Vapi configuration",
    ],
  },
};

export function getStripeClient(): never {
  throw new Error("Stripe billing has been removed from this deployment.");
}

export async function createOrGetStripeCustomer(): Promise<string> {
  throw new Error("Stripe billing has been removed from this deployment.");
}

export async function createCheckoutSession(): Promise<string> {
  throw new Error("Stripe billing has been removed from this deployment.");
}

export async function createPortalSession(): Promise<string> {
  throw new Error("Stripe billing has been removed from this deployment.");
}

export async function getWorkspacePlan(_workspaceId?: string): Promise<string> {
  return "internal";
}

export interface TrialInfo {
  isTrialing: boolean;
  isExpired: boolean;
  daysRemaining: number;
  trialEndsAt: Date | null;
  plan: string;
}

export async function getTrialInfo(): Promise<TrialInfo> {
  return {
    isTrialing: false,
    isExpired: false,
    daysRemaining: 0,
    trialEndsAt: null,
    plan: "internal",
  };
}

export async function createTrialSubscription(): Promise<void> {
  return;
}

export async function checkPlanLimit(
  _workspaceId: string,
  resource: keyof PlanConfig["limits"],
  currentCount: number
): Promise<{ allowed: boolean; limit: number; current: number; plan: string }> {
  return {
    allowed: true,
    limit: INTERNAL_LIMITS[resource],
    current: currentCount,
    plan: "internal",
  };
}
