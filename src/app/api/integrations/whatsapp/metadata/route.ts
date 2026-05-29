import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import {
  listMetaPhoneNumbers,
  listMetaTemplates,
} from "@/lib/integration-metadata";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { normalizeWhatsAppProvider } from "@/lib/whatsapp";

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

  const [config, localTemplates] = await Promise.all([
    prisma.whatsAppConfig.findUnique({
      where: { workspaceId: membership.workspaceId },
      select: {
        provider: true,
        accessToken: true,
        businessAccountId: true,
        phoneNumberId: true,
      },
    }),
    prisma.whatsAppTemplate.findMany({
      where: { workspaceId: membership.workspaceId },
      select: { name: true },
    }),
  ]);

  if (!config || normalizeWhatsAppProvider(config.provider) !== "META") {
    return NextResponse.json(
      { error: "Meta metadata discovery is only available for Meta WhatsApp configurations." },
      { status: 400 }
    );
  }

  if (!config.accessToken || !config.businessAccountId) {
    return NextResponse.json(
      { error: "WhatsApp access token and business account ID are not saved yet." },
      { status: 400 }
    );
  }

  return loadMetadata({
    accessToken: config.accessToken,
    businessAccountId: config.businessAccountId,
    currentPhoneNumberId: config.phoneNumberId || null,
    localTemplateNames: new Set(localTemplates.map((template) => template.name)),
  });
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
  const accessToken =
    typeof body.accessToken === "string" && body.accessToken.trim()
      ? body.accessToken.trim()
      : null;
  const businessAccountId =
    typeof body.businessAccountId === "string" && body.businessAccountId.trim()
      ? body.businessAccountId.trim()
      : null;

  if (!accessToken || !businessAccountId) {
    return NextResponse.json(
      {
        error:
          "WhatsApp access token and business account ID are required to load metadata.",
      },
      { status: 400 }
    );
  }

  const localTemplates = await prisma.whatsAppTemplate.findMany({
    where: { workspaceId: membership.workspaceId },
    select: { name: true },
  });

  return loadMetadata({
    accessToken,
    businessAccountId,
    currentPhoneNumberId: null,
    localTemplateNames: new Set(localTemplates.map((template) => template.name)),
  });
}

async function loadMetadata(input: {
  accessToken: string;
  businessAccountId: string;
  currentPhoneNumberId: string | null;
  localTemplateNames: Set<string>;
}) {
  try {
    const [phoneNumbers, templates] = await Promise.all([
      listMetaPhoneNumbers({
        accessToken: input.accessToken,
        businessAccountId: input.businessAccountId,
      }),
      listMetaTemplates({
        accessToken: input.accessToken,
        businessAccountId: input.businessAccountId,
      }),
    ]);

    return NextResponse.json({
      phoneNumbers,
      templates: templates.map((template) => ({
        ...template,
        existsLocally: input.localTemplateNames.has(template.name),
      })),
      currentPhoneNumberId: input.currentPhoneNumberId,
      currentBusinessAccountId: input.businessAccountId,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load WhatsApp metadata",
      },
      { status: 500 }
    );
  }
}
