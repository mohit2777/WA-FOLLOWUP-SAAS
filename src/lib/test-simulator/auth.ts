import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { hasWorkspaceRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export type SimulationType =
  | "whatsapp_message"
  | "vapi_call"
  | "demo_conversation"
  | "full_customer_journey"
  | "sequence_smoke_test"
  | "check_status";

export type SimulatorActor = {
  userId: string;
  isSuperAdmin: boolean;
};

const ADVANCED_PRODUCTION_SIMULATION_TYPES = new Set<SimulationType>([
  "full_customer_journey",
  "sequence_smoke_test",
]);

export function isProduction() {
  return process.env.NODE_ENV === "production";
}

function isAdvancedProductionSimulationType(type: string): type is SimulationType {
  return ADVANCED_PRODUCTION_SIMULATION_TYPES.has(type as SimulationType);
}

function isAdvancedProductionSimulationEnabled() {
  return process.env.ENABLE_PRODUCTION_ADVANCED_SIMULATOR === "true";
}

export async function requireSimulatorActor() {
  if (
    !isProduction() &&
    process.env.ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS === "true"
  ) {
    return {
      userId: "local-pipeline-test",
      isSuperAdmin: true,
    } satisfies SimulatorActor;
  }

  const user = await getCurrentUser();
  if (!user?.id) {
    return null;
  }

  return {
    userId: user.id,
    isSuperAdmin: Boolean((user as any).isSuperAdmin),
  } satisfies SimulatorActor;
}

async function resolveWorkspaceIdForAuthorization(body: {
  workspaceId?: string;
  leadId?: string;
}) {
  if (body.workspaceId) {
    return String(body.workspaceId);
  }

  if (body.leadId) {
    const lead = await prisma.lead.findUnique({
      where: { id: String(body.leadId) },
      select: { workspaceId: true },
    });
    return lead?.workspaceId || null;
  }

  return null;
}

async function assertSimulationAccess(
  actor: SimulatorActor,
  workspaceId: string
) {
  if (actor.isSuperAdmin) {
    return true;
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: actor.userId,
      },
    },
    select: { role: true },
  });

  return hasWorkspaceRole(membership?.role, "ADMIN");
}

export async function authorizeSimulationRequest(
  actor: SimulatorActor,
  type: string,
  body: Record<string, unknown>
) {
  if (isProduction() && isAdvancedProductionSimulationType(type)) {
    if (!isAdvancedProductionSimulationEnabled()) {
      return NextResponse.json(
        {
          error:
            "Advanced simulator flows are disabled in production. Basic WhatsApp, Vapi, and status simulations remain available.",
        },
        { status: 403 }
      );
    }
  }

  const workspaceId = await resolveWorkspaceIdForAuthorization({
    workspaceId:
      typeof body.workspaceId === "string" ? String(body.workspaceId) : undefined,
    leadId: typeof body.leadId === "string" ? String(body.leadId) : undefined,
  });

  if (isProduction() && !workspaceId && type !== "check_status") {
    return NextResponse.json(
      {
        error:
          "workspaceId is required for production simulator runs so access can be verified safely.",
      },
      { status: 400 }
    );
  }

  if (workspaceId) {
    const allowed = await assertSimulationAccess(actor, workspaceId);
    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "You need admin access to the target workspace before using the protected simulator.",
        },
        { status: 403 }
      );
    }

    body.workspaceId = workspaceId;
  }

  return null;
}
