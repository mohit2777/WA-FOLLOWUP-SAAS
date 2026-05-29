import { prisma } from "@/lib/db";
import { normalizeAICallingProvider } from "@/lib/ai-calling";
import {
  SequenceDefinitionInput,
  SequenceValidationResult,
  SequenceValidationIssue,
  validateSequenceDefinition,
  toDbNodeType,
} from "@/lib/sequences/validation";
import {
  getWorkspaceAgentArchitecture,
  getWorkspaceVapiManagementMode,
} from "@/lib/workspace-profile";
import { hasUsableWhatsAppSendConfig } from "@/lib/whatsapp";

function mergeValidation(
  base: SequenceValidationResult,
  extraErrors: SequenceValidationIssue[],
  extraWarnings: SequenceValidationIssue[]
): SequenceValidationResult {
  return {
    ...base,
    isValid: base.errors.length + extraErrors.length === 0,
    errors: [...base.errors, ...extraErrors],
    warnings: [...base.warnings, ...extraWarnings],
  };
}

export async function validateSequenceActivationForWorkspace(
  workspaceId: string,
  definition: SequenceDefinitionInput
) {
  const base = validateSequenceDefinition(definition);
  const extraErrors: SequenceValidationIssue[] = [];
  const extraWarnings: SequenceValidationIssue[] = [];

  const flowNodes = Array.isArray(definition.flowData?.nodes)
    ? definition.flowData?.nodes
    : Array.isArray(definition.nodes)
      ? definition.nodes
      : [];

  const typedNodes = flowNodes
    .map((rawNode) => (rawNode && typeof rawNode === "object" ? (rawNode as Record<string, any>) : null))
    .filter((node): node is Record<string, any> => Boolean(node));

  const messageNodes = typedNodes.filter((node) => {
    const type = toDbNodeType(node.type);
    return type === "SEND_MESSAGE" || type === "SCHEDULED_MESSAGE";
  });
  const aiCallNodes = typedNodes.filter((node) => toDbNodeType(node.type) === "AI_CALL");
  const templateIds = Array.from(
    new Set(
      messageNodes
        .map((node) =>
          node.data && typeof node.data === "object"
            ? (node.data as Record<string, any>).templateId
            : null
        )
        .filter(
          (templateId): templateId is string =>
            typeof templateId === "string" && templateId.trim().length > 0
        )
    )
  );

  const [whatsAppConfig, vapiConfig, workspace, templates] = await Promise.all([
    messageNodes.length > 0
      ? prisma.whatsAppConfig.findUnique({
          where: { workspaceId },
          select: {
            provider: true,
            accessToken: true,
            phoneNumberId: true,
            ycloudApiKey: true,
            ycloudFromPhone: true,
          },
        })
      : Promise.resolve(null),
    aiCallNodes.length > 0
      ? prisma.vapiConfig.findUnique({
          where: { workspaceId },
          select: {
            apiKey: true,
            assistantId: true,
            callingProvider: true,
            isActive: true,
            phoneNumberId: true,
            bolnaApiKey: true,
            bolnaAgentId: true,
            bolnaFromPhoneNumber: true,
          },
        })
      : Promise.resolve(null),
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { metadata: true },
    }),
    templateIds.length > 0
      ? prisma.whatsAppTemplate.findMany({
          where: {
            workspaceId,
            id: { in: templateIds },
          },
          select: {
            id: true,
            status: true,
            displayName: true,
            name: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const architecture = getWorkspaceAgentArchitecture(workspace?.metadata);

  if (messageNodes.length > 0) {
    if (!architecture.whatsappFollowUp.enabled) {
      extraErrors.push({
        code: "whatsapp-follow-up-disabled",
        message:
          "This sequence contains WhatsApp follow-up nodes, but the WhatsApp follow-up agent is disabled in Settings.",
      });
    }

    if (!hasUsableWhatsAppSendConfig(whatsAppConfig)) {
      extraErrors.push({
        code: "whatsapp-not-configured",
        message:
          "Configure an active WhatsApp send provider before activating a sequence that sends messages.",
      });
    }
  }

  if (aiCallNodes.length > 0) {
    const callingProvider = normalizeAICallingProvider(
      vapiConfig?.callingProvider
    );

    if (!architecture.vapiVoice.enabled) {
      extraErrors.push({
        code: "vapi-voice-disabled",
        message:
          "This sequence contains AI Call nodes, but AI voice calling is disabled in Settings.",
      });
    }

    if (
      callingProvider === "BOLNA" &&
      (!vapiConfig?.isActive ||
        !vapiConfig.bolnaApiKey ||
        !vapiConfig.bolnaAgentId ||
        !vapiConfig.bolnaFromPhoneNumber)
    ) {
      extraErrors.push({
        code: "bolna-not-configured",
        message:
          "Configure an active Bolna.ai API key, Agent ID, and outbound phone number before activating a sequence with AI Call nodes.",
      });
    }

    if (
      callingProvider === "VAPI" &&
      (!vapiConfig?.isActive || !vapiConfig.apiKey || !vapiConfig.phoneNumberId)
    ) {
      extraErrors.push({
        code: "vapi-not-configured",
        message:
          "Configure an active Vapi API key and phone number before activating a sequence with AI Call nodes.",
      });
    }

    if (
      callingProvider === "VAPI" &&
      vapiConfig?.isActive &&
      getWorkspaceVapiManagementMode(workspace?.metadata) === "managed_in_vapi" &&
      !vapiConfig.assistantId
    ) {
      extraErrors.push({
        code: "vapi-assistant-missing",
        message:
          "Manual Vapi mode is enabled, so you need to save a Vapi Assistant ID before activating AI Call nodes.",
      });
    }
  }

  if (templateIds.length > 0) {
    const templatesById = new Map(templates.map((template) => [template.id, template]));

    for (const node of messageNodes) {
      const data =
        node.data && typeof node.data === "object"
          ? (node.data as Record<string, any>)
          : {};
      const templateId = typeof data.templateId === "string" ? data.templateId : null;
      if (!templateId) {
        continue;
      }

      const template = templatesById.get(templateId);
      if (!template) {
        extraErrors.push({
          code: "template-missing",
          message: `The selected template "${data.templateDisplayName || data.templateName || templateId}" no longer exists.`,
          nodeId: typeof node.id === "string" ? node.id : undefined,
        });
        continue;
      }

      if (template.status === "REJECTED" || template.status === "DISABLED") {
        extraErrors.push({
          code: "template-unusable",
          message: `Template "${template.displayName || template.name}" is ${template.status.toLowerCase()} and cannot be used by an active sequence.`,
          nodeId: typeof node.id === "string" ? node.id : undefined,
        });
      } else if (template.status !== "APPROVED") {
        extraWarnings.push({
          code: "template-not-yet-approved",
          message: `Template "${template.displayName || template.name}" is ${template.status.toLowerCase()}, so delivery may fail until Meta approves it.`,
          nodeId: typeof node.id === "string" ? node.id : undefined,
        });
      }
    }
  }

  return mergeValidation(base, extraErrors, extraWarnings);
}
