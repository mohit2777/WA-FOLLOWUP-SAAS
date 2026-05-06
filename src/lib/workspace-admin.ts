import type { Prisma, PrismaClient } from "@prisma/client";

type WorkspaceDbClient = PrismaClient | Prisma.TransactionClient;

export async function deleteWorkspaceCascade(
  db: WorkspaceDbClient,
  workspaceId: string
) {
  await db.agentTurnTrace.deleteMany({ where: { workspaceId } });
  await db.message.deleteMany({ where: { conversation: { workspaceId } } });
  await db.outboundMessage.deleteMany({ where: { workspaceId } });
  await db.providerEvent.deleteMany({ where: { workspaceId } });
  await db.automationJob.deleteMany({ where: { workspaceId } });
  await db.leadAutomationState.deleteMany({ where: { workspaceId } });
  await db.leadTimelineEvent.deleteMany({ where: { workspaceId } });
  await db.leadMemory.deleteMany({ where: { workspaceId } });
  await db.conversation.deleteMany({ where: { workspaceId } });
  await db.booking.deleteMany({ where: { workspaceId } });
  await db.callLog.deleteMany({ where: { lead: { workspaceId } } });
  await db.sequenceEnrollment.deleteMany({ where: { sequence: { workspaceId } } });
  await db.sequenceNode.deleteMany({ where: { sequence: { workspaceId } } });
  await db.sequence.deleteMany({ where: { workspaceId } });
  await db.documentChunk.deleteMany({ where: { document: { knowledgeBase: { workspaceId } } } });
  await db.knowledgeDocument.deleteMany({ where: { knowledgeBase: { workspaceId } } });
  await db.knowledgeBase.deleteMany({ where: { workspaceId } });
  await db.crmSyncLog.deleteMany({ where: { workspaceId } });
  await db.lead.deleteMany({ where: { workspaceId } });
  await db.whatsAppTemplateLearning.deleteMany({ where: { workspaceId } });
  await db.whatsAppTemplate.deleteMany({ where: { workspaceId } });
  await db.whatsAppTokenRenewalLog.deleteMany({ where: { workspaceId } });
  await db.businessAsset.deleteMany({ where: { workspaceId } });
  await db.crmConfig.deleteMany({ where: { workspaceId } });
  await db.whatsAppConfig.deleteMany({ where: { workspaceId } });
  await db.vapiConfig.deleteMany({ where: { workspaceId } });
  await db.aIConfig.deleteMany({ where: { workspaceId } });
  await db.calendarConfig.deleteMany({ where: { workspaceId } });
  await db.workspaceInvitation.deleteMany({ where: { workspaceId } });
  await db.notificationPreference.deleteMany({ where: { workspaceId } });
  await db.workspaceMember.deleteMany({ where: { workspaceId } });
  await db.auditLog.deleteMany({ where: { workspaceId } });
  await db.subscription.deleteMany({ where: { workspaceId } });
  await db.usageRecord.deleteMany({ where: { workspaceId } });
  await db.apiKey.deleteMany({ where: { workspaceId } });
  await db.workspace.delete({ where: { id: workspaceId } });
}
