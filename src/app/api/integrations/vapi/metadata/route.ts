import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { listVapiPhoneNumbers, listVapiTools } from "@/lib/integration-metadata";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const config = await prisma.vapiConfig.findUnique({
    where: { workspaceId: membership.workspaceId },
    select: {
      apiKey: true,
      phoneNumberId: true,
      assistantId: true,
    },
  });

  if (!config?.apiKey) {
    return NextResponse.json(
      { error: "Vapi API key is not saved yet." },
      { status: 400 }
    );
  }

  try {
    const [phoneNumbers, tools] = await Promise.all([
      listVapiPhoneNumbers(config.apiKey),
      listVapiTools(config.apiKey),
    ]);
    return NextResponse.json({
      phoneNumbers,
      tools,
      currentPhoneNumberId: config.phoneNumberId || null,
      currentAssistantId: config.assistantId || null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load Vapi metadata",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return NextResponse.json(
      {
        error:
          error === "Forbidden" ? "Insufficient permissions" : "No workspace",
      },
      { status: error === "Forbidden" ? 403 : 404 }
    );
  }

  const body = await req.json();
  const apiKey =
    typeof body.apiKey === "string" && body.apiKey.trim()
      ? body.apiKey.trim()
      : null;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Vapi API key is required." },
      { status: 400 }
    );
  }

  try {
    const [phoneNumbers, tools] = await Promise.all([
      listVapiPhoneNumbers(apiKey),
      listVapiTools(apiKey),
    ]);
    return NextResponse.json({ phoneNumbers, tools });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load Vapi metadata",
      },
      { status: 500 }
    );
  }
}
