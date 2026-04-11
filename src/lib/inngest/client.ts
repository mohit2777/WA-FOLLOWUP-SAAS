import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "leadflow-ai",
});

// Event types
export type Events = {
  "lead/message.received": {
    data: {
      workspaceId: string;
      leadId: string;
      conversationId: string;
      messageContent: string;
      contactPhone: string;
      contactName?: string;
    };
  };
  "lead/qualified": {
    data: {
      workspaceId: string;
      leadId: string;
      score: number;
      status: string;
    };
  };
  "sequence/enroll": {
    data: {
      workspaceId: string;
      leadId: string;
      sequenceId: string;
      enrollmentId: string;
    };
  };
  "sequence/execute-node": {
    data: {
      workspaceId: string;
      enrollmentId: string;
      nodeId: string;
    };
  };
  "call/trigger": {
    data: {
      workspaceId: string;
      leadId: string;
      enrollmentId?: string;
      context: Record<string, string>;
    };
  };
  "call/completed": {
    data: {
      workspaceId: string;
      leadId: string;
      callId: string;
      outcome: string;
      transcript?: string;
      summary?: string;
    };
  };
  "crm/sync-lead": {
    data: {
      workspaceId: string;
      leadId: string;
      trigger: "qualified" | "booked" | "manual";
    };
  };
  "knowledge-base/process": {
    data: {
      documentId: string;
      workspaceId: string;
    };
  };
};
