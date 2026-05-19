import { notFound } from "next/navigation";

import AgentTransparencyClient from "@/components/agents/agent-transparency-client";
import {
  isTransparencyAgentId,
  type TransparencyAgentId,
} from "@/lib/agent-transparency";

export default async function AgentDetailsPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;

  if (!isTransparencyAgentId(agentId)) {
    notFound();
  }

  return (
    <AgentTransparencyClient
      agentId={agentId as TransparencyAgentId}
    />
  );
}
