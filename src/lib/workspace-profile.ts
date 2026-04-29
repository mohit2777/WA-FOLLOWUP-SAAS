import { Prisma } from "@prisma/client";

export interface WorkspaceBusinessProfile {
  description?: string;
  businessType?: string;
  targetAudience?: string;
  offerSummary?: string;
  valueProposition?: string;
  toneGuidelines?: string;
  bookingInstructions?: string;
  escalationInstructions?: string;
  prohibitedClaims: string[];
  supportedLanguages: string[];
  timezone?: string;
}

export interface WorkspaceOrchestrationProfile {
  useLeadMemory: boolean;
  useKnowledgeBase: boolean;
  useBusinessAssets: boolean;
  useTemporalContext: boolean;
  requireApprovedTemplateOutside24h: boolean;
}

export interface WorkspaceWhatsAppQualificationProfile {
  enabled: boolean;
  allowKnowledgeBaseLookup: boolean;
  allowAssetSelection: boolean;
  allowAutoBooking: boolean;
  allowSequenceEnrollment: boolean;
  allowHumanHandoff: boolean;
  allowCrmSyncOnQualified: boolean;
}

export interface WorkspaceWhatsAppFollowUpProfile {
  enabled: boolean;
  allowAiGeneratedFreeText: boolean;
  allowTemplateVariableGeneration: boolean;
  allowAssetSelection: boolean;
  allowTemplateSendOutside24h: boolean;
  allowHumanHandoff: boolean;
}

export interface WorkspaceVapiVoiceProfile {
  enabled: boolean;
  allowKnowledgeBaseTool: boolean;
  allowBookingTool: boolean;
  allowHumanHandoffTool: boolean;
  allowLeadStatusTool: boolean;
  allowEndCallTool: boolean;
}

export interface WorkspaceAgentArchitecture {
  orchestration: WorkspaceOrchestrationProfile;
  whatsappQualification: WorkspaceWhatsAppQualificationProfile;
  whatsappFollowUp: WorkspaceWhatsAppFollowUpProfile;
  vapiVoice: WorkspaceVapiVoiceProfile;
}

export type WorkspaceVapiManagementMode =
  | "managed_in_app"
  | "managed_in_vapi";

export type WorkspaceAgentArchitectureInput = Partial<{
  orchestration: Partial<WorkspaceOrchestrationProfile>;
  whatsappQualification: Partial<WorkspaceWhatsAppQualificationProfile>;
  whatsappFollowUp: Partial<WorkspaceWhatsAppFollowUpProfile>;
  vapiVoice: Partial<WorkspaceVapiVoiceProfile>;
}>;

type WorkspaceMetadataShape = {
  description?: unknown;
  businessProfile?: unknown;
  agentArchitecture?: unknown;
  vapiManagementMode?: unknown;
};

const EMPTY_PROFILE: WorkspaceBusinessProfile = {
  prohibitedClaims: [],
  supportedLanguages: [],
};

const DEFAULT_AGENT_ARCHITECTURE: WorkspaceAgentArchitecture = {
  orchestration: {
    useLeadMemory: true,
    useKnowledgeBase: true,
    useBusinessAssets: true,
    useTemporalContext: true,
    requireApprovedTemplateOutside24h: true,
  },
  whatsappQualification: {
    enabled: true,
    allowKnowledgeBaseLookup: true,
    allowAssetSelection: true,
    allowAutoBooking: true,
    allowSequenceEnrollment: true,
    allowHumanHandoff: true,
    allowCrmSyncOnQualified: true,
  },
  whatsappFollowUp: {
    enabled: true,
    allowAiGeneratedFreeText: true,
    allowTemplateVariableGeneration: true,
    allowAssetSelection: true,
    allowTemplateSendOutside24h: true,
    allowHumanHandoff: true,
  },
  vapiVoice: {
    enabled: true,
    allowKnowledgeBaseTool: true,
    allowBookingTool: true,
    allowHumanHandoffTool: true,
    allowLeadStatusTool: true,
    allowEndCallTool: true,
  },
};

const DEFAULT_VAPI_MANAGEMENT_MODE: WorkspaceVapiManagementMode =
  "managed_in_app";

export function getWorkspaceDescription(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return "";
  }

  const description = (metadata as Record<string, unknown>).description;
  return typeof description === "string" ? description : "";
}

export function getWorkspaceBusinessProfile(
  metadata: unknown
): WorkspaceBusinessProfile {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return { ...EMPTY_PROFILE };
  }

  const rawProfile = (metadata as WorkspaceMetadataShape).businessProfile;
  if (!rawProfile || typeof rawProfile !== "object" || Array.isArray(rawProfile)) {
    return {
      ...EMPTY_PROFILE,
      description: getWorkspaceDescription(metadata) || undefined,
    };
  }

  const profile = rawProfile as Record<string, unknown>;
  const description = getWorkspaceDescription(metadata);

  return {
    description: description || readString(profile.description),
    businessType: readString(profile.businessType),
    targetAudience: readString(profile.targetAudience),
    offerSummary: readString(profile.offerSummary),
    valueProposition: readString(profile.valueProposition),
    toneGuidelines: readString(profile.toneGuidelines),
    bookingInstructions: readString(profile.bookingInstructions),
    escalationInstructions: readString(profile.escalationInstructions),
    prohibitedClaims: readStringArray(profile.prohibitedClaims),
    supportedLanguages: readStringArray(profile.supportedLanguages),
    timezone: readString(profile.timezone),
  };
}

export function getWorkspaceAgentArchitecture(
  metadata: unknown
): WorkspaceAgentArchitecture {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return structuredClone(DEFAULT_AGENT_ARCHITECTURE);
  }

  const rawArchitecture = (metadata as WorkspaceMetadataShape).agentArchitecture;
  if (
    !rawArchitecture ||
    typeof rawArchitecture !== "object" ||
    Array.isArray(rawArchitecture)
  ) {
    return structuredClone(DEFAULT_AGENT_ARCHITECTURE);
  }

  const architecture = rawArchitecture as Record<string, unknown>;

  return {
    orchestration: {
      ...DEFAULT_AGENT_ARCHITECTURE.orchestration,
      ...normalizeOrchestrationProfile(architecture.orchestration),
    },
    whatsappQualification: {
      ...DEFAULT_AGENT_ARCHITECTURE.whatsappQualification,
      ...normalizeWhatsAppQualificationProfile(
        architecture.whatsappQualification
      ),
    },
    whatsappFollowUp: {
      ...DEFAULT_AGENT_ARCHITECTURE.whatsappFollowUp,
      ...normalizeWhatsAppFollowUpProfile(architecture.whatsappFollowUp),
    },
    vapiVoice: {
      ...DEFAULT_AGENT_ARCHITECTURE.vapiVoice,
      ...normalizeVapiVoiceProfile(architecture.vapiVoice),
    },
  };
}

export function getWorkspaceVapiManagementMode(
  metadata: unknown
): WorkspaceVapiManagementMode {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return DEFAULT_VAPI_MANAGEMENT_MODE;
  }

  const mode = (metadata as WorkspaceMetadataShape).vapiManagementMode;
  return normalizeVapiManagementMode(mode);
}

export function mergeWorkspaceMetadataWithBusinessProfile(input: {
  existingMetadata: Prisma.JsonValue | null;
  description?: string | null;
  businessProfile?: Partial<WorkspaceBusinessProfile> | null;
  agentArchitecture?: WorkspaceAgentArchitectureInput | null;
  vapiManagementMode?: WorkspaceVapiManagementMode | null;
}) {
  const baseMetadata =
    input.existingMetadata &&
    typeof input.existingMetadata === "object" &&
    !Array.isArray(input.existingMetadata)
      ? { ...(input.existingMetadata as Record<string, unknown>) }
      : {};

  const nextDescription =
    typeof input.description === "string" ? input.description.trim() : undefined;
  if (nextDescription !== undefined) {
    if (nextDescription) {
      baseMetadata.description = nextDescription;
    } else {
      delete baseMetadata.description;
    }
  }

  if (input.businessProfile) {
    const currentProfile = getWorkspaceBusinessProfile(baseMetadata);
    const mergedProfile: WorkspaceBusinessProfile = {
      ...currentProfile,
      ...normalizeBusinessProfile(input.businessProfile),
    };

    if (nextDescription !== undefined) {
      mergedProfile.description = nextDescription || undefined;
    }

    const compactProfile = compactBusinessProfile(mergedProfile);
    if (Object.keys(compactProfile).length > 0) {
      baseMetadata.businessProfile = compactProfile;
    } else {
      delete baseMetadata.businessProfile;
    }
  }

  if (input.agentArchitecture) {
    const currentArchitecture = getWorkspaceAgentArchitecture(baseMetadata);
    const mergedArchitecture = mergeAgentArchitecture(
      currentArchitecture,
      input.agentArchitecture
    );
    baseMetadata.agentArchitecture = mergedArchitecture;
  }

  if (input.vapiManagementMode) {
    baseMetadata.vapiManagementMode = normalizeVapiManagementMode(
      input.vapiManagementMode
    );
  }

  return baseMetadata as Prisma.InputJsonValue;
}

export function normalizeBusinessProfile(
  profile: Partial<WorkspaceBusinessProfile> | null | undefined
): WorkspaceBusinessProfile {
  return {
    description: cleanOptionalString(profile?.description),
    businessType: cleanOptionalString(profile?.businessType),
    targetAudience: cleanOptionalString(profile?.targetAudience),
    offerSummary: cleanOptionalString(profile?.offerSummary),
    valueProposition: cleanOptionalString(profile?.valueProposition),
    toneGuidelines: cleanOptionalString(profile?.toneGuidelines),
    bookingInstructions: cleanOptionalString(profile?.bookingInstructions),
    escalationInstructions: cleanOptionalString(profile?.escalationInstructions),
    prohibitedClaims: cleanStringArray(profile?.prohibitedClaims),
    supportedLanguages: cleanStringArray(profile?.supportedLanguages),
    timezone: cleanOptionalString(profile?.timezone),
  };
}

export function normalizeAgentArchitecture(
  input: WorkspaceAgentArchitectureInput | null | undefined
): WorkspaceAgentArchitecture {
  return mergeAgentArchitecture(
    structuredClone(DEFAULT_AGENT_ARCHITECTURE),
    input || {}
  );
}

function mergeAgentArchitecture(
  current: WorkspaceAgentArchitecture,
  patch: WorkspaceAgentArchitectureInput
): WorkspaceAgentArchitecture {
  return {
    orchestration: {
      ...current.orchestration,
      ...normalizeOrchestrationProfile(patch.orchestration),
    },
    whatsappQualification: {
      ...current.whatsappQualification,
      ...normalizeWhatsAppQualificationProfile(patch.whatsappQualification),
    },
    whatsappFollowUp: {
      ...current.whatsappFollowUp,
      ...normalizeWhatsAppFollowUpProfile(patch.whatsappFollowUp),
    },
    vapiVoice: {
      ...current.vapiVoice,
      ...normalizeVapiVoiceProfile(patch.vapiVoice),
    },
  };
}

function compactBusinessProfile(profile: WorkspaceBusinessProfile) {
  const entries = Object.entries(profile).filter(([, value]) => {
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    return typeof value === "string" ? Boolean(value.trim()) : Boolean(value);
  });

  return Object.fromEntries(entries);
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function cleanOptionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function cleanStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function cleanBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}

function normalizeOrchestrationProfile(
  value: unknown
): Partial<WorkspaceOrchestrationProfile> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const profile = value as Record<string, unknown>;
  return stripUndefined({
    useLeadMemory: cleanBoolean(profile.useLeadMemory),
    useKnowledgeBase: cleanBoolean(profile.useKnowledgeBase),
    useBusinessAssets: cleanBoolean(profile.useBusinessAssets),
    useTemporalContext: cleanBoolean(profile.useTemporalContext),
    requireApprovedTemplateOutside24h: cleanBoolean(
      profile.requireApprovedTemplateOutside24h
    ),
  });
}

function normalizeWhatsAppQualificationProfile(
  value: unknown
): Partial<WorkspaceWhatsAppQualificationProfile> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const profile = value as Record<string, unknown>;
  return stripUndefined({
    enabled: cleanBoolean(profile.enabled),
    allowKnowledgeBaseLookup: cleanBoolean(profile.allowKnowledgeBaseLookup),
    allowAssetSelection: cleanBoolean(profile.allowAssetSelection),
    allowAutoBooking: cleanBoolean(profile.allowAutoBooking),
    allowSequenceEnrollment: cleanBoolean(profile.allowSequenceEnrollment),
    allowHumanHandoff: cleanBoolean(profile.allowHumanHandoff),
    allowCrmSyncOnQualified: cleanBoolean(profile.allowCrmSyncOnQualified),
  });
}

function normalizeWhatsAppFollowUpProfile(
  value: unknown
): Partial<WorkspaceWhatsAppFollowUpProfile> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const profile = value as Record<string, unknown>;
  return stripUndefined({
    enabled: cleanBoolean(profile.enabled),
    allowAiGeneratedFreeText: cleanBoolean(profile.allowAiGeneratedFreeText),
    allowTemplateVariableGeneration: cleanBoolean(
      profile.allowTemplateVariableGeneration
    ),
    allowAssetSelection: cleanBoolean(profile.allowAssetSelection),
    allowTemplateSendOutside24h: cleanBoolean(
      profile.allowTemplateSendOutside24h
    ),
    allowHumanHandoff: cleanBoolean(profile.allowHumanHandoff),
  });
}

function normalizeVapiVoiceProfile(
  value: unknown
): Partial<WorkspaceVapiVoiceProfile> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const profile = value as Record<string, unknown>;
  return stripUndefined({
    enabled: cleanBoolean(profile.enabled),
    allowKnowledgeBaseTool: cleanBoolean(profile.allowKnowledgeBaseTool),
    allowBookingTool: cleanBoolean(profile.allowBookingTool),
    allowHumanHandoffTool: cleanBoolean(profile.allowHumanHandoffTool),
    allowLeadStatusTool: cleanBoolean(profile.allowLeadStatusTool),
    allowEndCallTool: cleanBoolean(profile.allowEndCallTool),
  });
}

function normalizeVapiManagementMode(
  value: unknown
): WorkspaceVapiManagementMode {
  return value === "managed_in_vapi"
    ? "managed_in_vapi"
    : DEFAULT_VAPI_MANAGEMENT_MODE;
}

function stripUndefined<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined)
  ) as Partial<T>;
}
