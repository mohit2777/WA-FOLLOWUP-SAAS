import { prisma } from "@/lib/db";
import { getWorkspaceAgentArchitecture } from "@/lib/workspace-profile";

export async function assertLeadBelongsToWorkspace(
  workspaceId: string,
  leadId: string
) {
  const lead = await prisma.lead.findFirst({
    where: {
      id: leadId,
      workspaceId,
    },
    select: {
      id: true,
      workspaceId: true,
    },
  });

  if (!lead) {
    throw new Error("Lead not found in workspace.");
  }

  return lead;
}

export async function getWorkspaceAgentArchitectureForLead(
  workspaceId: string,
  leadId: string
) {
  await assertLeadBelongsToWorkspace(workspaceId, leadId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { metadata: true },
  });

  return getWorkspaceAgentArchitecture(workspace?.metadata);
}
