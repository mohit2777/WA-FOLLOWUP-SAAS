import { NextRequest, NextResponse } from "next/server";

import {
  authorizeSimulationRequest,
  requireSimulatorActor,
} from "@/lib/test-simulator/auth";
import { handleCheckStatus } from "@/lib/test-simulator/inspection";
import { handleDemoConversation } from "@/lib/test-simulator/demo-conversation";
import { handleFullCustomerJourney } from "@/lib/test-simulator/full-customer-journey";
import { handleSequenceSmokeTest } from "@/lib/test-simulator/sequence-smoke";
import { handleVapiSimulation } from "@/lib/test-simulator/vapi";
import { handleWhatsAppSimulation } from "@/lib/test-simulator/whatsapp";

export async function POST(req: NextRequest) {
  const actor = await requireSimulatorActor();
  if (!actor) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { type } = body as { type?: string };

    if (!type) {
      return NextResponse.json(
        { error: "Missing simulation type" },
        { status: 400 }
      );
    }

    const authorizationError = await authorizeSimulationRequest(
      actor,
      type,
      body as Record<string, unknown>
    );
    if (authorizationError) {
      return authorizationError;
    }

    switch (type) {
      case "whatsapp_message":
        return handleWhatsAppSimulation(body);
      case "vapi_call":
        return handleVapiSimulation(body);
      case "demo_conversation":
        return handleDemoConversation(body);
      case "full_customer_journey":
        return handleFullCustomerJourney(body);
      case "sequence_smoke_test":
        return handleSequenceSmokeTest(body);
      case "check_status":
        return handleCheckStatus(body);
      default:
        return NextResponse.json(
          { error: `Unknown simulation type: ${type}` },
          { status: 400 }
        );
    }
  } catch (error: any) {
    console.error("Simulation error:", error);
    return NextResponse.json(
      { error: error.message || "Simulation failed" },
      { status: 500 }
    );
  }
}
