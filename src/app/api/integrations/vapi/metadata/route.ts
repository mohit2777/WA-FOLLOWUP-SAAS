import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import {
  getVapiAssistantMetadata,
  listVapiAssistants,
  listVapiPhoneNumbers,
  listVapiTools,
  type VapiAssistantFieldOptions,
  type VapiAssistantMetadataSummary,
  type VapiPhoneNumberSummary,
} from "@/lib/integration-metadata";
import {
  getWorkspaceMembershipWithRole,
  requireSuperAdminApiAccess,
} from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { VAPI_PROMPT_VARIABLE_GROUPS } from "@/lib/vapi-placeholders";

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function findLinkedAssistantId(
  phoneNumbers: VapiPhoneNumberSummary[],
  phoneNumberId?: string | null
) {
  const selectedPhoneNumber = phoneNumbers.find(
    (phoneNumber) => phoneNumber.id === phoneNumberId
  );

  return selectedPhoneNumber?.assistantId || null;
}

function createEmptyFieldOptions(): VapiAssistantFieldOptions {
  return {
    modelProviders: [],
    modelNames: [],
    modelNamesByProvider: {},
    voiceProviders: [],
    voiceIds: [],
    voiceIdsByProvider: {},
    transcriberProviders: [],
    transcriberModels: [],
    transcriberModelsByProvider: {},
    languages: [],
    languagesByTranscriberProvider: {},
  };
}

function mergeVapiAssistantFieldOptions(
  assistants: Array<VapiAssistantMetadataSummary | null | undefined>
) {
  const options = createEmptyFieldOptions();

  for (const assistant of assistants) {
    if (!assistant) {
      continue;
    }

    addUniqueOption(options.modelProviders, assistant.modelProvider);
    addUniqueOption(options.modelNames, assistant.modelName);
    addUniqueOption(options.voiceProviders, assistant.voiceProvider);
    addUniqueOption(options.voiceIds, assistant.voiceId);
    addUniqueOption(
      options.transcriberProviders,
      assistant.transcriberProvider
    );
    addUniqueOption(options.transcriberModels, assistant.transcriberModel);
    addUniqueOption(options.languages, assistant.language);

    mergeStringList(options.modelProviders, assistant.fieldOptions.modelProviders);
    mergeStringList(options.modelNames, assistant.fieldOptions.modelNames);
    mergeStringMap(
      options.modelNamesByProvider,
      assistant.fieldOptions.modelNamesByProvider
    );
    mergeStringList(options.voiceProviders, assistant.fieldOptions.voiceProviders);
    mergeStringList(options.voiceIds, assistant.fieldOptions.voiceIds);
    mergeStringMap(
      options.voiceIdsByProvider,
      assistant.fieldOptions.voiceIdsByProvider
    );
    mergeStringList(
      options.transcriberProviders,
      assistant.fieldOptions.transcriberProviders
    );
    mergeStringList(
      options.transcriberModels,
      assistant.fieldOptions.transcriberModels
    );
    mergeStringMap(
      options.transcriberModelsByProvider,
      assistant.fieldOptions.transcriberModelsByProvider
    );
    mergeStringList(options.languages, assistant.fieldOptions.languages);
    mergeStringMap(
      options.languagesByTranscriberProvider,
      assistant.fieldOptions.languagesByTranscriberProvider
    );
  }

  return options;
}

function addUniqueOption(list: string[], value?: string | null) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized || list.includes(normalized)) {
    return;
  }

  list.push(normalized);
}

function mergeStringList(target: string[], source?: string[]) {
  for (const value of source || []) {
    addUniqueOption(target, value);
  }
}

function mergeStringMap(
  target: Record<string, string[]>,
  source?: Record<string, string[]>
) {
  for (const [key, values] of Object.entries(source || {})) {
    if (!target[key]) {
      target[key] = [];
    }
    mergeStringList(target[key], values);
  }
}

async function loadVapiMetadata(input: {
  apiKey: string;
  assistantId?: string | null;
  phoneNumberId?: string | null;
}) {
  const [phoneNumbers, tools, assistants] = await Promise.all([
    listVapiPhoneNumbers(input.apiKey),
    listVapiTools(input.apiKey),
    listVapiAssistants(input.apiKey),
  ]);
  const assistantId =
    input.assistantId || findLinkedAssistantId(phoneNumbers, input.phoneNumberId);
  let assistant: VapiAssistantMetadataSummary | null =
    assistants.find((item) => item.id === assistantId) || null;
  let assistantError = null;

  if (assistantId) {
    try {
      assistant = await getVapiAssistantMetadata(input.apiKey, assistantId);
    } catch (error) {
      assistantError =
        error instanceof Error
          ? error.message
          : "Failed to load Vapi assistant metadata";
    }
  }

  return {
    phoneNumbers,
    tools,
    assistants,
    assistant,
    assistantError,
    fieldOptions: mergeVapiAssistantFieldOptions([...assistants, assistant]),
    promptVariableGroups: VAPI_PROMPT_VARIABLE_GROUPS,
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) {
    return superAdminResponse;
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
    const metadata = await loadVapiMetadata({
      apiKey: config.apiKey,
      assistantId: config.assistantId,
      phoneNumberId: config.phoneNumberId,
    });
    return NextResponse.json({
      ...metadata,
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
  const superAdminResponse = requireSuperAdminApiAccess(user);
  if (superAdminResponse) {
    return superAdminResponse;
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
  const draftApiKey = trimOrNull(body.apiKey);
  const savedConfig = draftApiKey
    ? null
    : await prisma.vapiConfig.findUnique({
        where: { workspaceId: membership.workspaceId },
        select: {
          apiKey: true,
          phoneNumberId: true,
          assistantId: true,
        },
      });
  const apiKey = draftApiKey || savedConfig?.apiKey || null;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Vapi API key is required or must already be saved." },
      { status: 400 }
    );
  }

  try {
    const metadata = await loadVapiMetadata({
      apiKey,
      assistantId: trimOrNull(body.assistantId) || savedConfig?.assistantId,
      phoneNumberId:
        trimOrNull(body.phoneNumberId) || savedConfig?.phoneNumberId,
    });
    return NextResponse.json(metadata);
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
