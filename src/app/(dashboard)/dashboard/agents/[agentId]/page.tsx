import { notFound } from "next/navigation";

import AgentTransparencyClient from "@/components/agents/agent-transparency-client";
import {
  isTransparencyAgentId,
  type TransparencyAgentId,
} from "@/lib/agent-transparency";

export default function AgentDetailsPage({
  params,
}: {
  params: { agentId: string };
}) {
  if (!isTransparencyAgentId(params.agentId)) {
    notFound();
  }

  return (
    <AgentTransparencyClient
      agentId={params.agentId as TransparencyAgentId}
    />
  );
}
